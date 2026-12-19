import { icon, icons, platformIcon } from '../ui/icons.js';
import { $, $$, esc, toast, fmtDate, fmtDur, safeThumb, getSettings } from '../ui/common.js';
import { getClip, listClips } from '../lib/db.js';
import { SegmentPlayer } from '../lib/clip-player.js';
import { download, nativeShare, buildCaption, shareTo, UPLOAD_PAGES } from '../lib/share.js';

$('#logo').innerHTML = icons.logo();

/* =====================================================================
 * État de l'édition
 * ===================================================================== */
const state = {
  clip: null,
  format: '9:16',
  trimStart: 0,
  trimEnd: 0,
  items: [],            // textes et stickers : { type, x, y (0..1), size, ... }
  zoom: 1,
  slowmo: false,
  mute: false,
  filter: 'none',
  theme: 'neon',
  bannerSub: 'Live Recap'
};

const FILTERS = [
  { id: 'none', label: 'Aucun', css: 'none' },
  { id: 'vivid', label: 'Vif', css: 'saturate(1.6) contrast(1.08)' },
  { id: 'punchy', label: 'Punchy', css: 'contrast(1.3) brightness(1.06) saturate(1.4)' },
  { id: 'bw', label: 'N&B', css: 'grayscale(1) contrast(1.25)' },
  { id: 'retro', label: 'Rétro', css: 'sepia(.55) saturate(1.3) contrast(1.05)' },
  { id: 'neon', label: 'Néon', css: 'hue-rotate(250deg) saturate(1.6) contrast(1.1)' },
  { id: 'cold', label: 'Froid', css: 'hue-rotate(180deg) saturate(.9) brightness(1.05)' }
];

const THEMES = [
  { id: 'neon', label: 'Néon violet', a: '#a855f7', b: '#d946ef', bg: ['#1a0f4a', '#05031a'] },
  { id: 'ice', label: 'Glace', a: '#38bdf8', b: '#818cf8', bg: ['#0b1e4a', '#030814'] },
  { id: 'fire', label: 'Feu', a: '#ff7a18', b: '#ff2e63', bg: ['#3a0f1e', '#12030a'] },
  { id: 'gold', label: 'Or', a: '#ffc53d', b: '#f59f00', bg: ['#2e2108', '#0c0802'] },
  { id: 'minimal', label: 'Sobre', a: '#ffffff', b: '#9d93c7', bg: ['#111018', '#050508'] }
];

const EMOJIS = ['🔥', '😂', '🤣', '😱', '💀', '😎', '🤯', '🥶', '👑', '💜', '💯', '🏆', '🎁', '💸', '⚡', '🚀', '👀', '🙌', '🤡', '🐐', '❤️', '✨', 'GG', 'OMG', 'CLIP'];

let player = null;
let logoImg = null;
let thumbs = [];
const canvas = $('#canvas');
const ctx = canvas.getContext('2d');

/* =====================================================================
 * Dessin d'une image (aperçu ET export utilisent la même fonction)
 * ===================================================================== */
function dims(format, q) {
  const s = q === 1080 ? 1080 : 720;
  return format === '9:16' ? [s, Math.round(s * 16 / 9)] : [Math.round(s * 16 / 9), s];
}

