/*
 * HLAR Live Recap — enregistrement local des clips.
 *
 * On capture le flux du lecteur vidéo (video.captureStream) avec
 * MediaRecorder, en petits segments de 10 s complets et lisibles. On garde
 * en mémoire les derniers segments ; quand un moment fort arrive, on attend
 * la fin du segment suivant puis on assemble ~30 s autour du moment.
 * Tout reste dans le navigateur.
 */
(function (root) {
  const SEGMENT_MS = 10000;

  function pickMime() {
    const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    for (const t of types) if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t;
    return '';
  }

  class HlarRecorder {
    constructor(getVideo, settings, onClip, onStatus) {
      this.getVideo = getVideo;
      this.settings = settings;
      this.onClip = onClip;
      this.onStatus = onStatus || (() => {});
      this.segments = [];      // { blob, start, end }
      this.pending = [];       // demandes de clip en attente
      this.rec = null;
      this.stream = null;
      this.video = null;
      this.mime = pickMime();
      this.status = 'idle';
      this.error = '';
      this.timer = null;
    }

    setStatus(status, error) {
      this.status = status;
      this.error = error || '';
      this.onStatus(status, this.error);
    }

    ensureStream() {
      const v = this.getVideo();
      if (!v) return null;
      const live = this.stream && this.stream.getVideoTracks().some((t) => t.readyState === 'live');
      if (v === this.video && live) return this.stream;
      try {
        const cap = v.captureStream || v.mozCaptureStream;
        if (!cap) throw new Error('captureStream indisponible');
        this.stream = cap.call(v);
        this.video = v;
        return this.stream.getVideoTracks().length ? this.stream : null;
      } catch (e) {
        this.setStatus('error', e && e.name === 'SecurityError'
          ? 'Vidéo protégée : la plateforme bloque l\'enregistrement.'
          : String(e && e.message || e));
        return null;
      }
    }

    start() {
      if (!this.mime) { this.setStatus('error', 'MediaRecorder non supporté'); return; }
      if (this.timer) return;
      this.loop();
    }

    stop() {
      clearTimeout(this.timer);
      this.timer = null;
      if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
      this.rec = null;
      this.setStatus('idle');
    }

    loop() {
      const stream = this.ensureStream();
      const v = this.video;
      if (!stream || !v || v.paused || v.readyState < 2) {
        if (this.status !== 'error') this.setStatus('waiting');
        this.timer = setTimeout(() => this.loop(), 2000);
        return;
      }
      let rec;
      try {
        rec = new MediaRecorder(stream, { mimeType: this.mime, videoBitsPerSecond: this.settings.videoBitrate || 2500000 });
      } catch (e) {
        this.setStatus('error', String(e && e.message || e));
        this.timer = setTimeout(() => this.loop(), 5000);
        return;
      }
      const chunks = [];
      const start = Date.now();
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const end = Date.now();
        if (chunks.length) {
          this.segments.push({ blob: new Blob(chunks, { type: this.mime }), start, end });
          const keepMs = ((this.settings.clipBeforeSec || 20) + SEGMENT_MS / 1000 + 5) * 1000;
          this.segments = this.segments.filter((s) => s.end > end - keepMs - SEGMENT_MS);
        }
        this.flushPending();
      };
      rec.start();
      this.rec = rec;
      this.setStatus('recording');
      this.timer = setTimeout(() => {
        if (rec.state !== 'inactive') rec.stop();
        this.timer = null;
        this.loop();
      }, SEGMENT_MS);
    }

    // Demande un clip autour du moment (t = début souhaité).
    requestClip(moment) {
      if (this.status !== 'recording' && !this.segments.length) return false;
      const after = (this.settings.clipAfterSec || 10) * 1000;
      this.pending.push({ moment, from: moment.t, until: (moment.detectedAt || moment.t) + after });
      return true;
    }

    flushPending() {
      const lastEnd = this.segments.length ? this.segments[this.segments.length - 1].end : 0;
      const ready = this.pending.filter((p) => lastEnd >= p.until || Date.now() - p.until > SEGMENT_MS * 2);
      this.pending = this.pending.filter((p) => !ready.includes(p));
      for (const p of ready) {
        // On ignore les segments vides (vidéo en pause ou figée)
        const segs = this.segments.filter((s) => s.end > p.from && s.start < p.until && s.blob.size > 4000);
        if (!segs.length) { this.onClip({ moment: p.moment, failed: true }); continue; }
        this.onClip({
          moment: p.moment,
          mime: this.mime,
          segments: segs.map((s) => s.blob),
          durations: segs.map((s) => s.end - s.start),
          start: segs[0].start,
          end: segs[segs.length - 1].end
        });
      }
    }

    // Image de la vidéo (miniature)
    snapshot(width) {
      const v = this.video || this.getVideo();
      if (!v || !v.videoWidth) return null;
      try {
        const w = width || 320;
        const h = Math.round(w * v.videoHeight / v.videoWidth);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(v, 0, 0, w, h);
        return c.toDataURL('image/jpeg', 0.7);
      } catch (e) {
        return null;
      }
    }
  }

  root.HlarRecorder = HlarRecorder;
})(globalThis);
