// HLAR Live Recap — icônes 3D brillantes (SVG, dessinées pour le projet).
// Chaque appel génère des identifiants de dégradés uniques.

let n = 0;
const uid = () => 'h' + (++n).toString(36);

// Reflet brillant commun
const gloss = (id, d) => `<path d="${d}" fill="url(#${id})" opacity=".55"/>`;
const glossGrad = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;

export const icons = {
  logo() {
    const a = uid(), b = uid(), c = uid(), d = uid(), e = uid(), g = uid();
    return `<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="${a}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#38bdf8"/><stop offset=".45" stop-color="#7c3aed"/><stop offset="1" stop-color="#e879f9"/></linearGradient>
      <linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a6e"/><stop offset="1" stop-color="#0c0828"/></linearGradient>
      <linearGradient id="${c}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9ccff"/></linearGradient>
      <linearGradient id="${d}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset=".55" stop-color="#ffc53d"/><stop offset="1" stop-color="#e08a00"/></linearGradient>
      <radialGradient id="${e}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ff8a9e"/><stop offset="1" stop-color="#e11d48"/></radialGradient>
      ${glossGrad(g)}
    </defs>
      <g transform="rotate(-8 64 70)">
        <rect x="12" y="34" width="104" height="76" rx="24" fill="#120a3a" transform="translate(0 6)" opacity=".7"/>
        <rect x="12" y="34" width="104" height="76" rx="24" fill="url(#${a})"/>
        <rect x="22" y="44" width="84" height="56" rx="16" fill="url(#${b})"/>
        <path d="M54 56 L80 72 L54 88 Z" fill="url(#${c})" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
        ${gloss(g, 'M24 38 h80 a20 20 0 0 1 10 6 H18 a20 20 0 0 1 6-6z')}
        <circle cx="106" cy="40" r="8" fill="url(#${e})" stroke="#fff" stroke-width="2"/>
      </g>
      <g transform="translate(10 2) rotate(-14 26 20)">
        <path d="M6 30 L2 8 L16 18 L26 2 L36 18 L50 8 L46 30 Z" fill="url(#${d})" stroke="#a65f00" stroke-width="1.5" stroke-linejoin="round"/>
        <rect x="6" y="28" width="40" height="7" rx="2" fill="url(#${d})" stroke="#a65f00" stroke-width="1.5"/>
        <circle cx="26" cy="20" r="3" fill="#fff6c2"/>
        ${gloss(g, 'M8 26 L5 12 L16 20 Z')}
      </g>
    </svg>`;
  },

  flame() {
    const a = uid(), b = uid();
    return `<svg viewBox="0 0 48 48"><defs>
      <radialGradient id="${a}" cx=".5" cy=".78" r=".75"><stop offset="0" stop-color="#fff6b0"/><stop offset=".3" stop-color="#ffc21a"/><stop offset=".7" stop-color="#ff5a1f"/><stop offset="1" stop-color="#d4145a"/></radialGradient>
      ${glossGrad(b)}</defs>
      <path fill="url(#${a})" d="M24 2c2 8-6 10-6 18 0-4-3-6-4.5-6.5C14.4 19.5 8 23 8 30.5 8 39 15 46 24 46s16-7 16-15.5C40 18 26 14 24 2z"/>
      <path fill="#fff7c8" opacity=".9" d="M24 46c-5 0-8-3.5-8-8 0-5 4-7 5-11 2 3 3 4 3 4s1-3 3-5c1 3 5 6 5 12 0 4.5-3 8-8 8z"/>
      ${gloss(b, 'M17 20c-3 3-6 6-6 11 0 1 .1 2 .4 3C11 27 14 24 17 20z')}
    </svg>`;
  },

  gift() {
    const a = uid(), b = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs>
      <linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8cc6"/><stop offset="1" stop-color="#c2185b"/></linearGradient>
      <linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset="1" stop-color="#f59f00"/></linearGradient>
      ${glossGrad(g)}</defs>
      <rect x="6" y="20" width="36" height="24" rx="4" fill="url(#${a})"/>
      <rect x="4" y="13" width="40" height="10" rx="3" fill="url(#${a})"/>
      <rect x="21" y="13" width="6" height="31" fill="url(#${b})"/>
      <path d="M24 13c-4-9-14-8-12-2 1.5 3 7 2 12 2zm0 0c4-9 14-8 12-2-1.5 3-7 2-12 2z" fill="url(#${b})" stroke="#c77a00" stroke-width="1"/>
      ${gloss(g, 'M6 14h36v4H6z')}
      <rect x="7" y="23" width="34" height="3" fill="#000" opacity=".15"/>
    </svg>`;
  },

  trophy() {
    const a = uid(), b = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs>
      <linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#ffc53d"/><stop offset="1" stop-color="#d98200"/></linearGradient>
      <linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb020"/><stop offset="1" stop-color="#a65f00"/></linearGradient>
      ${glossGrad(g)}</defs>
      <path d="M12 8h-6v5c0 6 4 10 9 10" fill="none" stroke="url(#${b})" stroke-width="4" stroke-linecap="round"/>
      <path d="M36 8h6v5c0 6-4 10-9 10" fill="none" stroke="url(#${b})" stroke-width="4" stroke-linecap="round"/>
      <path d="M12 5h24v10c0 8-5 14-12 14S12 23 12 15z" fill="url(#${a})"/>
      <rect x="21" y="28" width="6" height="7" fill="url(#${b})"/>
      <path d="M14 42c0-4 4-7 10-7s10 3 10 7z" fill="url(#${b})"/>
      <rect x="12" y="41" width="24" height="4" rx="2" fill="url(#${a})"/>
      ${gloss(g, 'M14 6h8v10c0 5-2 8-4 9-3-2-4-5-4-9z')}
    </svg>`;
  },

  scissors() {
    const a = uid();
    return `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3d6ff"/></linearGradient></defs>
      <circle cx="12" cy="34" r="6" stroke="url(#${a})" stroke-width="4"/><circle cx="12" cy="14" r="6" stroke="url(#${a})" stroke-width="4"/>
      <path d="M17 17 L42 38 M17 31 L42 10" stroke="url(#${a})" stroke-width="4" stroke-linecap="round"/></svg>`;
  },

  camera() {
    const a = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b4fe"/><stop offset=".5" stop-color="#a855f7"/><stop offset="1" stop-color="#6d28d9"/></linearGradient>${glossGrad(g)}</defs>
      <rect x="4" y="12" width="28" height="26" rx="7" fill="url(#${a})"/><path d="M32 21 L44 14 V36 L32 29 Z" fill="url(#${a})"/>
      <circle cx="13" cy="10" r="5" fill="url(#${a})"/><circle cx="24" cy="9" r="4" fill="url(#${a})"/>
      ${gloss(g, 'M6 14h24v6H6z')}</svg>`;
  },

  chart() {
    const a = uid(), b = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#2563eb"/></linearGradient><linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#6d28d9"/></linearGradient>${glossGrad(g)}</defs>
      <rect x="5" y="26" width="10" height="18" rx="3" fill="url(#${a})"/><rect x="19" y="16" width="10" height="28" rx="3" fill="url(#${a})"/><rect x="33" y="5" width="10" height="39" rx="3" fill="url(#${b})"/>
      ${gloss(g, 'M6 27h8v5H6zM20 17h8v5h-8zM34 6h8v5h-8z')}</svg>`;
  },

  bell() {
    const a = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset=".6" stop-color="#ffb020"/><stop offset="1" stop-color="#d97706"/></linearGradient>${glossGrad(g)}</defs>
      <path d="M24 4c-8 0-13 6-13 14v9l-4 7h34l-4-7v-9C37 10 32 4 24 4z" fill="url(#${a})"/><circle cx="24" cy="39" r="5" fill="url(#${a})"/>
      ${gloss(g, 'M16 10c2-3 5-4 8-4v10c-3 0-6 1-9 3 0-4 0-6 1-9z')}</svg>`;
  },

  search() {
    const a = uid();
    return `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
      <circle cx="20" cy="20" r="13" stroke="url(#${a})" stroke-width="5"/><path d="M30 30 L43 43" stroke="url(#${a})" stroke-width="6" stroke-linecap="round"/>
      <path d="M13 16c1-3 4-5 7-5" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/></svg>`;
  },

  doc() {
    const a = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9d5ff"/><stop offset="1" stop-color="#a855f7"/></linearGradient>${glossGrad(g)}</defs>
      <path d="M10 4h20l10 10v28a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" fill="url(#${a})"/><path d="M30 4v10h10z" fill="#7c3aed"/>
      <path d="M14 22h20M14 29h20M14 36h13" stroke="#4c1d95" stroke-width="3" stroke-linecap="round"/>${gloss(g, 'M10 6h18v6H10z')}</svg>`;
  },

  share() {
    const a = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs>
      <path d="M14 24 L34 12 M14 24 L34 36" stroke="url(#${a})" stroke-width="4"/>
      <circle cx="12" cy="24" r="7" fill="url(#${a})"/><circle cx="36" cy="11" r="7" fill="url(#${a})"/><circle cx="36" cy="37" r="7" fill="url(#${a})"/>
      <circle cx="10" cy="21" r="2" fill="#fff" opacity=".7"/><circle cx="34" cy="8" r="2" fill="#fff" opacity=".7"/><circle cx="34" cy="34" r="2" fill="#fff" opacity=".7"/></svg>`;
  },

  shield() {
    const a = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#86efac"/><stop offset="1" stop-color="#16a34a"/></linearGradient>${glossGrad(g)}</defs>
      <path d="M24 3 L42 10 V22 C42 34 34 42 24 46 C14 42 6 34 6 22 V10 Z" fill="url(#${a})"/>
      <rect x="17" y="22" width="14" height="11" rx="2" fill="#064e3b"/><path d="M19 22v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#064e3b" stroke-width="3"/>
      ${gloss(g, 'M8 11 L24 5 V20 C17 20 11 22 8 24z')}</svg>`;
  },

  puzzle() {
    const a = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>
      <path d="M8 14h9a5 5 0 1 1 10 0h9v9a5 5 0 1 1 0 10v9H27a5 5 0 1 0-10 0H8V33a5 5 0 1 0 0-10z" fill="url(#${a})"/></svg>`;
  },

  heart() {
    const a = uid(), g = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fab"/><stop offset="1" stop-color="#e11d48"/></linearGradient>${glossGrad(g)}</defs>
      <path d="M24 43 C10 33 4 26 4 17 A10 10 0 0 1 24 12 A10 10 0 0 1 44 17 C44 26 38 33 24 43z" fill="url(#${a})"/>${gloss(g, 'M9 13a7 7 0 0 1 11 0c-4 1-8 4-10 8-2-3-2-6-1-8z')}</svg>`;
  },

  crown() {
    const a = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff080"/><stop offset="1" stop-color="#f59f00"/></linearGradient></defs>
      <path d="M6 36 L3 12 L16 22 L24 6 L32 22 L45 12 L42 36 Z" fill="url(#${a})" stroke="#a65f00" stroke-width="1.5" stroke-linejoin="round"/><rect x="6" y="35" width="36" height="6" rx="2" fill="url(#${a})"/></svg>`;
  },

  gear() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
  },

  play() {
    return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="rgba(10,6,34,.75)" stroke="#fff" stroke-width="1.5"/><path d="M10 8 L16 12 L10 16 Z" fill="#fff"/></svg>`;
  },

  trash() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>`;
  },

  download() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>`;
  },

  edit() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>`;
  },

  /* ---- Plateformes ---- */
  twitch() {
    const a = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b38cff"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>
      <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#${a})"/><path d="M14 10 L12 16 V36 H18 V40 H22 L26 36 H31 L38 29 V10 Z M35 27 L31 31 H25 L21 35 V31 H16 V13 H35 Z" fill="#fff"/><rect x="23" y="17" width="3" height="8" fill="#fff"/><rect x="29" y="17" width="3" height="8" fill="#fff"/>
      <rect x="4" y="4" width="40" height="12" rx="8" fill="#fff" opacity=".15"/></svg>`;
  },

  youtube() {
    const a = uid();
    return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4d4d"/><stop offset="1" stop-color="#d90000"/></linearGradient></defs>
      <rect x="2" y="8" width="44" height="32" rx="10" fill="url(#${a})"/><path d="M20 16 L32 24 L20 32 Z" fill="#fff"/><rect x="5" y="10" width="38" height="9" rx="6" fill="#fff" opacity=".15"/></svg>`;
  },

  tiktok() {
    const p = 'M27 6h6c.5 4 3 7 7 7.5v6c-2.6 0-5-.8-7-2.2V30a10 10 0 1 1-10-10h1v6.2a4 4 0 1 0 3 3.8z';
    return `<svg viewBox="0 0 48 48"><rect x="2" y="2" width="44" height="44" rx="11" fill="#0b0b12"/>
      <path d="${p}" fill="#25f4ee" transform="translate(-1.5 -1)"/><path d="${p}" fill="#fe2c55" transform="translate(1.5 1)"/><path d="${p}" fill="#fff"/></svg>`;
  },

  instagram() {
    const a = uid();
    return `<svg viewBox="0 0 48 48"><defs><radialGradient id="${a}" cx=".3" cy="1" r="1.2"><stop offset="0" stop-color="#ffd776"/><stop offset=".3" stop-color="#f56040"/><stop offset=".6" stop-color="#c13584"/><stop offset="1" stop-color="#5851db"/></radialGradient></defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#${a})"/><rect x="11" y="11" width="26" height="26" rx="8" fill="none" stroke="#fff" stroke-width="3.5"/><circle cx="24" cy="24" r="6.5" fill="none" stroke="#fff" stroke-width="3.5"/><circle cx="32" cy="16" r="2" fill="#fff"/></svg>`;
  },

  x() {
    return `<svg viewBox="0 0 48 48"><rect x="2" y="2" width="44" height="44" rx="11" fill="#0b0b12" stroke="#3a3a4a"/><path d="M13 12h7l15 24h-7z" fill="#fff"/><path d="M34 12 L14 36" stroke="#fff" stroke-width="3"/></svg>`;
  }
};

export function icon(name, size, cls) {
  const s = size || 24;
  return `<span class="ico ${cls || ''}" style="width:${s}px;height:${s}px" aria-hidden="true">${icons[name]()}</span>`;
}

export function platformIcon(platform, size) {
  return icon(platform === 'twitch' ? 'twitch' : platform === 'youtube' ? 'youtube' : 'tiktok', size || 20);
}
