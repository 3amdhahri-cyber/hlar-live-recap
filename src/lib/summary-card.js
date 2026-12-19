// HLAR Live Recap — carte « Résumé du live » (image 1080×1350 à partager).

import { icons } from '../ui/icons.js';
import { drawMoodOn, topDonors } from '../ui/common.js';

const W = 1080;
const H = 1350;

function svgImage(svg, size) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    const sized = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `)
      .replace('xmlns="http://www.w3.org/2000/svg" xmlns="http://www.w3.org/2000/svg"', 'xmlns="http://www.w3.org/2000/svg"');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized);
  });
}

function dataImage(src) {
  return new Promise((resolve) => {
    if (typeof src !== 'string' || !/^data:image\//.test(src)) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Carte 3D : ombres en couches + reflet + bordure néon
function card3d(ctx, x, y, w, h, r, glow) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  rr(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(44,28,108,.95)');
  g.addColorStop(1, 'rgba(16,10,50,.97)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.save();
  if (glow) { ctx.shadowColor = 'rgba(168,85,247,.8)'; ctx.shadowBlur = 26; }
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = glow ? 'rgba(200,160,255,.85)' : 'rgba(150,105,255,.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();
  const gl = ctx.createLinearGradient(0, y, 0, y + h * 0.4);
  gl.addColorStop(0, 'rgba(255,255,255,.10)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(x, y, w, h * 0.4);
  ctx.restore();
}

function fmtNum(n) { return globalThis.hlarFormatNumber(n); }
function fmtDur(ms) { return globalThis.hlarFormatDuration(ms); }

function fit(ctx, text, maxW) {
  let t = String(text || '');
  if (ctx.measureText(t).width <= maxW) return t;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

export function topMoments(session, n) {
  return (session.moments || []).slice().sort((a, b) => b.score - a.score).slice(0, n || 5).sort((a, b) => a.t - b.t);
}

// Réglage "sharePseudos" : par défaut, aucun pseudo de spectateur sur la carte.
async function showPseudos() {
  try {
    const { settings } = await chrome.storage.local.get('settings');
    return !!globalThis.hlarMergeSettings(settings).sharePseudos;
  } catch (e) {
    return false;
  }
}

export async function renderSummaryCard(session, canvas) {
  const pseudos = await showPseudos();
  const reasonOf = (m) => (pseudos ? m.reason : globalThis.hlarStripPseudo(m.reason));
  canvas = canvas || document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  await document.fonts.ready;
  const F = '"HLAR Inter", "Inter", system-ui, sans-serif';
  const FD = '"HLAR Display", "HLAR Inter", system-ui, sans-serif';

  // Fond
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#120b3c');
  bg.addColorStop(1, '#05031a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  glow(W * 0.9, 0, 700, 'rgba(124,58,237,.55)');
  glow(0, H * 0.45, 600, 'rgba(79,124,255,.25)');
  glow(W * 0.6, H * 1.05, 700, 'rgba(217,70,239,.3)');

  // En-tête : logo + titre
  const logo = await svgImage(icons.logo(), 150);
  if (logo) ctx.drawImage(logo, 60, 48, 150, 150);
  ctx.fillStyle = '#fff';
  ctx.font = `italic 900 96px ${FD}`;
  ctx.shadowColor = 'rgba(168,85,247,.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('HLAR', 232, 128);
  const tg = ctx.createLinearGradient(232, 0, 700, 0);
  tg.addColorStop(0, '#a78bfa'); tg.addColorStop(.5, '#c084fc'); tg.addColorStop(1, '#f0abfc');
  ctx.fillStyle = tg;
  ctx.font = `italic 800 62px ${FD}`;
  ctx.fillText('Live Recap', 236, 190);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#d6cdf5';
  ctx.font = `700 30px ${F}`;
  ctx.textAlign = 'right';
  ctx.fillText('Résumé du live', W - 60, 110);
  ctx.font = `600 26px ${F}`;
  ctx.fillStyle = '#9d93c7';
  const plat = (globalThis.HLAR_PLATFORM_LABEL || {})[session.platform] || '';
  ctx.fillText(fit(ctx, `${plat} · ${session.channel}`, 420), W - 60, 150);
  const dur = (session.endedAt || session.lastActivity || Date.now()) - session.startedAt;
  ctx.fillText(`${new Date(session.startedAt).toLocaleDateString('fr-FR')} · ${fmtDur(dur)}`, W - 60, 188);
  ctx.textAlign = 'left';

  // Stats
  const stats = [
    ['Moments forts', String((session.moments || []).length)],
    ['Pic d\'ambiance', session.peak ? `${Math.round(session.peak.rate || 0)} msg/10s` : '—'],
    ['Plus gros cadeau', session.biggestGift ? `${fmtNum(session.biggestGift.amount)} ${session.biggestGift.unit || ''}`.trim() : '—']
  ];
  const sw = (W - 120 - 40) / 3;
  stats.forEach(([label, value], i) => {
    const x = 60 + i * (sw + 20);
    card3d(ctx, x, 240, sw, 140, 26, i === 0);
    ctx.fillStyle = '#d6cdf5';
    ctx.font = `700 24px ${F}`;
    ctx.fillText(label, x + 24, 285);
    ctx.fillStyle = '#fff';
    let fs = 44;
    ctx.font = `800 ${fs}px ${F}`;
    while (fs > 24 && ctx.measureText(value).width > sw - 48) { fs -= 2; ctx.font = `800 ${fs}px ${F}`; }
    ctx.fillText(fit(ctx, value, sw - 48), x + 24, 350);
  });

  // Top 5 moments
  card3d(ctx, 60, 410, W - 120, 560, 30, true);
  ctx.fillStyle = '#fff';
  ctx.font = `italic 900 44px ${FD}`;
  ctx.fillText('Top 5 Moments', 96, 476);
  const tops = topMoments(session, 5);
  const thumbs = await Promise.all(tops.map((m) => dataImage(m.thumb)));
  if (!tops.length) {
    ctx.fillStyle = '#9d93c7';
    ctx.font = `600 28px ${F}`;
    ctx.fillText('Aucun moment fort détecté pendant ce live.', 96, 540);
  }
  tops.forEach((m, i) => {
    const y = 506 + i * 90;
    const tw = 136; const th = 76;
    ctx.save();
    rr(ctx, 96, y, tw, th, 12);
    ctx.clip();
    if (thumbs[i]) ctx.drawImage(thumbs[i], 96, y, tw, th);
    else { const g = ctx.createLinearGradient(96, y, 96 + tw, y + th); g.addColorStop(0, '#4c1d95'); g.addColorStop(1, '#1e1b4b'); ctx.fillStyle = g; ctx.fillRect(96, y, tw, th); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(200,160,255,.6)';
    ctx.lineWidth = 2;
    rr(ctx, 96, y, tw, th, 12);
    ctx.stroke();
    ctx.fillStyle = i === 0 ? '#ffc53d' : '#c4b5fd';
    ctx.font = `800 34px ${F}`;
    ctx.fillText(`#${i + 1}`, 256, y + 34);
    ctx.fillStyle = '#fff';
    ctx.font = `800 34px ${F}`;
    ctx.fillText(fmtDur(m.offset), 322, y + 34);
    ctx.fillStyle = '#d6cdf5';
    ctx.font = `600 25px ${F}`;
    ctx.fillText(fit(ctx, reasonOf(m), W - 120 - 300), 256, y + 68);
  });

  // Graphique d'ambiance
  card3d(ctx, 60, 1000, (W - 140) * 0.58, 230, 26, false);
  ctx.fillStyle = '#fff';
  ctx.font = `700 26px ${F}`;
  ctx.fillText('Ambiance du chat', 88, 1044);
  drawMoodOn(ctx, 80, 1060, (W - 140) * 0.58 - 40, 160, session.mood || [], { markers: (session.moments || []).map((m) => m.t), lineWidth: 4 });

  // Top donateurs
  const dx = 60 + (W - 140) * 0.58 + 20;
  const dw = W - 60 - dx;
  card3d(ctx, dx, 1000, dw, 230, 26, false);
  ctx.fillStyle = '#fff';
  ctx.font = `700 26px ${F}`;
  ctx.fillText('Top donateurs', dx + 26, 1044);
  const donors = topDonors(session, 3);
  const medal = ['#ffc53d', '#c9d1e6', '#f08a4b'];
  if (!donors.length) {
    ctx.fillStyle = '#9d93c7';
    ctx.font = `600 22px ${F}`;
    ctx.fillText('Aucun cadeau', dx + 26, 1094);
  }
  donors.forEach((d, i) => {
    const y = 1094 + i * 44;
    ctx.fillStyle = medal[i];
    ctx.font = `800 26px ${F}`;
    ctx.fillText(String(i + 1), dx + 26, y);
    ctx.fillStyle = '#fff';
    ctx.font = `600 24px ${F}`;
    ctx.fillText(fit(ctx, pseudos ? d.name : `Donateur ${i + 1}`, dw - 200), dx + 60, y);
    ctx.textAlign = 'right';
    ctx.font = `700 24px ${F}`;
    ctx.fillText(fmtNum(d.total), dx + dw - 26, y);
    ctx.textAlign = 'left';
  });

  // Pied
  ctx.fillStyle = '#9d93c7';
  ctx.font = `600 24px ${F}`;
  ctx.fillText('Fait avec HLAR Live Recap · 100 % local', 60, 1300);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c4a8ff';
  ctx.font = `800 26px ${F}`;
  ctx.fillText('#HLAR', W - 60, 1300);
  ctx.textAlign = 'left';

  return canvas;
}
