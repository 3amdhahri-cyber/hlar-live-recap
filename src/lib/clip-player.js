// HLAR Live Recap — lecteur de clips en plusieurs segments.
// Un clip = quelques fichiers WebM de ~10 s enregistrés à la suite.
// Ce lecteur les enchaîne comme une seule vidéo (lecture, saut, vitesse).

function probeDuration(url, fallback) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    let done = false;
    const finish = (d) => {
      if (done) return;
      done = true;
      v.removeAttribute('src');
      v.load();
      resolve(isFinite(d) && d > 0 ? d : fallback);
    };
    v.onloadedmetadata = () => {
      if (isFinite(v.duration) && v.duration > 0) return finish(v.duration);
      // Les WebM de MediaRecorder n'ont pas de durée : on force le calcul.
      v.ontimeupdate = () => { v.ontimeupdate = null; finish(v.duration); };
      v.currentTime = 1e101;
    };
    v.onerror = () => finish(fallback);
    setTimeout(() => finish(fallback), 4000);
    v.src = url;
  });
}

export class SegmentPlayer extends EventTarget {
  constructor(blobs, durationsMs, videoEl) {
    super();
    this.blobs = blobs;
    this.hint = (durationsMs || []).map((d) => d / 1000);
    this.urls = blobs.map((b) => URL.createObjectURL(b));
    this.el = videoEl || document.createElement('video');
    this.el.playsInline = true;
    this.el.preload = 'auto';
    this.index = -1;
    this.durations = [];
    this.offsets = [];
    this.duration = 0;
    this.rate = 1;
    this.playing = false;
    this.el.addEventListener('ended', () => this.next());
    this.el.addEventListener('timeupdate', () => this.dispatchEvent(new Event('timeupdate')));
  }

  async load() {
    this.durations = await Promise.all(this.urls.map((u, i) => probeDuration(u, this.hint[i] || 10)));
    let acc = 0;
    this.offsets = this.durations.map((d) => { const o = acc; acc += d; return o; });
    this.duration = acc;
    await this.setSegment(0);
    return this;
  }

  setSegment(i) {
    if (i === this.index) return Promise.resolve();
    this.index = i;
    return new Promise((resolve) => {
      const el = this.el;
      const ok = () => { el.removeEventListener('loadeddata', ok); el.removeEventListener('error', ok); resolve(); };
      el.addEventListener('loadeddata', ok);
      el.addEventListener('error', ok);
      el.src = this.urls[i];
      el.playbackRate = this.rate;
      setTimeout(ok, 3000);
    });
  }

  get currentTime() {
    if (this.index < 0) return 0;
    return Math.min(this.duration, this.offsets[this.index] + (this.el.currentTime || 0));
  }

  locate(t) {
    t = Math.max(0, Math.min(this.duration - 0.05, t));
    let i = 0;
    while (i < this.offsets.length - 1 && t >= this.offsets[i + 1]) i++;
    return { i, local: t - this.offsets[i] };
  }

  async seek(t) {
    const { i, local } = this.locate(t);
    await this.setSegment(i);
    await new Promise((resolve) => {
      const el = this.el;
      if (Math.abs(el.currentTime - local) < 0.02) return resolve();
      const done = () => { el.removeEventListener('seeked', done); resolve(); };
      el.addEventListener('seeked', done);
      el.currentTime = local;
      setTimeout(done, 1500);
    });
    if (this.playing) this.el.play().catch(() => {});
    this.dispatchEvent(new Event('timeupdate'));
  }

  async next() {
    if (this.index < this.urls.length - 1) {
      await this.setSegment(this.index + 1);
      this.el.currentTime = 0;
      if (this.playing) await this.el.play().catch(() => {});
    } else {
      this.playing = false;
      this.dispatchEvent(new Event('ended'));
    }
  }

  async play() {
    this.playing = true;
    this.el.playbackRate = this.rate;
    await this.el.play().catch(() => {});
    this.dispatchEvent(new Event('play'));
  }

  pause() {
    this.playing = false;
    this.el.pause();
    this.dispatchEvent(new Event('pause'));
  }

  setRate(r) {
    this.rate = r;
    this.el.playbackRate = r;
  }

  destroy() {
    this.pause();
    this.urls.forEach((u) => URL.revokeObjectURL(u));
  }
}
