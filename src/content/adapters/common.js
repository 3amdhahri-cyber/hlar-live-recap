/*
 * HLAR Live Recap — outils communs aux adaptateurs de plateformes.
 *
 * Chaque plateforme (Twitch, YouTube, TikTok) a son propre fichier dans ce
 * dossier. Les sélecteurs CSS changent souvent : quand une plateforme met à
 * jour son site, il suffit de modifier SON fichier.
 *
 * Interface d'un adaptateur :
 *   id, label
 *   matchesHost()          -> la page appartient à la plateforme
 *   isChatFrame()          -> ce cadre contient le chat (YouTube : iframe)
 *   hasVideo()             -> ce cadre contient le lecteur vidéo
 *   chatRootSelectors[]    -> conteneurs possibles du chat
 *   messageSelector        -> éléments "message" dans le chat
 *   parse(el)              -> { user, text, emotes[], gift? } ou null
 *   channel(), title()     -> infos du live (cadre principal)
 */
(function (root) {
  root.HLAR_ADAPTERS = root.HLAR_ADAPTERS || [];

  const U = {};

  U.text = function (el) {
    if (!el) return '';
    // Remplace les emojis/emotes en image par leur texte alternatif.
    let out = '';
    el.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) out += n.textContent;
      else if (n.nodeType === Node.ELEMENT_NODE) {
        if (n.tagName === 'IMG') out += ' ' + (n.getAttribute('alt') || n.getAttribute('shared-tooltip-text') || '') + ' ';
        else out += ' ' + U.text(n) + ' ';
      }
    });
    return out.replace(/\s+/g, ' ').trim();
  };

  U.first = function (el, selectors) {
    for (const s of selectors) {
      const f = el.querySelector(s);
      if (f) return f;
    }
    return null;
  };

  U.imgAlts = function (el) {
    if (!el) return [];
    return Array.from(el.querySelectorAll('img')).map((i) => (i.getAttribute('alt') || '').trim()).filter(Boolean);
  };

  // "1 234,56 €", "$1,234.56", "CA$5.00", "10 000" -> nombre
  U.parseAmount = function (str) {
    if (!str) return 0;
    const m = String(str).match(/\d[\d.,\s  ]*/);
    if (!m) return 0;
    let s = m[0].replace(/[\s  ]/g, '');
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma > -1 && lastDot > -1) {
      if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (lastComma > -1) {
      const dec = s.length - lastComma - 1;
      s = dec > 0 && dec <= 2 ? s.replace(',', '.') : s.replace(/,/g, '');
    } else if (lastDot > -1) {
      const dec = s.length - lastDot - 1;
      if (dec === 3 && s.split('.').length > 1 && !/^0\./.test(s)) s = s.replace(/\./g, '');
    }
    const v = parseFloat(s);
    return isFinite(v) ? v : 0;
  };

  U.biggestVideo = function () {
    const vids = Array.from(document.querySelectorAll('video'));
    let best = null;
    let bestArea = 0;
    for (const v of vids) {
      const r = v.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea && v.readyState >= 2) { best = v; bestArea = area; }
    }
    return best || vids[0] || null;
  };

  // Morceaux de texte "feuilles" d'un élément, dans l'ordre (img -> alt)
  U.segments = function (el) {
    const out = [];
    const walk = (n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        const t = n.textContent.replace(/\s+/g, ' ').trim();
        if (t) out.push(t);
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        if (/^(SCRIPT|STYLE|svg)$/i.test(n.tagName)) return;
        if (n.tagName === 'IMG') {
          const a = (n.getAttribute('alt') || '').trim();
          if (a) out.push(a);
          return;
        }
        n.childNodes.forEach(walk);
      }
    };
    walk(el);
    return out;
  };

  // Lecture "générique" d'une ligne de chat inconnue :
  // [badge niveau] pseudo [:] message
  U.genericParse = function (el) {
    const segs = U.segments(el).filter((s) => s !== ':' && s !== '：');
    while (segs.length > 1 && /^[\d\s·•|#]+$/.test(segs[0])) segs.shift();
    if (!segs.length) return null;
    const full = segs.join(' ');
    if (full.length > 500) return null;
    let user = '';
    let text = full;
    if (segs.length > 1) {
      user = segs[0].replace(/[:：]\s*$/, '').trim();
      text = segs.slice(1).join(' ');
    } else {
      const m = full.match(/^([^:：]{1,40})[:：]\s*(.+)$/);
      if (m) { user = m[1].trim(); text = m[2]; }
    }
    return { user, text: text.trim(), emotes: U.imgAlts(el), full };
  };

  root.HLAR_ADAPTER_UTILS = U;
})(globalThis);
