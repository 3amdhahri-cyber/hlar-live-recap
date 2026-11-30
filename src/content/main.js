/*
 * HLAR Live Recap — script principal injecté dans les pages de live.
 * Lit le chat (DOM), détecte les moments forts, enregistre les clips et
 * garde un résumé du live. Aucune API, aucun serveur : tout est local.
 */
(function () {
  if (globalThis.__HLAR_LOADED__) return;
  globalThis.__HLAR_LOADED__ = true;

  const adapter = (globalThis.HLAR_ADAPTERS || []).find((a) => a.matchesHost());
  if (!adapter) return;

  const isTop = window.top === window;
  let settings = hlarMergeSettings();

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ------------------------------------------------------------------ */
  /* Lecture du chat                                                      */
  /* ------------------------------------------------------------------ */
  function startChatObserver(onMessage) {
    let observed = null;
    let observer = null;
    const seen = new WeakSet();
    const startedAt = Date.now();

    function handle(el) {
      if (seen.has(el)) return;
      seen.add(el);
      el.querySelectorAll(adapter.messageSelector).forEach((c) => seen.add(c));
      try {
        const msg = adapter.parse(el);
        if (msg) onMessage(msg);
      } catch (e) { /* message illisible : on ignore */ }
    }

    function scan(node) {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches(adapter.messageSelector)) handle(node);
      else node.querySelectorAll(adapter.messageSelector).forEach(handle);
    }

    function attach() {
      if (observed && document.contains(observed)) return;
      let rootEl = null;
      for (const s of adapter.chatRootSelectors) {
        rootEl = document.querySelector(s);
        if (rootEl) break;
      }
      if (!rootEl) return;
      if (observer) observer.disconnect();
      observed = rootEl;
      // Les messages déjà affichés ne comptent pas (historique).
      rootEl.querySelectorAll(adapter.messageSelector).forEach((el) => {
        seen.add(el);
      });
      observer = new MutationObserver((muts) => {
        // Ignore la première seconde (chargement de l'historique)
        if (Date.now() - startedAt < 1000) return;
        for (const m of muts) m.addedNodes.forEach(scan);
      });
      observer.observe(rootEl, { childList: true, subtree: true });
    }

    attach();
    setInterval(attach, 3000);
  }

  /* ------------------------------------------------------------------ */
  /* Cadre secondaire : chat YouTube dans un iframe                       */
  /* ------------------------------------------------------------------ */
  if (!isTop) {
    if (!adapter.isChatFrame()) return;
    chrome.storage.local.get('settings').then(() => {
      startChatObserver((msg) => {
        try { chrome.runtime.sendMessage({ type: 'hlar:relay-chat', msg }); } catch (e) { /* extension rechargée */ }
      });
    });
    return;
  }

  /* ------------------------------------------------------------------ */
  /* Cadre principal                                                      */
  /* ------------------------------------------------------------------ */
  let session = null;
  let detector = null;
  let recorder = null;
  let moodBucket = null;
  let saveTimer = null;
  let currentChannel = '';
  let recStatus = { status: 'idle', error: '' };

  const getVideo = () => (adapter.hasVideo() ? HLAR_ADAPTER_UTILS.biggestVideo() : null);

  function newSession() {
    const now = Date.now();
    session = {
      id: `${adapter.id}-${(adapter.channel() || 'live').replace(/[^\w.-]/g, '_')}-${now.toString(36)}`,
      platform: adapter.id,
      channel: adapter.channel() || 'live',
      title: adapter.title() || '',
      url: location.href,
      startedAt: now,
      lastActivity: now,
      endedAt: null,
      messageCount: 0,
      moments: [],
      gifts: [],
      biggestGift: null,
      donors: {},
      mood: [],
      peak: null
    };
    currentChannel = adapter.channel();
    detector = new HlarDetector(settings, { onMoment, onGift, onSample });
    scheduleSave(true);
  }

  function ensureSession() {
    if (!session) newSession();
    return session;
  }

  function endSession() {
    if (!session) return null;
    session.endedAt = Date.now();
    const id = session.id;
    saveNow();
    session = null;
    detector = null;
    return id;
  }

  function scheduleSave(immediate) {
    if (saveTimer && !immediate) return; // déjà prévu
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, immediate ? 50 : 3000);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!session) return;
    try { chrome.runtime.sendMessage({ type: 'hlar:save-session', session }); } catch (e) { /* extension rechargée */ }
  }

  /* --- Événements du détecteur --- */
  function onMessage(msg) {
    if (!adapter.channel() && adapter.id !== 'youtube') return;
    ensureSession();
    session.messageCount++;
    session.lastActivity = Date.now();
    detector.addMessage(msg);
  }

  function onSample(s) {
    if (!session) return;
    // Regroupe par tranche de 10 s pour le graphique d'ambiance
    const slot = Math.floor(s.t / 10000) * 10000;
    if (!moodBucket || moodBucket.t !== slot) {
      if (moodBucket) {
        session.mood.push([moodBucket.t, Math.round(moodBucket.energy * 10) / 10]);
        if (session.mood.length > 2400) {
          // Garde un historique léger : on fusionne les points 2 par 2
          const m = [];
          for (let i = 0; i < session.mood.length; i += 2) {
            const a = session.mood[i]; const b = session.mood[i + 1] || a;
            m.push([a[0], Math.max(a[1], b[1])]);
          }
          session.mood = m;
        }
      }
      moodBucket = { t: slot, energy: 0 };
    }
    moodBucket.energy = Math.max(moodBucket.energy, s.energy);
    if (!session.peak || s.energy > session.peak.energy) {
      session.peak = { t: s.t, energy: s.energy, rate: s.rate };
    }
  }

  function onMoment(m) {
    ensureSession();
    const t = Math.max(session.startedAt, m.t);
    // Fusionne les moments très proches (< 20 s) du même type.
    // Un cadeau ou un mot-clé garde son propre moment (et sa bulle).
    const near = session.moments.find((x) => Math.abs(x.t - t) < 20000 &&
      (x.kind === m.kind || m.kind === 'manual' || (x.kind === 'manual' && m.kind !== 'gift' && m.kind !== 'keyword')));
    if (near) {
      if (!near.reason.includes(m.reason) && near.reason.length < 120) near.reason += ' + ' + m.reason;
      near.score = Math.max(near.score, m.score);
      if (m.kind === 'manual' || m.kind === 'gift') near.kind = m.kind;
      if (m.kind === 'manual' && !near.clipId && recorder) requestClip(near);
      scheduleSave();
      return;
    }
    const moment = {
      id: uid(),
      t,
      detectedAt: m.detectedAt || Date.now(),
      offset: t - session.startedAt,
      kind: m.kind,
      reason: m.reason,
      score: m.score,
      user: m.user || null,
      clipId: null,
      thumb: recorder ? recorder.snapshot(320) : null
    };
    session.moments.push(moment);
    scheduleSave();

    const video = getVideo();
    if (settings.showOverlay) {
      if (m.kind === 'gift') HlarOverlay.toast(video, { kind: 'gift', title: 'Gros cadeau !', sub: m.reason.replace(/^Gros cadeau : /, '') });
      else HlarOverlay.toast(video, { title: 'Moment fort détecté !', sub: m.reason });
    }
    if (document.hidden && settings.notifyWhenAway) {
      try {
        chrome.runtime.sendMessage({
          type: 'hlar:notify',
          title: m.kind === 'gift' ? 'Gros cadeau sur le live ! 🎁' : 'Un moment fort vient d\'arriver ! 🔥',
          message: `${HLAR_PLATFORM_LABEL[adapter.id]} · ${session.channel} — ${m.reason}`
        });
      } catch (e) { /* ignore */ }
    }
    if (settings.autoClip || m.kind === 'manual') requestClip(moment);
  }

  function onGift(g) {
    ensureSession();
    const name = g.user || 'Anonyme';
    session.donors[name] = (session.donors[name] || 0) + g.gift.amount;
    const entry = { t: g.t, user: name, amount: g.gift.amount, unit: g.gift.unit, label: g.gift.label, estimated: !!g.gift.estimated };
    session.gifts.push(entry);
    if (session.gifts.length > 300) session.gifts = session.gifts.sort((a, b) => b.amount - a.amount).slice(0, 200).sort((a, b) => a.t - b.t);
    if (!session.biggestGift || entry.amount > session.biggestGift.amount) session.biggestGift = entry;
    const threshold = settings.giftThreshold[adapter.id] || Infinity;
    if (g.gift.amount >= threshold) {
      const unit = g.gift.unit ? ' ' + g.gift.unit : '';
      onMoment({
        t: g.t - 5000, detectedAt: g.t, kind: 'gift', score: 5,
        reason: `Gros cadeau : ${hlarFormatNumber(g.gift.amount)}${unit} par ${name}`, user: name
      });
    }
    scheduleSave();
  }

  /* --- Clips --- */
  function ensureRecorder() {
    if (recorder || !adapter.hasVideo()) return;
    recorder = new HlarRecorder(getVideo, settings, onClipReady, (status, error) => { recStatus = { status, error }; });
    recorder.start();
  }

  function requestClip(moment) {
    ensureRecorder();
    if (!recorder) return;
    // Un clip déjà prévu couvre ce moment : on le partage au lieu d'en refaire un.
    const twin = session && session.moments.find((x) => x !== moment && Math.abs(x.t - moment.t) < 15000 && (x.clipId || x.clipPending));
    if (twin) {
      if (twin.clipId) moment.clipId = twin.clipId;
      else { moment.clipFollow = twin.id; moment.clipPending = true; }
      return;
    }
    const ok = recorder.requestClip(moment);
    if (ok) {
      moment.clipPending = true;
      HlarOverlay.recBadge(getVideo(), true);
    }
  }

  async function onClipReady(clip) {
    if (!session) return;
    const moment = session.moments.find((m) => m.id === clip.moment.id);
    if (clip.failed) {
      if (moment) moment.clipPending = false;
      session.moments.forEach((x) => { if (x.clipFollow === clip.moment.id) x.clipPending = false; });
      HlarOverlay.recBadge(getVideo(), false);
      scheduleSave();
      return;
    }
    const clipId = 'clip-' + uid();
    const meta = {
      id: clipId,
      sessionId: session.id,
      momentId: clip.moment.id,
      platform: session.platform,
      channel: session.channel,
      title: session.title,
      reason: clip.moment.reason,
      momentAt: clip.moment.t,
      start: clip.start,
      end: clip.end,
      durations: clip.durations,
      mime: clip.mime,
      thumb: (moment && moment.thumb) || recorder.snapshot(320),
      createdAt: Date.now()
    };
    try {
      await sendClip(meta, clip.segments);
      if (moment) { moment.clipId = clipId; moment.clipPending = false; }
      session.moments.forEach((x) => { if (x.clipFollow === clip.moment.id) { x.clipId = clipId; x.clipPending = false; } });
      scheduleSave(true);
    } catch (e) {
      if (moment) moment.clipPending = false;
    }
    HlarOverlay.recBadge(getVideo(), false);
  }

  // Envoie les segments vidéo au service worker par morceaux (base64).
  async function sendClip(meta, blobs) {
    const port = chrome.runtime.connect({ name: 'hlar-clip' });
    const done = new Promise((resolve, reject) => {
      port.onMessage.addListener((m) => { if (m.type === 'saved') resolve(m.id); if (m.type === 'error') reject(new Error(m.error)); });
      port.onDisconnect.addListener(() => reject(new Error('déconnecté')));
    });
    port.postMessage({ type: 'meta', meta, count: blobs.length });
    const CHUNK = 512 * 1024;
    for (let i = 0; i < blobs.length; i++) {
      const buf = new Uint8Array(await blobs[i].arrayBuffer());
      for (let off = 0; off < buf.length; off += CHUNK) {
        const part = buf.subarray(off, Math.min(buf.length, off + CHUNK));
        let bin = '';
        for (let j = 0; j < part.length; j += 0x8000) bin += String.fromCharCode.apply(null, part.subarray(j, j + 0x8000));
        port.postMessage({ type: 'chunk', seg: i, data: btoa(bin), last: off + CHUNK >= buf.length });
      }
    }
    port.postMessage({ type: 'end' });
    const id = await done;
    port.disconnect();
    return id;
  }

  /* --- État pour la popup --- */
  function publicState() {
    const video = getVideo();
    return {
      ok: true,
      platform: adapter.id,
      channel: adapter.channel(),
      title: adapter.title(),
      hasVideo: !!video,
      recorder: recorder ? recStatus : { status: settings.autoClip ? 'waiting' : 'off', error: '' },
      session
    };
  }

  /* ------------------------------------------------------------------ */
  /* Messages                                                             */
  /* ------------------------------------------------------------------ */
  chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
    if (!req || !req.type) return;
    switch (req.type) {
      case 'hlar:relay-chat':
        onMessage(req.msg);
        break;
      case 'hlar:get-state':
        sendResponse(publicState());
        break;
      case 'hlar:mark':
        ensureSession();
        ensureRecorder();
        detector.manual();
        sendResponse(publicState());
        break;
      case 'hlar:end-session':
        sendResponse({ id: endSession() });
        break;
      default:
        break;
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) {
      settings = hlarMergeSettings(changes.settings.newValue);
      if (detector) detector.updateSettings(settings);
      if (recorder) recorder.settings = settings;
    }
  });

  /* ------------------------------------------------------------------ */
  /* Démarrage                                                            */
  /* ------------------------------------------------------------------ */
  chrome.storage.local.get('settings').then((r) => {
    settings = hlarMergeSettings(r.settings);
    startChatObserver(onMessage);

    setInterval(() => {
      if (detector) detector.tick();
      // Changement de chaîne (navigation interne du site) -> nouveau live
      const ch = adapter.channel();
      if (session && ch && currentChannel && ch !== currentChannel) {
        endSession();
        if (recorder) { recorder.stop(); recorder = null; }
      }
      // Démarre l'enregistrement dès qu'un live avec vidéo est ouvert
      if (settings.autoClip && session && !recorder) ensureRecorder();
      if (session && session.title === '' ) session.title = adapter.title();
      if (session) scheduleSave();
    }, 2000);
  });

  window.addEventListener('pagehide', () => {
    if (session) { session.endedAt = Date.now(); saveNow(); }
  });
})();