function bannerHeight(W, H) {
  return Math.round(Math.min(W, H) * (H > W ? 0.16 : 0.12));
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function theme() { return THEMES.find((t) => t.id === state.theme) || THEMES[0]; }

// Garde la dernière image : évite un flash noir entre deux segments.
const frameCache = document.createElement('canvas');
let frameCacheReady = false;
function currentSource() {
  const v = player && player.el;
  if (v && v.readyState >= 2 && v.videoWidth) {
    if (frameCache.width !== v.videoWidth) { frameCache.width = v.videoWidth; frameCache.height = v.videoHeight; }
    frameCache.getContext('2d').drawImage(v, 0, 0);
    frameCacheReady = true;
    return v;
  }
  return frameCacheReady ? frameCache : null;
}

function drawFrame(c, W, H) {
  const th = theme();
  const v = currentSource();
  const unit = Math.min(W, H) / 720;
  const bh = bannerHeight(W, H);

  // Fond du thème
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, th.bg[0]);
  bg.addColorStop(1, th.bg[1]);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  const area = { x: 0, y: bh, w: W, h: H - bh };
  const filter = (FILTERS.find((f) => f.id === state.filter) || FILTERS[0]).css;

  if (v) {
    const vw = v.videoWidth || v.width;
    const vh = v.videoHeight || v.height;
    // Arrière-plan flouté (remplit les bandes vides)
    c.save();
    c.filter = `blur(${Math.round(28 * unit)}px) brightness(.55) saturate(1.3)`;
    const cover = Math.max(area.w / vw, area.h / vh) * 1.1;
    c.drawImage(v, area.x + (area.w - vw * cover) / 2, area.y + (area.h - vh * cover) / 2, vw * cover, vh * cover);
    c.restore();
    // Vidéo principale (ajustée + zoom)
    c.save();
    c.beginPath();
    c.rect(area.x, area.y, area.w, area.h);
    c.clip();
    c.filter = filter;
    const fitS = Math.min(area.w / vw, area.h / vh) * state.zoom;
    const dw = vw * fitS;
    const dh = vh * fitS;
    c.drawImage(v, area.x + (area.w - dw) / 2, area.y + (area.h - dh) / 2, dw, dh);
    c.restore();
  } else {
    c.fillStyle = 'rgba(255,255,255,.4)';
    c.font = `600 ${Math.round(28 * unit)}px "HLAR Inter", system-ui`;
    c.textAlign = 'center';
    c.fillText('Chargement de la vidéo…', W / 2, H / 2);
    c.textAlign = 'left';
  }

  // Cadre du thème (néon 3D)
  if (state.theme !== 'minimal') {
    const m = Math.round(14 * unit);
    c.save();
    c.shadowColor = th.a;
    c.shadowBlur = 24 * unit;
    c.lineWidth = 5 * unit;
    const lg = c.createLinearGradient(0, area.y, W, H);
    lg.addColorStop(0, th.a);
    lg.addColorStop(1, th.b);
    c.strokeStyle = lg;
    rr(c, m, area.y + m, W - m * 2, area.h - m * 2, 22 * unit);
    c.stroke();
    c.restore();
  }

  // Textes et stickers
  for (const it of state.items) drawItem(c, it, W, H, unit);

  drawBanner(c, W, H, bh, unit);
}

