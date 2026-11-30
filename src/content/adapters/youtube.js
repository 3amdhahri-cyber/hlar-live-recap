/*
 * Adaptateur YouTube Live. Tous les sélecteurs YouTube sont ici.
 * Le chat YouTube est dans un iframe (youtube.com/live_chat) : le script de
 * l'iframe lit le chat et transmet les messages au cadre principal (vidéo).
 */
(function (root) {
  const U = root.HLAR_ADAPTER_UTILS;

  const GIFT_MEMBERSHIP_VALUE = 5; // 1 abonnement de chaîne offert ~= 5 (devise)

  root.HLAR_ADAPTERS.push({
    id: 'youtube',
    label: 'YouTube',

    matchesHost() { return /(^|\.)youtube\.com$/.test(location.hostname); },
    isChatFrame() { return location.pathname.startsWith('/live_chat'); },
    hasVideo() { return !location.pathname.startsWith('/live_chat'); },

    chatRootSelectors: [
      'yt-live-chat-item-list-renderer #items',
      '#items.yt-live-chat-item-list-renderer',
      '#item-offset',
      'yt-live-chat-app'
    ],

    messageSelector: [
      'yt-live-chat-text-message-renderer',
      'yt-live-chat-paid-message-renderer',
      'yt-live-chat-paid-sticker-renderer',
      'ytd-sponsorships-live-chat-gift-purchase-announcement-renderer',
      'yt-live-chat-membership-item-renderer'
    ].join(','),

    parse(el) {
      const tag = el.tagName.toLowerCase();
      const user = ((U.first(el, ['#author-name', '#header #author-name']) || {}).textContent || '').trim();
      const msgEl = U.first(el, ['#message', '#header-subtext']);
      const text = U.text(msgEl);
      const emotes = U.imgAlts(msgEl);
      let gift = null;

      if (tag === 'yt-live-chat-paid-message-renderer' || tag === 'yt-live-chat-paid-sticker-renderer') {
        const amountEl = U.first(el, ['#purchase-amount', '#purchase-amount-chip', '#price-column']);
        const raw = amountEl ? amountEl.textContent.trim() : '';
        const amount = U.parseAmount(raw);
        if (amount > 0) gift = { amount, unit: '', label: `Super ${tag.includes('sticker') ? 'Sticker' : 'Chat'} ${raw}` };
      } else if (tag === 'ytd-sponsorships-live-chat-gift-purchase-announcement-renderer') {
        const full = U.text(el);
        const m = full.match(/(\d+)/);
        const count = m ? parseInt(m[1], 10) : 1;
        gift = { amount: count * GIFT_MEMBERSHIP_VALUE, unit: '', label: `${count} abonnement${count > 1 ? 's' : ''} offert${count > 1 ? 's' : ''}` };
        const name = U.first(el, ['#author-name', '#header #author-name']);
        return { user: name ? name.textContent.trim() : (full.split(/\s/)[0] || ''), text: full, emotes: [], gift };
      }

      if (!text && !gift) return null;
      return { user, text, emotes, gift };
    },

    channel() {
      const c = document.querySelector('ytd-watch-metadata ytd-channel-name a, #owner #channel-name a, ytd-video-owner-renderer #channel-name a');
      if (c && c.textContent.trim()) return c.textContent.trim();
      const m = location.pathname.match(/^\/@([^/]+)/);
      return m ? m[1] : '';
    },

    title() {
      const t = document.querySelector('ytd-watch-metadata h1, h1.ytd-watch-metadata, h1.title');
      return (t && t.textContent.trim()) || document.title.replace(/\s*-\s*YouTube\s*$/, '');
    }
  });
})(globalThis);
