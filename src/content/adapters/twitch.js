/*
 * Adaptateur Twitch. Tous les sélecteurs Twitch sont ici.
 * Si Twitch change son site, mets à jour ce fichier.
 */
(function (root) {
  const U = root.HLAR_ADAPTER_UTILS;

  const NOT_CHANNEL = new Set(['directory', 'videos', 'settings', 'subscriptions', 'inventory',
    'wallet', 'drops', 'search', 'downloads', 'p', 'turbo', 'jobs', 'store', 'friends', 'messages']);

  const SUB_GIFT_IN_BITS = 500; // 1 abonnement offert ~= 500 bits (≈ 5 $)
  const MAX_BITS = 1000000;      // limite de sécurité par message
  const MAX_SUB_GIFTS = 1000;    // limite de sécurité par notice

  // Image "cheermote" officielle (servie par Twitch, dossier /actions/ ou /bits/)
  function isCheermote(img) {
    const src = img.getAttribute('src') || img.getAttribute('srcset') || '';
    return /\/(actions|bits)\//i.test(src) || /cheermote/i.test(img.className || '');
  }

  // Notice système de Twitch (abonnement, abonnements offerts…)
  function isNotice(el) {
    return el.matches('.user-notice-line, [data-test-selector="user-notice-line"], .chat-line__status') ||
      !!el.closest('.user-notice-line, [data-test-selector="user-notice-line"]');
  }

  // Texte de la notice SANS le message perso écrit par le spectateur
  function systemText(el, body) {
    if (!body || body === el || !el.contains(body)) return U.text(el);
    const c = el.cloneNode(true);
    const path = [];
    for (let e = body; e && e !== el; e = e.parentElement) path.unshift(Array.prototype.indexOf.call(e.parentElement.children, e));
    let t = c;
    for (const i of path) t = t && t.children[i];
    if (t) t.remove();
    return U.text(c);
  }

  root.HLAR_ADAPTERS.push({
    id: 'twitch',
    label: 'Twitch',

    matchesHost() { return /(^|\.)twitch\.tv$/.test(location.hostname); },
    isChatFrame() { return true; },
    hasVideo() { return !location.pathname.includes('/chat'); },

    chatRootSelectors: [
      '[data-test-selector="chat-scrollable-area__message-container"]',
      '.chat-scrollable-area__message-container',
      '.chat-list--default',
      '.chat-list--other',
      '.chat-room__content'
    ],

    messageSelector: [
      '.chat-line__message',
      '[data-a-target="chat-line-message"]',
      '.user-notice-line',
      '.chat-line__status',
      '[data-test-selector="user-notice-line"]'
    ].join(','),

    parse(el) {
      const user = (U.first(el, ['.chat-author__display-name', '[data-a-target="chat-message-username"]']) || {}).textContent || '';
      const body = U.first(el, ['[data-a-target="chat-line-message-body"]', '[data-a-target="chat-message-text"]', '.message']) || el;
      const text = U.text(body);
      const emotes = U.imgAlts(body);

      // Bits : seulement les vraies images "cheermote" de Twitch (Cheer100…).
      // Sécurité : on ne lit JAMAIS les bits dans le texte tapé par un
      // spectateur, sinon "cheer100000" dans le chat ferait un faux cadeau.
      let bits = 0;
      body.querySelectorAll('img').forEach((img) => {
        if (!isCheermote(img)) return;
        const m = (img.getAttribute('alt') || '').trim().match(/^[a-z]+?(\d+)$/i);
        if (m) bits += parseInt(m[1], 10);
      });
      const bitsAttr = el.querySelector('[data-bits-amount], .cheermote-amount, [class*="bits-amount"]');
      if (!bits && bitsAttr) bits = U.parseAmount(bitsAttr.getAttribute('data-bits-amount') || bitsAttr.textContent);
      bits = Math.min(bits, MAX_BITS);

      // Abonnements offerts : seulement dans les "notices" de Twitch (pas dans
      // un message normal), et sans le message perso que le spectateur ajoute.
      const full = U.text(el);
      let gift = null;
      if (bits > 0) {
        gift = { amount: bits, unit: 'Bits', label: `${bits} Bits` };
      } else if (isNotice(el)) {
        const sys = systemText(el, body);
        if (/gift|offert|offre|a donné/i.test(sys)) {
          const m = sys.match(/(\d[\d\s.,]*)\s*(?:tier\s*\d\s*|de niveau \d\s*)?(?:subs?|abonnements?|abos?)/i);
          let count = m ? U.parseAmount(m[1]) : (/(a|an)\s+(?:tier\s*\d\s*)?sub/i.test(sys) || /un abonnement/i.test(sys) ? 1 : 0);
          count = Math.min(Math.floor(count), MAX_SUB_GIFTS);
          if (count > 0) gift = { amount: count * SUB_GIFT_IN_BITS, unit: 'Bits', label: `${count} abonnement${count > 1 ? 's' : ''} offert${count > 1 ? 's' : ''}` };
        }
      }

      let donor = user.trim();
      if (!donor && gift) donor = (systemText(el, body).split(/\s/)[0] || '').trim();
      if (!text && !gift) return null;
      return { user: donor, text: text || full, emotes, gift };
    },

    channel() {
      const seg = location.pathname.split('/').filter(Boolean);
      if (seg[0] === 'popout' && seg[1]) return seg[1];
      if (seg[0] && !NOT_CHANNEL.has(seg[0])) return seg[0];
      return '';
    },

    title() {
      const t = document.querySelector('[data-a-target="stream-title"], h2[title]');
      return (t && t.textContent.trim()) || document.title.replace(/\s*-\s*Twitch\s*$/, '');
    }
  });
})(globalThis);
