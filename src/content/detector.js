/*
 * HLAR Live Recap — détection des moments forts.
 * Logique pure (sans DOM) : testable dans Node avec `node tests/detector.test.js`.
 *
 * Signaux :
 *  - débit du chat sur une fenêtre de N secondes comparé à la moyenne récente
 *  - mots de réaction (LOL, OMG, GG, clip…) et emotes répétées (spam)
 *  - mots-clés perso (ex. "giveaway")
 *  - gros cadeaux au-dessus du seuil
 *  - raccourci clavier (manuel)
 */
(function (root) {
  function normalize(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  class HlarDetector {
    constructor(settings, handlers) {
      this.settings = settings;
      this.h = handlers || {};
      this.perSecond = new Map();   // seconde (epoch) -> nombre de messages
      this.window = [];             // messages récents { t, text, tokens, reaction }
      this.startedAt = null;
      this.lastAutoMoment = 0;
      this.lastKeyword = new Map();
      this.compile();
    }

    compile() {
      const s = this.settings;
      this.reactionWords = (s.reactionWords || []).map(normalize).filter(Boolean);
      this.keywords = (s.keywords || []).map((k) => normalize(k).replace(/^#/, '')).filter(Boolean);
    }

    updateSettings(settings) {
      this.settings = settings;
      this.compile();
    }

    reactionHits(text, emotes) {
      const t = ' ' + normalize(text) + ' ';
      const hits = [];
      for (const w of this.reactionWords) {
        if (/^[a-z0-9' ]+$/.test(w)) {
          const re = new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '+($|[^a-z0-9])');
          if (re.test(t)) hits.push(w);
        } else if (t.includes(w)) hits.push(w);
      }
      for (const e of emotes || []) {
        const ne = normalize(e);
        if (/(kekw|lul|pog|omegalul|pepelaugh|lmao|monkas|wutface)/.test(ne)) hits.push(e);
      }
      return hits;
    }

    addMessage(msg, now) {
      now = now || Date.now();
      if (!this.startedAt) this.startedAt = now;
      const sec = Math.floor(now / 1000);
      this.perSecond.set(sec, (this.perSecond.get(sec) || 0) + 1);

      const text = msg.text || '';
      const reaction = this.reactionHits(text, msg.emotes);
      const tokens = Array.from(new Set(normalize(text).split(/\s+/).filter((w) => w.length >= 2))).slice(0, 12);
      this.window.push({ t: now, tokens, reaction });

      // Gros cadeau
      if (msg.gift && msg.gift.amount > 0) {
        if (this.h.onGift) this.h.onGift({ t: now, user: msg.user || 'Anonyme', gift: msg.gift });
      }

      // Mots-clés perso
      const nt = normalize(text);
      for (const k of this.keywords) {
        if (nt.includes(k)) {
          const last = this.lastKeyword.get(k) || 0;
          if (now - last > 60000) {
            this.lastKeyword.set(k, now);
            this.emitMoment(now, 'keyword', `Mot-clé : #${k}`, 1, { keyword: k, user: msg.user });
          }
        }
      }
    }

    emitMoment(now, kind, reason, score, extra) {
      const pre = (this.settings.preRollSec || 20) * 1000;
      if (this.h.onMoment) {
        this.h.onMoment(Object.assign({ t: now - pre, detectedAt: now, kind, reason, score }, extra || {}));
      }
    }

    countBetween(fromSec, toSec) {
      let n = 0;
      for (let s = fromSec; s < toSec; s++) n += this.perSecond.get(s) || 0;
      return n;
    }

    // Appelé toutes les ~2 secondes.
    tick(now) {
      now = now || Date.now();
      const s = this.settings;
      const W = s.windowSec || 10;
      const nowSec = Math.floor(now / 1000);

      // Nettoyage (on garde 3 minutes)
      for (const k of this.perSecond.keys()) if (k < nowSec - 180) this.perSecond.delete(k);
      this.window = this.window.filter((m) => m.t > now - W * 1000);

      const current = this.countBetween(nowSec - W, nowSec + 1);
      const histFrom = nowSec - 120 - W;
      const histTo = nowSec - W;
      const elapsedSec = this.startedAt ? (now - this.startedAt) / 1000 : 0;
      const histSpan = Math.max(1, Math.min(120, elapsedSec - W));
      const histCount = this.countBetween(Math.max(histFrom, histTo - Math.ceil(histSpan)), histTo);
      const baseline = (histCount / histSpan) * W;

      const reactionMsgs = this.window.filter((m) => m.reaction.length > 0);
      const reactionWords = {};
      reactionMsgs.forEach((m) => m.reaction.forEach((r) => { reactionWords[r] = (reactionWords[r] || 0) + 1; }));

      // Spam : même mot/emote dans une grande part des messages
      const tokenCount = {};
      this.window.forEach((m) => m.tokens.forEach((tk) => { tokenCount[tk] = (tokenCount[tk] || 0) + 1; }));
      let floodToken = null;
      let floodShare = 0;
      for (const [tk, c] of Object.entries(tokenCount)) {
        const share = c / Math.max(1, this.window.length);
        if (share > floodShare) { floodShare = share; floodToken = tk; }
      }

      const ratio = baseline > 0.5 ? current / baseline : (current >= (s.minMessages || 8) ? s.spikeFactor : 0);
      const energy = current + reactionMsgs.length * 0.5;
      if (this.h.onSample) this.h.onSample({ t: now, rate: current, baseline, ratio, reactions: reactionMsgs.length, energy });

      // Pas de détection auto avant 30 s d'historique
      if (elapsedSec < 30) return;
      if (now - this.lastAutoMoment < (s.cooldownSec || 30) * 1000) return;
      const enough = current >= (s.minMessages || 8);
      if (!enough) return;

      const topReactions = Object.entries(reactionWords).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w]) => w.toUpperCase());
      let fired = null;
      if (ratio >= s.spikeFactor) {
        fired = { kind: 'spike', reason: `Pic du chat ×${ratio.toFixed(1)}` + (topReactions.length ? ` · ${topReactions.join(', ')}` : ''), score: ratio };
      } else if (reactionMsgs.length >= Math.max(6, current * 0.4) && ratio >= 1.5) {
        fired = { kind: 'reaction', reason: `Réactions : ${topReactions.join(', ') || 'OMG'}`, score: ratio + reactionMsgs.length / 10 };
      } else if (floodToken && floodShare >= 0.5 && this.window.length >= (s.minMessages || 8) && ratio >= 1.3) {
        fired = { kind: 'flood', reason: `Spam d'emote : ${floodToken}`, score: ratio + floodShare };
      }
      if (fired) {
        this.lastAutoMoment = now;
        this.emitMoment(now, fired.kind, fired.reason, fired.score, { rate: current });
      }
    }

    manual(now) {
      now = now || Date.now();
      this.emitMoment(now, 'manual', 'Marqué manuellement', 10);
    }
  }

  root.HlarDetector = HlarDetector;
  if (typeof module !== 'undefined') module.exports = { HlarDetector };
})(globalThis);