function drawBanner(c, W, H, bh, unit) {
  // Bandeau "HLAR" en haut, façon bannière publicitaire 3D
  c.save();
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#4c1d95');
  g.addColorStop(.45, '#7c3aed');
  g.addColorStop(1, '#c026d3');
  c.fillStyle = g;
  c.fillRect(0, 0, W, bh);
  // reflet brillant
  const gl = c.createLinearGradient(0, 0, 0, bh);
  gl.addColorStop(0, 'rgba(255,255,255,.28)');
  gl.addColorStop(.5, 'rgba(255,255,255,.04)');
  gl.addColorStop(1, 'rgba(0,0,0,.25)');
  c.fillStyle = gl;
  c.fillRect(0, 0, W, bh);
  // bordure néon basse
  c.shadowColor = '#e879f9';
  c.shadowBlur = 18 * unit;
  c.fillStyle = '#f0abfc';
  c.fillRect(0, bh - 3 * unit, W, 3 * unit);
  c.restore();
  // ombre portée sous le bandeau (profondeur)
  const sh = c.createLinearGradient(0, bh, 0, bh + 26 * unit);
  sh.addColorStop(0, 'rgba(0,0,0,.45)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = sh;
  c.fillRect(0, bh, W, 26 * unit);

  const pad = 20 * unit;
  const ls = bh - pad * 1.1;
  if (logoImg) c.drawImage(logoImg, pad, (bh - ls) / 2 - 2 * unit, ls, ls);
  const tx = pad + ls + 14 * unit;
  const fs = Math.round(bh * 0.5);
  c.save();
  c.font = `italic 900 ${fs}px "HLAR Display", "HLAR Inter", system-ui`;
  c.textBaseline = 'middle';
  for (let d = 4; d > 0; d--) { c.fillStyle = `rgba(30,8,80,${0.25 + d * 0.12})`; c.fillText('HLAR', tx + d * unit, bh / 2 + d * 1.4 * unit); }
  c.shadowColor = 'rgba(255,255,255,.6)';
  c.shadowBlur = 10 * unit;
  c.fillStyle = '#fff';
  c.fillText('HLAR', tx, bh / 2);
  const w = c.measureText('HLAR').width;
  c.shadowBlur = 0;
  c.font = `italic 800 ${Math.round(fs * 0.5)}px "HLAR Display", "HLAR Inter", system-ui`;
  c.fillStyle = '#f5e8ff';
  c.fillText(state.bannerSub || '', tx + w + 12 * unit, bh / 2 + fs * 0.08);
  c.textAlign = 'right';
  c.font = `800 ${Math.round(fs * 0.38)}px "HLAR Inter", system-ui`;
  c.fillStyle = 'rgba(255,255,255,.85)';
  if (W > 900 * unit || W > H) c.fillText('#HLAR', W - pad, bh / 2);
  c.restore();
}

function itemFont(it, unit) {
  return it.type === 'text'
    ? `italic 900 ${Math.round(it.size * unit)}px "HLAR Display", "HLAR Inter", system-ui`
    : `${Math.round(it.size * unit)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji", "HLAR Display", sans-serif`;
}

function itemBox(c, it, W, H, unit) {
  c.save();
  c.font = itemFont(it, unit);
  const w = c.measureText(it.text).width;
  c.restore();
  const h = it.size * unit;
  return { x: it.x * W - w / 2, y: it.y * H - h / 2, w, h };
}

function drawItem(c, it, W, H, unit) {
  const x = it.x * W;
  const y = it.y * H;
  c.save();
  c.font = itemFont(it, unit);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (it.type === 'sticker') {
    c.shadowColor = 'rgba(0,0,0,.55)';
    c.shadowBlur = 14 * unit;
    c.shadowOffsetY = 6 * unit;
    if (/^[A-Z]+$/.test(it.text)) {
      // sticker texte (GG, OMG, CLIP) façon bulle 3D
      c.font = `italic 900 ${Math.round(it.size * 0.6 * unit)}px "HLAR Display", system-ui`;
      const w = c.measureText(it.text).width + 40 * unit;
      const h = it.size * 0.85 * unit;
      rr(c, x - w / 2, y - h / 2, w, h, h / 2.4);
      c.fillStyle = '#fff';
      c.fill();
      c.shadowColor = 'transparent';
      c.fillStyle = '#1a0b3d';
      c.fillText(it.text, x, y + 2 * unit);
    } else {
      c.fillText(it.text, x, y);
    }
    c.restore();
    return;
  }
  const s = it.style;
  if (s === 'box') {
    const w = c.measureText(it.text).width + 36 * unit;
    const h = it.size * 1.25 * unit;
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 16 * unit;
    c.shadowOffsetY = 8 * unit;
    rr(c, x - w / 2, y - h / 2, w, h, 16 * unit);
    const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, '#8b5cf6');
    g.addColorStop(1, '#5b21b6');
    c.fillStyle = g;
    c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = it.color;
    c.fillText(it.text, x, y + 2 * unit);
  } else if (s === 'outline') {
    c.lineJoin = 'round';
    c.lineWidth = Math.max(4, it.size * 0.14) * unit;
    c.strokeStyle = '#000';
    c.strokeText(it.text, x, y);
    c.fillStyle = it.color;
    c.fillText(it.text, x, y);
  } else if (s === '3d') {
    for (let d = 7; d > 0; d--) {
      c.fillStyle = `rgba(60,20,140,${0.4 + d * 0.06})`;
      c.fillText(it.text, x + d * unit * 0.8, y + d * unit);
    }
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 18 * unit;
    c.fillStyle = it.color;
    c.fillText(it.text, x, y);
  } else {
    c.shadowColor = '#a855f7';
    c.shadowBlur = 26 * unit;
    c.lineWidth = 3 * unit;
    c.strokeStyle = '#e9d5ff';
    c.strokeText(it.text, x, y);
    c.fillStyle = it.color;
    c.fillText(it.text, x, y);
    c.shadowBlur = 50 * unit;
    c.fillText(it.text, x, y);
  }
  c.restore();
}

