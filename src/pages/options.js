import { icon, icons } from '../ui/icons.js';
import { $, esc, toast, getSettings, enableTilt } from '../ui/common.js';
import { clearAll } from '../lib/db.js';

$('#logo').innerHTML = icons.logo();
$('#i-search').innerHTML = icon('search', 40);
$('#i-flame').innerHTML = icon('flame', 40);
$('#i-gift').innerHTML = icon('gift', 40);
$('#i-cam').innerHTML = icon('camera', 40);
$('#i-shield').innerHTML = icon('shield', 40);
enableTilt(document, 3);

let s = await getSettings();

function fill() {
  $('#spike').value = s.spikeFactor;
  $('#spike-v').textContent = '×' + Number(s.spikeFactor).toFixed(1);
  $('#window').value = s.windowSec;
  $('#minmsg').value = s.minMessages;
  $('#cooldown').value = s.cooldownSec;
  $('#preroll').value = s.preRollSec;
  $('#reactions').value = s.reactionWords.join(', ');
  $('#th-tiktok').value = s.giftThreshold.tiktok;
  $('#th-twitch').value = s.giftThreshold.twitch;
  $('#th-youtube').value = s.giftThreshold.youtube;
  $('#autoclip').checked = !!s.autoClip;
  $('#before').value = s.clipBeforeSec;
  $('#after').value = s.clipAfterSec;
  $('#notify').checked = !!s.notifyWhenAway;
  $('#overlay').checked = !!s.showOverlay;
  $('#sharepseudos').checked = !!s.sharePseudos;
  renderKeywords();
}

function renderKeywords() {
  $('#keywords').innerHTML = s.keywords.length
    ? s.keywords.map((k, i) => `<span class="chip">#${esc(k)}<button type="button" data-i="${i}" aria-label="Retirer ${esc(k)}">✕</button></span>`).join('')
    : '<span class="muted">Aucun mot-clé. Ajoute « giveaway » par exemple.</span>';
}

let saveT = null;
async function save() {
  await chrome.storage.local.set({ settings: s });
  $('#saved').textContent = 'Réglages enregistrés ✓';
  clearTimeout(saveT);
  saveT = setTimeout(() => { $('#saved').textContent = ''; }, 1800);
}

const num = (id, min, max) => {
  const v = Number($(id).value);
  return Math.min(max, Math.max(min, isFinite(v) ? v : min));
};

function read() {
  s.spikeFactor = Number($('#spike').value);
  s.windowSec = num('#window', 5, 60);
  s.minMessages = num('#minmsg', 2, 200);
  s.cooldownSec = num('#cooldown', 5, 600);
  s.preRollSec = num('#preroll', 0, 60);
  s.reactionWords = $('#reactions').value.split(',').map((w) => w.trim()).filter(Boolean);
  s.giftThreshold = {
    tiktok: num('#th-tiktok', 1, 1e7),
    twitch: num('#th-twitch', 1, 1e7),
    youtube: num('#th-youtube', 1, 1e7)
  };
  s.autoClip = $('#autoclip').checked;
  s.clipBeforeSec = num('#before', 5, 60);
  s.clipAfterSec = num('#after', 5, 60);
  s.notifyWhenAway = $('#notify').checked;
  s.showOverlay = $('#overlay').checked;
  s.sharePseudos = $('#sharepseudos').checked;
  $('#spike-v').textContent = '×' + s.spikeFactor.toFixed(1);
}

document.querySelector('main').addEventListener('change', (e) => {
  if (e.target.closest('#kw-form')) return;
  read();
  save();
});
$('#spike').addEventListener('input', () => { $('#spike-v').textContent = '×' + Number($('#spike').value).toFixed(1); });

$('#kw-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#kw-input').value.trim().replace(/^#/, '');
  if (!v) return;
  if (!s.keywords.some((k) => k.toLowerCase() === v.toLowerCase())) s.keywords.push(v);
  $('#kw-input').value = '';
  renderKeywords();
  save();
});

$('#keywords').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  s.keywords.splice(Number(b.dataset.i), 1);
  renderKeywords();
  save();
});

$('#export-json').addEventListener('click', async () => {
  const all = await chrome.storage.local.get(null);
  const sessions = Object.keys(all).filter((k) => k.startsWith('session:')).map((k) => {
    const x = Object.assign({}, all[k]);
    x.moments = (x.moments || []).map((m) => Object.assign({}, m, { thumb: undefined }));
    return x;
  });
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), sessions }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'hlar-live-recap-resumes.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

$('#wipe').addEventListener('click', async () => {
  const b = $('#wipe');
  if (!b.dataset.confirm) {
    b.dataset.confirm = '1';
    b.textContent = 'Confirmer : effacer tous les résumés et clips';
    setTimeout(() => { delete b.dataset.confirm; b.textContent = 'Tout effacer'; }, 5000);
    return;
  }
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith('session:') || k === 'sessionIndex'));
  await clearAll();
  delete b.dataset.confirm;
  b.textContent = 'Tout effacer';
  toast('Toutes les données HLAR ont été effacées.');
});

fill();
