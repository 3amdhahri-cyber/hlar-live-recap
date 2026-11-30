import { icon, icons, platformIcon } from '../ui/icons.js';
import { $, esc, enableTilt, drawMood, fmtNum, fmtDur, topDonors, getSession, openPage } from '../ui/common.js';

const SUPPORTED = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com|tiktok\.com)\//;

$('#logo').innerHTML = icons.logo();
$('#btn-settings').innerHTML = icons.gear();
$('#ico-flame').innerHTML = icon('flame', 44);
$('#ico-gift').innerHTML = icon('gift', 44);
$('#ico-trophy').innerHTML = icon('trophy', 26);
$('#ico-scissors').innerHTML = icon('scissors', 20);
enableTilt(document, 6);

let tab = null;
let liveState = null;
let shownSession = null;

async function activeTab() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  return t;
}

function ask(type) {
  return new Promise((resolve) => {
    if (!tab) return resolve(null);
    chrome.tabs.sendMessage(tab.id, { type }, { frameId: 0 }, (res) => {
      void chrome.runtime.lastError;
      resolve(res || null);
    });
  });
}

function renderStatus() {
  const el = $('#status');
  if (liveState && liveState.ok) {
    const rec = liveState.recorder || {};
    const recOn = rec.status === 'recording';
    const recTxt = recOn ? 'Enregistrement local' : rec.status === 'error' ? 'Clip indisponible' : rec.status === 'off' ? 'Clips auto désactivés' : 'Clip prêt au 1er moment';
    el.innerHTML = `${platformIcon(liveState.platform, 22)}<span class="chan">${esc(liveState.channel || 'Live')}</span>
      <span class="live-pill ${liveState.session ? '' : 'off'}">${liveState.session ? 'LIVE' : 'EN ATTENTE'}</span>
      <span class="rec ${recOn ? 'on' : ''}" title="${esc(rec.error || '')}"><i></i>${recTxt}</span>`;
  } else if (shownSession) {
    el.innerHTML = `${platformIcon(shownSession.platform, 22)}<span class="muted">Dernier live :</span><span class="chan">${esc(shownSession.channel)}</span><span class="live-pill off">TERMINÉ</span>`;
  } else {
    el.innerHTML = `<div class="empty-state">Ouvre un live <b>Twitch</b>, <b>YouTube</b> ou <b>TikTok</b> : HLAR détecte les moments forts tout seul.
      <div class="plats">${icon('twitch', 26)}${icon('youtube', 26)}${icon('tiktok', 26)}</div></div>`;
  }
}

function renderChat() {
  const el = $('#chat-line');
  const c = liveState && liveState.ok && liveState.chat;
  if (!c) { el.hidden = true; return; }
  el.hidden = false;
  let cls = 'warn';
  let txt = 'Recherche du chat…';
  if (c.messages > 0) {
    cls = 'ok';
    txt = `Chat lu · ${fmtNum(c.messages)} messages${c.gifts ? ' · ' + fmtNum(c.gifts) + ' cadeaux' : ''}`;
    if (c.lastMessageAgo != null && c.lastMessageAgo > 60000) { cls = 'warn'; txt += ' · plus rien depuis 1 min'; }
  } else if (c.mode !== 'searching') {
    cls = 'ok';
    txt = 'Chat trouvé · en attente de messages…';
  }
  el.className = 'chat-line muted ' + cls;
  el.innerHTML = `<i></i>${esc(txt)}`;
}

function render(session) {
  const moments = (session && session.moments) || [];
  const last = moments[moments.length - 1];
  $('#moment-time').textContent = last ? fmtDur(last.offset) : '--:--:--';
  $('#moment-reason').textContent = last ? last.reason : (liveState && liveState.ok ? 'En attente du premier pic…' : 'Aucun moment pour l\'instant');
  $('#moment-count').textContent = moments.length;

  const g = session && session.biggestGift;
  const plat = session ? globalThis.HLAR_PLATFORM_LABEL[session.platform] : '';
  if (g) {
    $('#gift-line').innerHTML = `${esc(plat)} · <b>${fmtNum(g.amount)}${g.unit ? ' ' + esc(g.unit) : ''}</b>`;
    $('#gift-by').innerHTML = `${icon('crown', 14)} par ${esc(g.user)}`;
  } else {
    $('#gift-line').textContent = 'Aucun pour l\'instant';
    $('#gift-by').textContent = '';
  }

  const donors = topDonors(session, 3);
  $('#donor-list').innerHTML = donors.length
    ? donors.map((d, i) => `<li><span class="rk">${i + 1}</span><span class="nm">${esc(d.name)}</span><span class="am">${fmtNum(d.total)}</span></li>`).join('')
    : '<li class="none">Les donateurs apparaîtront ici.</li>';

  const mood = (session && session.mood) || [];
  drawMood($('#mood'), mood.slice(-120), { markers: moments.map((m) => m.t) });
  $('#mood-peak').textContent = session && session.peak ? `pic : ${Math.round(session.peak.rate || 0)} msg / 10 s` : '';

  const canClip = liveState && liveState.ok && liveState.hasVideo;
  $('#btn-clip').disabled = !canClip;
  $('#btn-clip').title = canClip ? 'Marque ce moment et enregistre ~30 s autour (raccourci Alt+Shift+H)' : 'Ouvre un live pour créer un clip';
}

async function refresh() {
  tab = await activeTab();
  liveState = tab && SUPPORTED.test(tab.url || '') ? await ask('hlar:get-state') : null;
  let session = liveState && liveState.session;
  if (!session) {
    const { sessionIndex = [] } = await chrome.storage.local.get('sessionIndex');
    shownSession = sessionIndex[0] ? await getSession(sessionIndex[0].id) : null;
    if (!(liveState && liveState.ok)) session = shownSession;
  } else {
    shownSession = session;
  }
  renderStatus();
  renderChat();
  render(session);
}

$('#btn-clip').addEventListener('click', async () => {
  const b = $('#btn-clip');
  b.classList.add('pressed');
  const st = await ask('hlar:mark');
  b.classList.remove('pressed');
  if (st) { liveState = st; render(st.session); }
  $('#ico-scissors').nextSibling.textContent = 'Clip en cours…';
  setTimeout(() => { $('#ico-scissors').nextSibling.textContent = 'Créer un clip'; }, 4000);
});

$('#btn-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('#btn-recap').addEventListener('click', () => {
  const id = (liveState && liveState.session && liveState.session.id) || (shownSession && shownSession.id) || '';
  openPage('src/pages/recap.html' + (id ? '?session=' + encodeURIComponent(id) : ''));
});
$('#btn-clips').addEventListener('click', () => openPage('src/pages/recap.html#clips'));
$('#btn-editor').addEventListener('click', () => openPage('src/pages/editor.html'));

$('#btn-diag').addEventListener('click', async (e) => {
  e.preventDefault();
  const a = $('#btn-diag');
  const d = liveState && liveState.ok ? await ask('hlar:diagnostic') : null;
  if (!d) { a.textContent = 'Ouvre un live d\'abord'; setTimeout(() => { a.textContent = 'Diagnostic'; }, 2500); return; }
  try {
    await navigator.clipboard.writeText('HLAR diagnostic\n```json\n' + JSON.stringify(d, null, 1) + '\n```');
    a.textContent = 'Copié ✓ colle-le sur GitHub';
  } catch (err) {
    a.textContent = 'Copie impossible';
  }
  setTimeout(() => { a.textContent = 'Diagnostic'; }, 3000);
});

refresh();
setInterval(refresh, 1500);