/* =====================================================================
 * Aperçu
 * ===================================================================== */
let exporting = false;
function resizePreview() {
  const [W, H] = dims(state.format, 720);
  canvas.width = W;
  canvas.height = H;
  $('#stage').dataset.format = state.format;
}

function loop() {
  if (!exporting && player) {
    drawFrame(ctx, canvas.width, canvas.height);
    const t = player.currentTime;
    if (player.playing && t >= state.trimEnd - 0.03) {
      player.pause();
      player.seek(state.trimStart);
    }
    updateTime();
  }
  requestAnimationFrame(loop);
}

function mmss(s) {
  s = Math.max(0, s);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function updateTime() {
  const t = player.currentTime;
  $('#time').textContent = `${mmss(t - state.trimStart)} / ${mmss(state.trimEnd - state.trimStart)}`;
  $('#playhead').style.left = `${(t / player.duration) * 100}%`;
  $('#play').textContent = player.playing ? '❚❚' : '▶';
}

function updateTrimUI() {
  const d = player.duration || 1;
  $('#trim-sel').style.left = `${(state.trimStart / d) * 100}%`;
  $('#trim-sel').style.width = `${((state.trimEnd - state.trimStart) / d) * 100}%`;
  $('#trim-in').textContent = `Début ${mmss(state.trimStart)}`;
  $('#trim-out').textContent = `Fin ${mmss(state.trimEnd)}`;
  $('#trim-len').textContent = `Durée ${mmss((state.trimEnd - state.trimStart) / (state.slowmo ? 0.5 : 1))}`;
}

async function buildStrip() {
  const strip = $('#strip');
  const W = strip.clientWidth || 600;
  const H = strip.clientHeight || 56;
  strip.width = W * 2;
  strip.height = H * 2;
  const sctx = strip.getContext('2d');
  sctx.scale(2, 2);
  const n = Math.max(4, Math.round(W / (H * 16 / 9)));
  const tw = W / n;
  const v = player.el;
  for (let i = 0; i < n; i++) {
    await player.seek((i + 0.5) * player.duration / n);
    if (v.videoWidth) {
      const s = Math.max(tw / v.videoWidth, H / v.videoHeight);
      sctx.save();
      sctx.beginPath();
      sctx.rect(i * tw, 0, tw - 1, H);
      sctx.clip();
      sctx.drawImage(v, i * tw + (tw - v.videoWidth * s) / 2, (H - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
      sctx.restore();
    }
  }
  await player.seek(state.trimStart);
}

/* =====================================================================
 * Interaction : glisser les textes / stickers
 * ===================================================================== */
let drag = null;
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * canvas.width, y: (e.clientY - r.top) / r.height * canvas.height };
}
function hit(p) {
  const unit = Math.min(canvas.width, canvas.height) / 720;
  for (let i = state.items.length - 1; i >= 0; i--) {
    const b = itemBox(ctx, state.items[i], canvas.width, canvas.height, unit);
    const pad = 16 * unit;
    if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return i;
  }
  return -1;
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(e);
  const i = hit(p);
  if (i < 0) return;
  const it = state.items[i];
  state.items.splice(i, 1);
  state.items.push(it);
  drag = { it, dx: p.x / canvas.width - it.x, dy: p.y / canvas.height - it.y };
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  if (!drag) { canvas.style.cursor = hit(p) >= 0 ? 'grab' : 'default'; return; }
  drag.it.x = Math.min(1, Math.max(0, p.x / canvas.width - drag.dx));
  drag.it.y = Math.min(1, Math.max(0, p.y / canvas.height - drag.dy));
});
canvas.addEventListener('pointerup', () => { drag = null; canvas.style.cursor = 'default'; });
canvas.addEventListener('dblclick', (e) => {
  const i = hit(canvasPoint(e));
  if (i >= 0) { state.items.splice(i, 1); toast('Élément supprimé'); }
});

