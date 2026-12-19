/*
 * HLAR Live Recap — lecteur de chat robuste.
 *
 * 1) Il essaie les sélecteurs connus de la plateforme (adaptateur).
 * 2) S'ils ne marchent plus (le site a changé), il observe toute la page et
 *    repère tout seul la liste qui reçoit des messages en continu : c'est le
 *    chat. Ça marche quelle que soit la langue de l'interface.
 * 3) Il peut produire un "diagnostic" (structure du chat) pour corriger vite
 *    les sélecteurs quand une plateforme change son site.
 */
(function (root) {
  const U = root.HLAR_ADAPTER_UTILS;
  const WARMUP_MS = 1500;     // on ignore l'historique chargé à l'ouverture
  const LOCK_MIN_ADDS = 6;    // ajouts nécessaires pour reconnaître le chat

  function describe(el) {
    if (!el || !el.tagName) return '';
    let s = el.tagName.toLowerCase();
    const e2e = el.getAttribute('data-e2e');
    if (e2e) s += `[data-e2e="${e2e}"]`;
    if (el.id) s += '#' + el.id;
    const cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 4);
    if (cls.length) s += '.' + cls.join('.');
    return s;
  }

  function pathOf(el) {
    const parts = [];
    for (let e = el, i = 0; e && e.tagName && i < 6; e = e.parentElement, i++) parts.unshift(describe(e));
    return parts.join(' > ');
  }

  // Cache le texte (pseudos, messages des spectateurs) : on garde seulement
  // la forme (lettres -> "x", chiffres -> "0"), pour que le diagnostic
  // puisse être publié sur GitHub sans dévoiler les messages des gens.
  function mask(str) {
    return String(str || '').replace(/\p{L}/gu, 'x').replace(/\p{N}/gu, '0');
  }

  // Version allégée et anonyme d'un élément pour le diagnostic
  function cleanHtml(el) {
    const c = el.cloneNode(true);
    c.querySelectorAll('svg, style, script').forEach((x) => x.remove());
    const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) n.textContent = mask(n.textContent);
    [c, ...c.querySelectorAll('*')].forEach((x) => {
      x.removeAttribute('style');
      for (const a of Array.from(x.attributes)) {
        const n = a.name.toLowerCase();
        if (n === 'class' || n === 'id' || n === 'data-e2e' || n === 'role') continue; // structure : on garde
        if (n === 'src' || n === 'srcset' || n === 'href') x.removeAttribute(a.name);
        else x.setAttribute(a.name, mask(a.value)); // alt, title, aria-label, data-… : masqués
      }
    });
    return c.outerHTML.replace(/\s+/g, ' ').slice(0, 1500);
  }

  function isScrollable(el) {
    for (let e = el, i = 0; e && i < 4; e = e.parentElement, i++) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll)/.test(cs.overflowY) || /(auto|scroll)/.test(cs.overflow)) return true;
    }
    return false;
  }

  class HlarChatReader {
    constructor(adapter, onMessage) {
      this.a = adapter;
      this.onMessage = onMessage;
      this.seen = new WeakSet();
      this.startedAt = Date.now();
      this.mode = 'searching';   // searching | selector | auto
      this.root = null;
      this.rootObserver = null;
      this.bodyObserver = null;
      this.stats = new Map();     // parent -> { n, first, last }
      this.hits = { selector: 0, auto: 0, gifts: 0, skipped: 0 };
      this.samples = [];
      this.lastMessageAt = 0;
    }

    start() {
      this.tryKnownRoot();
      this.watchBody();
      setInterval(() => this.maintain(), 3000);
    }

    status() {
      return {
        mode: this.mode,
        messages: this.hits.selector + this.hits.auto,
        gifts: this.hits.gifts,
        lastMessageAgo: this.lastMessageAt ? Date.now() - this.lastMessageAt : null
      };
    }

    emit(msg, el, kind) {
      if (!msg) return;
      if (msg.system) { this.hits.skipped++; return; }
      this.hits[kind]++;
      this.lastMessageAt = Date.now();
      if (el) {
        this.samples.push(el);
        if (this.samples.length > 4) this.samples.shift();
      }
      this.onMessage(msg);
    }

    handleKnown(el) {
      if (this.seen.has(el)) return;
      this.seen.add(el);
      el.querySelectorAll(this.a.messageSelector).forEach((c) => this.seen.add(c));
      if (Date.now() - this.startedAt < WARMUP_MS) return;
      try { this.emit(this.a.parse(el), el, 'selector'); } catch (e) { /* ignore */ }
    }

    handleAuto(el) {
      if (this.seen.has(el)) return;
      this.seen.add(el);
      if (Date.now() - this.startedAt < WARMUP_MS) return;
      try {
        const parse = this.a.parseGeneric || U.genericParse;
        this.emit(parse.call(this.a, el), el, 'auto');
      } catch (e) { /* ignore */ }
    }

    tryKnownRoot() {
      if (this.root && document.contains(this.root)) return true;
      for (const s of this.a.chatRootSelectors || []) {
        const r = document.querySelector(s);
        if (r) { this.lock(r, 'selector'); return true; }
      }
      return false;
    }

    lock(rootEl, mode) {
      if (this.rootObserver) this.rootObserver.disconnect();
      this.root = rootEl;
      this.mode = mode;
      rootEl.querySelectorAll(this.a.messageSelector).forEach((el) => this.seen.add(el));
      if (mode === 'auto') Array.from(rootEl.children).forEach((el) => this.seen.add(el));
      this.rootObserver = new MutationObserver((muts) => {
        for (const m of muts) {
          m.addedNodes.forEach((n) => {
            if (n.nodeType !== 1) return;
            if (n.matches(this.a.messageSelector)) return this.handleKnown(n);
            const inner = n.querySelectorAll(this.a.messageSelector);
            if (inner.length) return inner.forEach((x) => this.handleKnown(x));
            // Mode auto : chaque nouvel enfant direct de la liste = un message
            if (mode === 'auto' && m.target === rootEl) this.handleAuto(n);
          });
        }
      });
      this.rootObserver.observe(rootEl, { childList: true, subtree: true });
    }

    // Observe toute la page : messages reconnus partout + repérage du chat
    watchBody() {
      this.bodyObserver = new MutationObserver((muts) => {
        const now = Date.now();
        for (const m of muts) {
          if (!m.addedNodes.length) continue;
          const parent = m.target;
          if (this.root && (this.root === parent || this.root.contains(parent))) continue;
          let added = 0;
          m.addedNodes.forEach((n) => {
            if (n.nodeType !== 1) return;
            if (n.matches(this.a.messageSelector)) { this.handleKnown(n); return; }
            const inner = n.querySelectorAll ? n.querySelectorAll(this.a.messageSelector) : [];
            if (inner.length) { inner.forEach((x) => this.handleKnown(x)); return; }
            // Bandeaux de cadeaux en dehors du chat (TikTok)
            if (this.a.parseGiftBanner) {
              try {
                const g = this.a.parseGiftBanner(n);
                if (g) { this.hits.gifts++; this.onMessage(g); return; }
              } catch (e) { /* ignore */ }
            }
            const txt = n.textContent || '';
            if (txt.trim().length > 0 && txt.length < 600) added++;
          });
          if (added && this.mode !== 'selector') {
            const s = this.stats.get(parent) || { n: 0, first: now, last: now };
            s.n += added;
            s.last = now;
            this.stats.set(parent, s);
          }
        }
      });
      this.bodyObserver.observe(document.body || document.documentElement, { childList: true, subtree: true });
    }

    bestCandidate() {
      const now = Date.now();
      let best = null;
      let bestScore = 0;
      for (const [el, s] of this.stats) {
        if (!document.contains(el) || now - s.last > 30000) { this.stats.delete(el); continue; }
        if (s.n < LOCK_MIN_ADDS) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 80 || r.width > 900) continue;
        if (el.querySelector('video')) continue;
        let score = s.n;
        if (isScrollable(el)) score *= 2;
        if (r.left > window.innerWidth * 0.5) score *= 1.5;   // le chat est souvent à droite
        // des enfants qui se ressemblent = une liste de messages
        const kids = Array.from(el.children).slice(-8);
        const sameTag = kids.filter((k) => k.tagName === (kids[0] && kids[0].tagName)).length;
        if (kids.length >= 3 && sameTag >= kids.length - 1) score *= 1.5;
        if (score > bestScore) { best = el; bestScore = score; }
      }
      return best;
    }

    maintain() {
      if (this.root && !document.contains(this.root)) {
        if (this.rootObserver) this.rootObserver.disconnect();
        this.root = null;
        this.mode = 'searching';
      }
      if (this.mode === 'selector' && this.root) return;
      if (this.tryKnownRoot()) return;
      // Les sélecteurs connus trouvent des messages partout : rien à deviner
      if (this.hits.selector > 3 && Date.now() - this.lastMessageAt < 60000) { this.mode = 'selector'; return; }
      if (this.mode === 'auto' && this.root) return;
      const cand = this.bestCandidate();
      if (cand) this.lock(cand, 'auto');
    }

    diagnostic() {
      const cands = Array.from(this.stats.entries()).sort((x, y) => y[1].n - x[1].n).slice(0, 4)
        .map(([el, s]) => ({ path: pathOf(el), adds: s.n }));
      return {
        version: chrome.runtime.getManifest().version,
        platform: this.a.id,
        url: location.origin + location.pathname,
        lang: document.documentElement.lang || navigator.language,
        mode: this.mode,
        hits: this.hits,
        root: this.root ? pathOf(this.root) : null,
        knownRootFound: (this.a.chatRootSelectors || []).filter((s) => document.querySelector(s)),
        messageSelectorMatches: document.querySelectorAll(this.a.messageSelector).length,
        e2e: Array.from(new Set(Array.from(document.querySelectorAll('[data-e2e]')).map((e) => e.getAttribute('data-e2e')))).slice(0, 80),
        candidates: cands,
        samples: (this.samples.length ? this.samples : (this.root ? Array.from(this.root.children).slice(-3) : []))
          .filter((e) => e && e.tagName).map(cleanHtml)
      };
    }
  }

  root.HlarChatReader = HlarChatReader;
})(globalThis);
