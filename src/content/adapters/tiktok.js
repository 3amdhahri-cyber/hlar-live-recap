/*
 * Adaptateur TikTok Live. Tous les sélecteurs TikTok sont ici.
 * TikTok utilise des classes générées ("css-xxxx-DivChatMessage") : on cible
 * les attributs data-e2e et les morceaux de noms de classes stables.
 */
(function (root) {
  const U = root.HLAR_ADAPTER_UTILS;
  const GIFT_COINS = root.HLAR_TIKTOK_GIFT_COINS || {};

  function coinsFor(name) {
    const n = (name || '').toLowerCase().trim();
    if (!n) return 0;
    if (GIFT_COINS[n] != null) return GIFT_COINS[n];
    for (const k of Object.keys(GIFT_COINS)) if (n.includes(k)) return GIFT_COINS[k];
    return 0;
  }

  root.HLAR_ADAPTERS.push({
    id: 'tiktok',
    label: 'TikTok',

    matchesHost() { return /(^|\.)tiktok\.com$/.test(location.hostname); },
    isChatFrame() { return /\/live/.test(location.pathname); },
    hasVideo() { return /\/live/.test(location.pathname); },

    chatRootSelectors: [
      '[data-e2e="chat-room"]',
      '[class*="DivChatMessageList"]',
      '[class*="ChatMessageList"]',
      '[class*="DivChatRoomContent"]',
      '[class*="ChatRoom"]'
    ],

    messageSelector: [
      '[data-e2e="chat-message"]',
      '[data-e2e="gift-message"]',
      '[data-e2e="social-message"]',
      '[class*="DivChatMessage"]:not([class*="List"])',
      '[class*="DivGiftMessage"]',
      '[class*="ChatMessageItem"]'
    ].join(','),

    parse(el) {
      const userEl = U.first(el, ['[data-e2e="message-owner-name"]', '[class*="SpanEllipsisName"]', '[class*="Nickname"]', '[class*="DivUserInfo"] span']);
      const user = userEl ? userEl.textContent.trim().replace(/[:：]\s*$/, '') : '';
      const commentEl = U.first(el, ['[data-e2e="chat-message-content"]', '[class*="DivComment"]', '[class*="Comment"]']);
      let text = commentEl ? U.text(commentEl) : U.text(el);
      if (!commentEl && user && text.startsWith(user)) text = text.slice(user.length).replace(/^[:：\s]+/, '');
      const emotes = U.imgAlts(commentEl || el);

      const full = U.text(el);
      const isGiftEl = el.matches('[data-e2e="gift-message"], [class*="Gift"]') || !!el.querySelector('[class*="Gift"]');
      let gift = null;
      if (isGiftEl || /\b(sent|a envoyé|envoyé|a offert)\b/i.test(full)) {
        const countM = full.match(/[x×]\s*(\d+)/i);
        const count = countM ? parseInt(countM[1], 10) : 1;
        // Nom du cadeau : alt de l'image ou texte après "sent"/"a envoyé"
        const alts = U.imgAlts(el).filter((a) => a.toLowerCase() !== user.toLowerCase());
        let name = alts[alts.length - 1] || '';
        const nameM = full.match(/(?:sent|a envoyé|envoyé|a offert)\s+(?:un |une |a |an )?(.+?)(?:\s*[x×]\s*\d+|$)/i);
        if (nameM && nameM[1]) name = nameM[1].trim();
        let unitCoins = coinsFor(name);
        // Certaines interfaces affichent directement les pièces
        const coinM = full.match(/(\d[\d\s.,]*)\s*(?:coins?|pièces?)/i);
        if (coinM) unitCoins = U.parseAmount(coinM[1]) / Math.max(1, count) || unitCoins;
        const amount = (unitCoins || 1) * count;
        gift = { amount, unit: 'Coins', label: `${name || 'Cadeau'}${count > 1 ? ' ×' + count : ''}`, estimated: !unitCoins };
      }

      if (!text && !gift) return null;
      return { user, text: gift ? full : text, emotes, gift };
    },

    channel() {
      const m = location.pathname.match(/^\/@([^/]+)/);
      return m ? m[1] : '';
    },

    title() {
      const t = document.querySelector('[data-e2e="live-title"], [class*="LiveTitle"], h1');
      return (t && t.textContent.trim()) || document.title.replace(/\s*\|\s*TikTok.*$/, '');
    }
  });
})(globalThis);