/* =====================================================================
 * Panneau d'outils
 * ===================================================================== */
$$('.ttab').forEach((b) => b.addEventListener('click', () => {
  $$('.ttab').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tool-pane').forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
}));

$('#add-text').addEventListener('click', () => {
  const text = $('#txt').value.trim();
  if (!text) { $('#txt').focus(); return; }
  state.items.push({ type: 'text', text, x: 0.5, y: 0.78, size: Number($('#txt-size').value), color: $('#txt-color').value, style: $('#txt-style').value });
  $('#txt').value = '';
});

$('#emoji-grid').innerHTML = EMOJIS.map((e) => `<button class="emoji" data-e="${esc(e)}">${esc(e)}</button>`).join('');
$('#emoji-grid').addEventListener('click', (e) => {
  const b = e.target.closest('.emoji');
  if (!b) return;
  state.items.push({ type: 'sticker', text: b.dataset.e, x: 0.3 + Math.random() * 0.4, y: 0.35 + Math.random() * 0.3, size: Number($('#st-size').value) });
});

$('#zoom').addEventListener('input', () => { state.zoom = Number($('#zoom').value); $('#zoom-v').textContent = '×' + state.zoom.toFixed(1); });
$('#slowmo').addEventListener('change', () => { state.slowmo = $('#slowmo').checked; player.setRate(state.slowmo ? 0.5 : 1); updateTrimUI(); });
$('#mute').addEventListener('change', () => { state.mute = $('#mute').checked; player.el.muted = state.mute; });

$('#filter-grid').innerHTML = FILTERS.map((f) => `<button class="filter ${f.id === state.filter ? 'on' : ''}" data-f="${f.id}"><span class="sw" style="filter:${f.css}"></span>${f.label}</button>`).join('');
$('#filter-grid').addEventListener('click', (e) => {
  const b = e.target.closest('.filter');
  if (!b) return;
  state.filter = b.dataset.f;
  $$('.filter').forEach((x) => x.classList.toggle('on', x === b));
});

$('#theme-grid').innerHTML = THEMES.map((t) => `<button class="theme ${t.id === state.theme ? 'on' : ''}" data-t="${t.id}" style="--a:${t.a};--b:${t.b};--bg1:${t.bg[0]};--bg2:${t.bg[1]}"><span class="sw"></span>${t.label}</button>`).join('');
$('#theme-grid').addEventListener('click', (e) => {
  const b = e.target.closest('.theme');
  if (!b) return;
  state.theme = b.dataset.t;
  $$('.theme').forEach((x) => x.classList.toggle('on', x === b));
});
$('#banner-sub').addEventListener('input', () => { state.bannerSub = $('#banner-sub').value; });

$$('.format-toggle .seg').forEach((b) => b.addEventListener('click', () => {
  state.format = b.dataset.format;
  $$('.format-toggle .seg').forEach((x) => x.classList.toggle('on', x === b));
  resizePreview();
}));

$('#play').addEventListener('click', async () => {
  ensureAudio();
  if (player.playing) player.pause();
  else {
    if (player.currentTime >= state.trimEnd - 0.1 || player.currentTime < state.trimStart) await player.seek(state.trimStart);
    player.play();
  }
});

