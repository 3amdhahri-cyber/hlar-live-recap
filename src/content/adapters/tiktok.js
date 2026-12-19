/*
 * Adaptateur TikTok Live. Tous les sélecteurs TikTok sont ici.
 *
 * TikTok change souvent ses noms de classes ("css-xxxx-DivChatMessage") et
 * affiche le chat dans la langue du navigateur. Donc :
 *  - on essaie d'abord les attributs data-e2e et les morceaux de classes connus ;
 *  - sinon, le lecteur de chat (chat-reader.js) repère tout seul la liste du
 *    chat et chaque ligne passe par parseGeneric() ;
 *  - les cadeaux et les lignes "système" (a rejoint, suit…) sont reconnus
 *    dans plusieurs langues.
 */
(function (root) {
  const U = root.HLAR_ADAPTER_UTILS;
  const GIFT_COINS = root.HLAR_TIKTOK_GIFT_COINS || {};
  const MAX_COMBO = 9999;          // limite de sécurité (combo x9999)
  const MAX_UNIT_COINS = 50000;    // le plus cher des cadeaux TikTok ≈ 44 999 pièces

  function coinsFor(name) {
    const n = (name || '').toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!n) return 0;
    if (GIFT_COINS[n] != null) return GIFT_COINS[n];
    let best = 0;
    let bestLen = 0;
    for (const k of Object.keys(GIFT_COINS)) {
      if (k.length > bestLen && (n === k || n.includes(k))) { best = GIFT_COINS[k]; bestLen = k.length; }
    }
    return best;
  }

  // Lignes sans intérêt : "a rejoint", "suit l'hôte", "a partagé", "aime"…
  const SYSTEM_RE = new RegExp([
    'joined', 'beigetreten', 'a rejoint', 'est arrivé', 'se unió', 'se ha unido', 'entrou', 'è entrato', 'katıldı', 'انضم', 'دخل', 'присоединил',
    'followed', 'is following', 'folgte', 'folgt jetzt', 'suit l', 'a suivi', 'siguió', 'sigue a', 'seguiu', 'ha iniziato a seguire', 'takip etti', 'تابع', 'يتابع',
    'shared', 'geteilt', 'a partagé', 'compartió', 'compartilhou', 'ha condiviso', 'paylaştı', 'شارك',
    'liked the live', 'tapped', 'gefällt', 'hat das live', 'a aimé', 'le gustó', 'curtiu', 'beğendi', 'أعجب',
    'LIVE-Creator', 'the host', 'l\'hôte', 'welcome to', 'willkommen', 'bienvenue'
  ].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');

  // Verbe "a envoyé" dans plusieurs langues. Groupe 1 = nom du cadeau.
  const GIFT_PATTERNS = [
    /\bhat\s+(?:eine?n?\s+)?(.+?)\s+(?:gesendet|geschickt|verschickt)/i,                 // DE : hat Rose gesendet
    /\bsent\s+(?:an?\s+)?(.+?)(?=\s*[x×]\s*\d|$)/i,                                        // EN : sent Rose
    /\b(?:a envoyé|a offert|envoie)\s+(?:un |une |des )?(.+?)(?=\s*[x×]\s*\d|$)/i,         // FR
    /\benvi[óo]\s+(?:un |una )?(.+?)(?=\s*[x×]\s*\d|$)/i,                                  // ES
    /\benviou\s+(?:um |uma )?(.+?)(?=\s*[x×]\s*\d|$)/i,                                    // PT
    /\bha (?:inviato|mandato)\s+(?:un |una )?(.+?)(?=\s*[x×]\s*\d|$)/i,                    // IT
    /(?:^|\s)(\S.*?)\s+gönderdi/i,                                                         // TR : Rose gönderdi
    /(?:أرسلت?|ارسل|أهدى)\s+(.+?)(?=\s*[x×]\s*\d|$)/                                      // AR
  ];

  // Anti-doublon : TikTok affiche le même cadeau en combo (x1, x2, x3…),
  // dans le chat ET dans le bandeau. On ne compte que la différence.
  const recentGifts = new Map();
  function dedupe(user, name, count) {
    const key = (user || '?').toLowerCase() + '|' + (name || '?').toLowerCase();
    const now = Date.now();
    for (const [k, v] of recentGifts) if (now - v.t > 15000) recentGifts.delete(k);
    const prev = recentGifts.get(key);
    if (prev && now - prev.t < 15000) {
      if (count <= prev.count) { prev.t = now; return 0; }
      const delta = count - prev.count;
      recentGifts.set(key, { count, t: now });
      return delta;
    }
    recentGifts.set(key, { count, t: now });
    return count;
  }

  function giftFromText(full, user, el, forceGift) {
    let name = '';
    let matched = false;
    for (const re of GIFT_PATTERNS) {
      const m = full.match(re);
      if (m) { name = (m[1] || '').trim(); matched = true; break; }
    }
    if (!matched && !forceGift) return null;
    const countM = full.match(/[x×]\s*(\d+)/i);
    const count = Math.min(countM ? parseInt(countM[1], 10) : 1, MAX_COMBO);
    // Nom du cadeau : texte trouvé, sinon alt de l'image
    const alts = el ? U.imgAlts(el).filter((a) => a.toLowerCase() !== (user || '').toLowerCase()) : [];
    if (user && name.toLowerCase().startsWith(user.toLowerCase())) name = name.slice(user.length).trim();
    name = name.replace(/\s*[x×]\s*\d+.*$/, '').replace(/^(?:hat|a|ha)\s+/i, '').trim();
    if (!name || name.length > 40) name = alts[alts.length - 1] || name;
    let unitCoins = coinsFor(name) || alts.map(coinsFor).find(Boolean) || 0;
    const coinM = full.match(/(\d[\d\s.,]*)\s*(?:coins?|pièces?|münzen|monedas|moedas|monete|جوهرة|عملة)/i);
    if (coinM) unitCoins = U.parseAmount(coinM[1]) / Math.max(1, count) || unitCoins;
    unitCoins = Math.min(unitCoins, MAX_UNIT_COINS);
    if (!matched && !unitCoins && !countM) return null;
    const n = dedupe(user, name, count);
    if (!n) return { duplicate: true };
    return {
      amount: (unitCoins || 1) * n,
      unit: 'Coins',
      label: `${name || 'Cadeau'}${n > 1 ? ' ×' + n : ''}`,
      estimated: !unitCoins
    };
  }

  // Sécurité : un spectateur peut écrire "sent Universe x 99" dans le chat.
  // On ne lit un cadeau que si la ligne est un vrai cadeau TikTok : bloc
  // cadeau connu (forceGift) ou image de cadeau dans la ligne.
  function hasGiftImage(el, user) {
    if (!el || !el.querySelectorAll) return false;
    return Array.from(el.querySelectorAll('img')).some((img) => {
      const src = img.getAttribute('src') || '';
      const alt = (img.getAttribute('alt') || '').trim();
      if (/gift/i.test(src)) return true;
      return !!alt && alt.toLowerCase() !== (user || '').toLowerCase() && coinsFor(alt) > 0;
    });
  }

  function finish(user, text, emotes, full, el, forceGift) {
    const gift = (forceGift || hasGiftImage(el, user)) ? giftFromText(full, user, el, forceGift) : null;
    if (gift && gift.duplicate) return { user, text: full, emotes, system: true };
    if (!gift && full.length < 160 && SYSTEM_RE.test(full)) return { user, text: full, emotes, system: true };
    if (!text && !gift) return null;
    return { user, text: gift ? full : text, emotes, gift };
  }

  // Message de chat normal : jamais de cadeau
  function finishChat(user, text, emotes, full) {
    if (full.length < 160 && SYSTEM_RE.test(full) && !text) return { user, text: full, emotes, system: true };
    if (!text) return null;
    return { user, text, emotes };
  }

  root.HLAR_ADAPTERS.push({
    id: 'tiktok',
    label: 'TikTok',

    matchesHost() { return /(^|\.)tiktok\.com$/.test(location.hostname); },
    isChatFrame() { return /\/live/.test(location.pathname); },
    hasVideo() { return /\/live/.test(location.pathname); },

    chatRootSelectors: [
      '[data-e2e="chat-room"] [class*="MessageList"]',
      '[data-e2e="chat-message-list"]',
      '[class*="DivChatMessageList"]',
      '[class*="ChatMessageList"]',
      '[data-e2e="chat-room"]',
      '[class*="DivChatRoomContent"]'
    ],

    messageSelector: [
      '[data-e2e="chat-message"]',
      '[data-e2e="gift-message"]',
      '[data-e2e="social-message"]',
      '[data-e2e="enter-message"]',
      '[class*="DivChatMessage"]:not([class*="List"]):not([class*="Container"])',
      '[class*="DivGiftMessage"]',
      '[class*="DivSocialMessage"]',
      '[class*="ChatMessageItem"]'
    ].join(','),

    parse(el) {
      if (el.matches('[data-e2e="social-message"], [data-e2e="enter-message"], [class*="DivSocialMessage"]')) {
        return { user: '', text: U.text(el), emotes: [], system: true };
      }
      const userEl = U.first(el, ['[data-e2e="message-owner-name"]', '[class*="SpanEllipsisName"]', '[class*="Nickname"]', '[class*="DivUserInfo"] span']);
      let user = userEl ? userEl.textContent.trim().replace(/[:：]\s*$/, '') : '';
      const commentEl = U.first(el, ['[data-e2e="chat-message-content"]', '[class*="DivComment"]', '[class*="Comment"]']);
      let text = commentEl ? U.text(commentEl) : '';
      const emotes = U.imgAlts(commentEl || el);
      const full = U.text(el);
      if (!userEl || !commentEl) {
        const g = U.genericParse(el);
        if (g) { user = user || g.user; text = text || g.text; }
      }
      // Un message de chat normal (texte tapé par un spectateur) n'est jamais un cadeau
      // (sauf si la ligne contient une vraie image de cadeau).
      const isChatMsg = el.matches('[data-e2e="chat-message"]') && !!commentEl && !hasGiftImage(el, user);
      const isGiftEl = !isChatMsg && (el.matches('[data-e2e="gift-message"], [class*="Gift"]') || !!el.querySelector('[data-e2e="gift-message"], [class*="GiftMessage"]'));
      if (isChatMsg) return finishChat(user, text, emotes, full);
      return finish(user, text, emotes, full, el, isGiftEl);
    },

    // Ligne d'une liste repérée automatiquement (classes inconnues)
    parseGeneric(el) {
      const g = U.genericParse(el);
      if (!g) return null;
      return finish(g.user, g.text, g.emotes, g.full, el, false);
    },

    // Bandeaux de cadeaux qui apparaissent sur la vidéo (hors chat)
    parseGiftBanner(el) {
      if (!el.matches || !(el.matches('[class*="Gift"], [data-e2e*="gift"]') || el.querySelector('[class*="Gift"], [data-e2e*="gift"]'))) return null;
      const g = U.genericParse(el);
      if (!g || g.full.length > 200) return null;
      const gift = giftFromText(g.full, g.user, el, false);
      if (!gift || gift.duplicate) return null;
      return { user: g.user, text: g.full, emotes: [], gift };
    },

    channel() {
      const m = location.pathname.match(/^\/@([^/]+)/);
      return m ? decodeURIComponent(m[1]) : '';
    },

    title() {
      const t = document.querySelector('[data-e2e="live-title"], [class*="LiveTitle"], h1');
      return (t && t.textContent.trim()) || document.title.replace(/\s*\|\s*TikTok.*$/, '');
    }
  });
})(globalThis);
