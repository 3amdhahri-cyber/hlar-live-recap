// HLAR Live Recap — outils d'interface partagés (pages de l'extension).

export const $ = (sel, el) => (el || document).querySelector(sel);
export const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Miniature sûre : seulement une image "data:" créée par HLAR, sinon rien.
export function safeThumb(src) {
  return typeof src === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src) ? src : '';
}

// Nom de fichier sûr (pas de / \\ : * ? " < > | ni caractères invisibles)
export function safeFileName(name, fallback) {
  const s = String(name || '').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80);
  return s || fallback || 'hlar';
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Effet 3D : la carte s'incline selon la position de la souris.
export function enableTilt(root, maxDeg) {
  if (reduceMotion) return;
  const max = maxDeg || 7;
  (root || document).addEventListener('pointermove', (e) => {
    const card = e.target.closest && e.target.closest('.tilt');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const k = Math.min(1, 260 / Math.max(r.width, r.height)); // grandes cartes = inclinaison plus douce
    card.style.transform = `perspective(900px) rotateX(${(-y * max * k).toFixed(2)}deg) rotateY(${(x * max * k).toFixed(2)}deg) translateZ(4px)`;
  });
  (root || document).addEventListener('pointerout', (e) => {
    const card = e.target.closest && e.target.closest('.tilt');
    if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
  });
}

let toastEl = null;
export function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'page-toast';
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

export const fmtNum = (n) => globalThis.hlarFormatNumber(n);
export const fmtDur = (ms) => globalThis.hlarFormatDuration(ms);

export function fmtDate(t) {
  return new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function giftText(g, platform) {
  if (!g) return '';
  const unit = g.unit || '';
  return `${fmtNum(g.amount)}${unit ? ' ' + unit : ''}`;
}

export function topDonors(session, n) {
  return Object.entries((session && session.donors) || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, n || 3)
    .map(([name, total]) => ({ name, total }));
}

export function unitFor(platform) {
  return (globalThis.HLAR_GIFT_UNIT || {})[platform] || '';
}

// Graphique d'ambiance néon (canvas). points = [[t, valeur], ...]
export function drawMood(canvas, points, opts) {
  const o = Object.assign({ markers: [], glow: true, fill: true, lineWidth: 2.5, peak: true }, opts || {});
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || canvas.width;
  const h = canvas.clientHeight || canvas.height;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  drawMoodOn(ctx, 0, 0, w, h, points, o);
}

export function drawMoodOn(ctx, x0, y0, w, h, points, o) {
  o = Object.assign({ markers: [], glow: true, fill: true, lineWidth: 2.5, peak: true }, o || {});
  let pts = points && points.length ? points : [];
  if (pts.length < 2) {
    // ligne calme par défaut
    pts = Array.from({ length: 40 }, (_, i) => [i, 1 + Math.sin(i / 2) * 0.4 + Math.sin(i * 1.7) * 0.2]);
  }
  const t0 = pts[0][0];
  const t1 = pts[pts.length - 1][0] || t0 + 1;
  const max = Math.max(1, ...pts.map((p) => p[1]));
  const pad = 6;
  const X = (t) => x0 + pad + ((t - t0) / Math.max(1, t1 - t0)) * (w - pad * 2);
  const Y = (v) => y0 + h - pad - (v / max) * (h - pad * 2 - 10);

  const path = new Path2D();
  pts.forEach((p, i) => {
    const x = X(p[0]); const y = Y(p[1]);
    if (i === 0) path.moveTo(x, y);
    else {
      const prev = pts[i - 1];
      const cx = (X(prev[0]) + x) / 2;
      path.bezierCurveTo(cx, Y(prev[1]), cx, y, x, y);
    }
  });

  if (o.fill) {
    const area = new Path2D(path);
    area.lineTo(X(pts[pts.length - 1][0]), y0 + h);
    area.lineTo(X(pts[0][0]), y0 + h);
    area.closePath();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, 'rgba(168,85,247,.55)');
    g.addColorStop(1, 'rgba(79,124,255,0)');
    ctx.fillStyle = g;
    ctx.fill(area);
  }

  const lg = ctx.createLinearGradient(x0, 0, x0 + w, 0);
  lg.addColorStop(0, '#4f7cff');
  lg.addColorStop(.5, '#a855f7');
  lg.addColorStop(1, '#d946ef');
  ctx.save();
  if (o.glow) { ctx.shadowColor = 'rgba(190,120,255,.95)'; ctx.shadowBlur = 12; }
  ctx.strokeStyle = lg;
  ctx.lineWidth = o.lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke(path);
  ctx.restore();

  if (o.peak && points && points.length > 1) {
    let pk = pts[0];
    pts.forEach((p) => { if (p[1] > pk[1]) pk = p; });
    const px = X(pk[0]); const py = Y(pk[1]);
    const rg = ctx.createRadialGradient(px, py, 0, px, py, 16);
    rg.addColorStop(0, 'rgba(255,255,255,.95)');
    rg.addColorStop(.3, 'rgba(232,180,255,.7)');
    rg.addColorStop(1, 'rgba(168,85,247,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  (o.markers || []).forEach((t) => {
    if (t < t0 || t > t1) return;
    const x = X(t);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,200,80,.6)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(x, y0 + 4); ctx.lineTo(x, y0 + h); ctx.stroke();
    ctx.restore();
  });
}

export async function getSession(id) {
  const key = 'session:' + id;
  const r = await chrome.storage.local.get(key);
  return r[key] || null;
}

export async function getSettings() {
  const r = await chrome.storage.local.get('settings');
  return globalThis.hlarMergeSettings(r.settings);
}

export function openPage(path) {
  chrome.tabs.create({ url: chrome.runtime.getURL(path) });
}
