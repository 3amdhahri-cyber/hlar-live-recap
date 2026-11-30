/*
 * Adaptateur Twitch. Tous les sélecteurs Twitch sont ici.
 * Si Twitch change son site, mets à jour ce fichier.
 */
(function (root) {
  const U = root.HLAR_ADAPTER_UTILS;

  const NOT_CHANNEL = new Set(['directory', 'videos', 'settings', 'subscriptions', 'inventory',
    'wallet', 'drops', 'search', 'downloads', 'p', 'turbo', 'jobs', 'store', 'friends', 'messages']);

  const SUB_GIFT_IN_BITS = 500; // 1 abonnement offert ~= 500 bits (≈ 5 $)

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

      // Bits : cheermotes "Cheer100", "Kappa500"…
      let bits = 0;
      for (const alt of emotes) {
        const m = alt.match(/^[a-z]+?(\d+)$/i);
        if (m) bits += parseInt(m[1], 10);
      }
      if (!bits) {
        const re = /\b(?:cheer|biblethump|kappa|kreygasm|swiftrage|pogchamp|showlove|party|seemsgood|pride|corgo|uni|muxy|anon)(\d+)\b/gi;
        let m;
        while ((m = re.exec(text))) bits += parseInt(m[1], 10);
      }
      const bitsAttr = el.querySelector('[data-bits-amount], .cheermote-amount, [class*="bits-amount"]');
      if (!bits && bitsAttr) bits = U.parseAmount(bitsAttr.getAttribute('data-bits-amount') || bitsAttr.textContent);

      // Abonnements offerts (notices) : "X gifted 5 Tier 1 Subs", "X a offert 5 abonnements"
      const full = U.text(el);
      let gift = null;
      if (bits > 0) {
        gift = { amount: bits, unit: 'Bits', label: `${bits} Bits` };
      } else if (/gift|offert|offre|a donné/i.test(full)) {
        const m = full.match(/(\d[\d\s.,]*)\s*(?:tier\s*\d\s*|de niveau \d\s*)?(?:subs?|abonnements?|abos?)/i);
        const count = m ? U.parseAmount(m[1]) : (/(a|an)\s+(?:tier\s*\d\s*)?sub/i.test(full) || /un abonnement/i.test(full) ? 1 : 0);
        if (count > 0) gift = { amount: count * SUB_GIFT_IN_BITS, unit: 'Bits', label: `${count} abonnement${count > 1 ? 's' : ''} offert${count > 1 ? 's' : ''}` };
      }

      let donor = user.trim();
      if (!donor && gift) donor = (full.split(/\s/)[0] || '').trim();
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