function onTrim(which) {
  const d = player.duration;
  let a = Number($('#trim-start').value) / 1000 * d;
  let b = Number($('#trim-end').value) / 1000 * d;
  if (b - a < 1) {
    if (which === 'start') a = Math.max(0, b - 1); else b = Math.min(d, a + 1);
    $('#trim-start').value = Math.round(a / d * 1000);
    $('#trim-end').value = Math.round(b / d * 1000);
  }
  state.trimStart = a;
  state.trimEnd = b;
  updateTrimUI();
  player.seek(which === 'start' ? a : Math.max(a, b - 1));
}
$('#trim-start').addEventListener('input', () => onTrim('start'));
$('#trim-end').addEventListener('input', () => onTrim('end'));

/* =====================================================================
 * Audio (pour l'export)
 * ===================================================================== */
let audioCtx = null;
let audioDest = null;
function ensureAudio() {
  if (audioCtx || !player) return;
  try {
    audioCtx = new AudioContext();
    const src = audioCtx.createMediaElementSource(player.el);
    audioDest = audioCtx.createMediaStreamDestination();
    src.connect(audioCtx.destination);
    src.connect(audioDest);
  } catch (e) {
    audioCtx = null;
  }
}

/* =====================================================================
 * Export MP4 / WebM (dans le navigateur, sans serveur)
 * ===================================================================== */
const MP4_TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4'];
const WEBM_TYPES = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
function pickExportMime(fmt) {
  const sup = (t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t);
  const list = fmt === 'mp4' ? MP4_TYPES.concat(WEBM_TYPES) : WEBM_TYPES;
  return list.find(sup) || '';
}
function updateFormatNote() {
  const want = $('#ex-format').value;
  const mime = pickExportMime(want);
  $('#ex-note').textContent = want === 'mp4' && !mime.startsWith('video/mp4')
    ? 'MP4 non disponible dans ce navigateur : export en WebM.'
    : (mime ? '' : 'Export vidéo non supporté par ce navigateur.');
}
$('#ex-format').addEventListener('change', updateFormatNote);

let lastExport = null;

$('#export').addEventListener('click', async () => {
  if (exporting || !player) return;
  const mime = pickExportMime($('#ex-format').value);
  if (!mime) return toast('Export vidéo non supporté par ce navigateur.');
  ensureAudio();
  if (audioCtx && audioCtx.state === 'suspended') await audioCtx.resume();
  const q = Number($('#ex-quality').value);
  const [W, H] = dims(state.format, q);
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const octx = out.getContext('2d');
  const stream = out.captureStream(30);
  if (!state.mute && audioDest) audioDest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: q === 1080 ? 9000000 : 5000000, audioBitsPerSecond: 160000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

  exporting = true;
  $('#export').disabled = true;
  $('#progress').hidden = false;
  $('#result').hidden = true;
  player.pause();
  player.setRate(state.slowmo ? 0.5 : 1);
  player.el.muted = false;
  await player.seek(state.trimStart);
  drawFrame(octx, W, H);

  const finished = new Promise((resolve) => { rec.onstop = resolve; });
  rec.start(250);
  await player.play();
  let ended = false;
  const onEnd = () => { ended = true; };
  player.addEventListener('ended', onEnd);

  await new Promise((resolve) => {
    const step = () => {
      drawFrame(octx, W, H);
      // copie dans l'aperçu
      ctx.drawImage(out, 0, 0, canvas.width, canvas.height);
      const t = player.currentTime;
      const p = Math.min(1, (t - state.trimStart) / Math.max(0.1, state.trimEnd - state.trimStart));
      $('#bar').style.width = `${Math.round(p * 100)}%`;
      $('#progress-t').textContent = `${Math.round(p * 100)} %`;
      updateTime();
      if (t >= state.trimEnd - 0.02 || ended) return resolve();
      setTimeout(step, 1000 / 30);
    };
    step();
  });
  player.removeEventListener('ended', onEnd);
  player.pause();
  rec.stop();
  await finished;
  player.el.muted = state.mute;
  exporting = false;
  $('#export').disabled = false;
  $('#progress').hidden = true;

  const type = mime.split(';')[0];
  const ext = type === 'video/mp4' ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type });
  const name = `hlar-${(state.clip && state.clip.channel) || 'clip'}-${Date.now().toString(36)}.${ext}`.replace(/[^\w.-]/g, '_');
  lastExport = { blob, name };
  $('#result-video').src = URL.createObjectURL(blob);
  $('#result').hidden = false;
  $('#caption').value = buildCaption({
    channel: state.clip && state.clip.channel,
    platform: state.clip && state.clip.platform,
    reason: state.clip && state.clip.reason ? state.clip.reason.replace(/^Pic du chat.*?·\s*/, '') : '',
    showPseudos: !!(await getSettings()).sharePseudos
  });
  toast(`Vidéo prête (${ext.toUpperCase()}, ${(blob.size / 1e6).toFixed(1)} Mo) ✓`);
});

