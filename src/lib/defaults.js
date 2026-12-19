/*
 * HLAR Live Recap — réglages par défaut.
 * Fichier "classique" (pas de module) : il est chargé à la fois par les
 * content scripts, les pages de l'extension et le service worker.
 */
(function (root) {
  const DEFAULT_SETTINGS = {
    // Détection des moments forts
    spikeFactor: 3,            // pic = débit du chat >= 3x la moyenne récente
    windowSec: 10,             // fenêtre d'analyse du chat (secondes)
    minMessages: 8,            // minimum de messages dans la fenêtre pour un pic
    cooldownSec: 30,           // délai minimum entre deux moments automatiques
    preRollSec: 20,            // un moment est daté 20 s avant le pic
    reactionWords: [
      'lol', 'lmao', 'mdr', 'ptdr', 'omg', 'wtf', 'gg', 'wow', 'pog', 'poggers',
      'kekw', 'clip', 'clipped', 'clip it', 'insane', 'incroyable', 'ouf', 'dingue',
      'jpp', 'xd', 'hahaha', 'ahah', 'no way', 'what', 'quoi', 'gooo', 'letsgo',
      "let's go", '🔥', '😂', '🤣', '😱', '💀'
    ],
    // Mots-clés perso (déclenchent une sauvegarde)
    keywords: ['giveaway'],
    // Gros cadeaux : seuils par plateforme (unités natives)
    giftThreshold: {
      tiktok: 1000,   // pièces (coins)
      twitch: 1000,   // bits (1 abonnement offert ~= 500 bits)
      youtube: 20     // montant du Super Chat (devise affichée)
    },
    // Clips
    autoClip: true,
    clipBeforeSec: 20,
    clipAfterSec: 10,
    videoBitrate: 2500000,
    // Alertes
    notifyWhenAway: true,
    showOverlay: true,
    // Vie privée : pseudos des spectateurs sur les images et vidéos partagées
    sharePseudos: false
  };

  // Valeur approximative en pièces TikTok des cadeaux les plus courants.
  // Sert quand la page n'affiche que le nom du cadeau. Facile à compléter.
  const TIKTOK_GIFT_COINS = {
    'rose': 1, 'rosa': 1, 'tiktok': 1, 'gg': 1, 'ice cream cone': 1, 'heart me': 1,
    'finger heart': 5, 'coeur avec les doigts': 5, 'mini speaker': 1,
    'perfume': 20, 'parfum': 20, 'doughnut': 30, 'beignet': 30,
    'hand hearts': 100, 'coeurs avec les mains': 100, 'confetti': 100,
    'hat and mustache': 99, 'paper crane': 99, 'love bang': 25,
    'corgi': 299, 'swan': 699, 'cygne': 699, 'money gun': 500, 'pistolet à billets': 500,
    'galaxy': 1000, 'galaxie': 1000, 'fireworks': 1088, "feux d'artifice": 1088,
    'whale diving': 2150, 'baleine': 2150, 'motorcycle': 2988, 'moto': 2988,
    'private jet': 4888, 'jet privé': 4888, 'sports car': 7000, 'voiture de sport': 7000,
    'interstellar': 10000, 'falcon': 10999, 'faucon': 10999, 'rosa nebula': 15000,
    'phoenix': 25999, 'phénix': 25999, 'dragon flame': 26999, 'lion': 29999,
    'pegasus': 42999, 'pégase': 42999, 'tiktok universe': 44999, 'universe': 44999,
    'tiktok stars': 39999, 'thunder falcon': 39999,
    // Noms traduits (TikTok affiche le cadeau dans la langue du navigateur)
    'fingerherz': 5, 'parfüm': 20, 'konfetti': 100, 'schwan': 699, 'geldpistole': 500,
    'feuerwerk': 1088, 'motorrad': 2988, 'privatjet': 4888, 'sportwagen': 7000,
    'falke': 10999, 'phönix': 25999, 'löwe': 29999, 'universum': 44999,
    'león': 29999, 'leão': 29999, 'leone': 29999, 'aslan': 29999, 'cisne': 699, 'galaxia': 1000,
    'وردة': 1, 'ورده': 1, 'أسد': 29999, 'اسد': 29999, 'مجرة': 1000, 'ألعاب نارية': 1088
  };

  const PLATFORM_LABEL = { twitch: 'Twitch', youtube: 'YouTube', tiktok: 'TikTok' };
  const GIFT_UNIT = { tiktok: 'Coins', twitch: 'Bits', youtube: '' };

  root.HLAR_DEFAULTS = DEFAULT_SETTINGS;
  root.HLAR_TIKTOK_GIFT_COINS = TIKTOK_GIFT_COINS;
  root.HLAR_PLATFORM_LABEL = PLATFORM_LABEL;
  root.HLAR_GIFT_UNIT = GIFT_UNIT;

  root.hlarMergeSettings = function (saved) {
    const s = Object.assign({}, DEFAULT_SETTINGS, saved || {});
    s.giftThreshold = Object.assign({}, DEFAULT_SETTINGS.giftThreshold, (saved && saved.giftThreshold) || {});
    return s;
  };

  // Retire le pseudo du donateur d'une raison ("Gros cadeau : 1 000 Bits par X" -> "Gros cadeau : 1 000 Bits")
  root.hlarStripPseudo = function (text) {
    return String(text || '').replace(/(Gros cadeau : [^+]*?) par [^+]+?(?=\s\+\s|$)/g, '$1');
  };

  root.hlarFormatNumber = function (n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('fr-FR').replace(/ /g, ' ');
  };

  root.hlarFormatDuration = function (ms) {
    const total = Math.max(0, Math.floor((ms || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (x) => String(x).padStart(2, '0');
    return `${p(h)}:${p(m)}:${p(s)}`;
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
