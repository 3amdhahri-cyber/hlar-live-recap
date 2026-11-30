/*
 * HLAR Live Recap — bulle "Moment fort détecté !" affichée sur le live.
 * Dans un Shadow DOM pour ne pas casser le style du site.
 */
(function (root) {
  let host = null;
  let shadow = null;

  const CSS = `
    :host { all: initial; }
    .wrap { position: fixed; z-index: 2147483646; pointer-events: none; transform: translate(-50%, -50%); }
    .toast {
      font: 700 17px/1.2 "Inter", "Segoe UI", system-ui, sans-serif; color: #fff;
      display: flex; align-items: center; gap: 10px; padding: 12px 20px 12px 14px;
      border-radius: 16px; white-space: nowrap;
      background: linear-gradient(180deg, rgba(46,22,92,.96), rgba(18,10,44,.96));
      border: 1.5px solid #b88cff;
      box-shadow: 0 0 0 1px rgba(180,120,255,.25), 0 0 24px rgba(168,85,247,.85), 0 0 60px rgba(124,58,237,.55),
                  0 14px 30px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.25);
      transform: perspective(600px) rotateX(10deg) translateY(10px) scale(.85); opacity: 0;
      transition: transform .35s cubic-bezier(.2,1.4,.4,1), opacity .25s ease;
    }
    .toast.show { transform: perspective(600px) rotateX(0deg) translateY(0) scale(1); opacity: 1; }
    .toast.gift { border-color: #ffb347; box-shadow: 0 0 24px rgba(255,140,40,.85), 0 0 60px rgba(255,90,40,.45), 0 14px 30px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.25); }
    .sub { display: block; font-weight: 600; font-size: 13px; color: #d9c8ff; margin-top: 2px; }
    .icon { width: 30px; height: 30px; flex: none; filter: drop-shadow(0 3px 6px rgba(0,0,0,.5)); }
    .tail { position: absolute; left: 50%; bottom: -9px; width: 16px; height: 16px; transform: translateX(-50%) rotate(45deg);
            background: rgba(18,10,44,.96); border-right: 1.5px solid #b88cff; border-bottom: 1.5px solid #b88cff; }
    .toast.gift .tail { border-color: #ffb347; }
    .rec { position: fixed; z-index: 2147483646; display:flex; align-items:center; gap:6px; padding: 5px 10px; border-radius: 999px;
           font: 700 11px/1 "Inter", system-ui, sans-serif; color:#fff; letter-spacing:.04em;
           background: rgba(18,10,44,.85); border: 1px solid rgba(184,140,255,.6); box-shadow: 0 0 12px rgba(168,85,247,.6); }
    .dot { width:8px; height:8px; border-radius:50%; background:#ff3b5c; box-shadow: 0 0 8px #ff3b5c; animation: p 1.2s infinite; }
    @keyframes p { 50% { opacity: .35; } }
    @media (prefers-reduced-motion: reduce) { .toast { transition: opacity .2s; transform: none; } .dot { animation: none; } }
  `;

  const FLAME = `<svg class="icon" viewBox="0 0 32 32"><defs><radialGradient id="f1" cx=".5" cy=".75" r=".7"><stop offset="0" stop-color="#fff3a0"/><stop offset=".35" stop-color="#ffb020"/><stop offset=".75" stop-color="#ff5a1f"/><stop offset="1" stop-color="#d4145a"/></radialGradient></defs><path fill="url(#f1)" d="M16 2c1.5 5-4 7-4 12 0-2.5-2-4-3-4.5C9.6 13 6 15.6 6 20.5 6 26 10.5 30 16 30s10-4 10-9.5C26 12 17.5 9.5 16 2z"/><path fill="#fff" opacity=".35" d="M12 14c-1 2-2 3.5-2 6 0 .8.1 1.5.4 2.2C9 17.5 11 16 12 14z"/></svg>`;
  const GIFT = `<svg class="icon" viewBox="0 0 32 32"><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7ab8"/><stop offset="1" stop-color="#c2185b"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f59f00"/></linearGradient></defs><rect x="4" y="13" width="24" height="16" rx="3" fill="url(#g1)"/><rect x="3" y="9" width="26" height="6" rx="2" fill="url(#g1)"/><rect x="14" y="9" width="4" height="20" fill="url(#g2)"/><path d="M16 9c-3-6-9-5-8-1 1 2 5 1 8 1zm0 0c3-6 9-5 8-1-1 2-5 1-8 1z" fill="url(#g2)"/><rect x="5" y="14" width="22" height="2" fill="#fff" opacity=".25"/></svg>`;

  function ensure() {
    if (host && document.documentElement.contains(host)) return;
    host = document.createElement('hlar-live-recap-overlay');
    shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);
    document.documentElement.appendChild(host);
  }

  function anchor(video) {
    const r = video && video.getBoundingClientRect();
    if (r && r.width > 100 && r.height > 60) return { x: r.left + r.width / 2, y: r.top + r.height * 0.62 };
    return { x: window.innerWidth / 2, y: 120 };
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  root.HlarOverlay = {
    toast(video, { title, sub, kind }) {
      ensure();
      const pos = anchor(video);
      const wrap = document.createElement('div');
      wrap.className = 'wrap';
      wrap.style.left = pos.x + 'px';
      wrap.style.top = pos.y + 'px';
      wrap.innerHTML = `<div class="toast ${kind === 'gift' ? 'gift' : ''}">${kind === 'gift' ? GIFT : FLAME}<div>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</div><div class="tail"></div></div>`;
      shadow.appendChild(wrap);
      const t = wrap.firstElementChild;
      requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
      setTimeout(() => t.classList.remove('show'), 3800);
      setTimeout(() => wrap.remove(), 4300);
    },

    recBadge(video, on) {
      ensure();
      let b = shadow.querySelector('.rec');
      if (!on) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('div');
        b.className = 'rec';
        b.innerHTML = '<span class="dot"></span>HLAR · CLIP';
        shadow.appendChild(b);
      }
      const r = video && video.getBoundingClientRect();
      b.style.left = ((r && r.width > 100 ? r.left : 0) + 12) + 'px';
      b.style.top = ((r && r.height > 60 ? r.top : 0) + 12) + 'px';
      clearTimeout(b._t);
      b._t = setTimeout(() => b.remove(), 25000);
    }
  };
})(globalThis);