$('#dl').addEventListener('click', () => { if (lastExport) download(lastExport.blob, lastExport.name); });
$('#share-native').addEventListener('click', async () => {
  if (!lastExport) return;
  const file = new File([lastExport.blob], lastExport.name, { type: lastExport.blob.type });
  if (!(await nativeShare(file, $('#caption').value))) {
    toast('Partage système indisponible : utilise les boutons ci-dessous.');
  }
});
$('#share-row').innerHTML = Object.keys(UPLOAD_PAGES).map((p) => `<button class="share-btn" data-p="${p}" title="Publier sur ${UPLOAD_PAGES[p].label}">${icon(p, 44)}</button>`).join('');
$('#share-row').addEventListener('click', async (e) => {
  const b = e.target.closest('.share-btn');
  if (!b || !lastExport) return;
  await shareTo(b.dataset.p, lastExport.blob, lastExport.name, $('#caption').value);
  toast(`Vidéo enregistrée et légende copiée : colle-la sur ${UPLOAD_PAGES[b.dataset.p].label} ✓`);
});

/* =====================================================================
 * Chargement
 * ===================================================================== */
function loadLogo() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { logoImg = img; resolve(); };
    img.onerror = () => resolve();
    const svg = icons.logo().replace('<svg ', '<svg width="256" height="256" ');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

async function openEditor(blobs, durations, clipMeta) {
  state.clip = clipMeta;
  $('#picker').hidden = true;
  $('#editor').hidden = false;
  resizePreview();
  player = new SegmentPlayer(blobs, durations);
  await player.load();
  state.trimStart = 0;
  state.trimEnd = player.duration;
  updateTrimUI();
  updateFormatNote();
  requestAnimationFrame(loop);
  await document.fonts.ready;
  buildStrip();
}

async function showPicker() {
  $('#picker').hidden = false;
  const clips = await listClips();
  $('#pick-grid').innerHTML = clips.length ? clips.map((c) => `
    <a class="card tilt clip-card" href="editor.html?clip=${encodeURIComponent(c.id)}">
      <div class="clip-thumb">${safeThumb(c.thumb) ? `<img src="${safeThumb(c.thumb)}" alt="">` : ''}<span class="play">${icons.play()}</span></div>
      <div class="clip-info">${platformIcon(c.platform, 20)}<b class="ellipsis">${esc(c.channel)}</b><small class="muted">${fmtDate(c.createdAt)}</small></div>
      <p class="muted small ellipsis">${esc(c.reason || '')}</p>
    </a>`).join('') : `<div class="card empty">${icon('camera', 60)}<h2>Pas encore de clip</h2><p class="muted">Ouvre un live : les clips arrivent ici automatiquement. Tu peux aussi importer une vidéo.</p></div>`;
}

$('#file-input').addEventListener('change', () => {
  const f = $('#file-input').files[0];
  if (f) openEditor([f], [], { channel: f.name.replace(/\.[^.]+$/, ''), platform: '', reason: '' });
});

(async () => {
  await loadLogo();
  const id = new URLSearchParams(location.search).get('clip');
  if (!id) return showPicker();
  const clip = await getClip(id);
  if (!clip) { toast('Clip introuvable.'); return showPicker(); }
  openEditor(clip.segments, clip.durations, clip);
})();
