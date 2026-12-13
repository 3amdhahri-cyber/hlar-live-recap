import { icon, icons, platformIcon } from '../ui/icons.js';
import { $, $$, esc, enableTilt, drawMood, fmtNum, fmtDur, fmtDate, topDonors, getSession, toast, safeThumb, safeFileName } from '../ui/common.js';
import { listClips, getClip, deleteClip } from '../lib/db.js';
import { SegmentPlayer } from '../lib/clip-player.js';
import { renderSummaryCard, topMoments } from '../lib/summary-card.js';
import { download, nativeShare, buildCaption, copyText, shareTo, UPLOAD_PAGES } from '../lib/share.js';

$('#logo').innerHTML = icons.logo();
$('#empty-ico').innerHTML = icon('doc', 64);
enableTilt(document, 4);

let current = null;
let clipsById = new Map();

/* ---------------- Navigation ---------------- */
function route() {
  const clips = location.hash === '#clips';
  $('#view-recap').hidden = clips;
  $('#view-clips').hidden = !clips;
  $('#tab-recap').classList.toggle('on', !clips);
  $('#tab-clips').classList.toggle('on', clips);
  if (clips) renderClips();
}
window.addEventListener('hashchange', route);

/* ---------------- Liste des lives ---------------- */
async function loadIndex() {
  const { sessionIndex = [] } = await chrome.storage.local.get('sessionIndex');
  return sessionIndex;
}

async function renderList(selectId) {
  const index = await loadIndex();
  const list = $('#session-list');
  if (!index.length) {
    list.innerHTML = '<p class="muted small">Tes lives apparaîtront ici.</p>';
    return null;
  }
  list.innerHTML = index.map((s) => `
    <button class="card session-item tilt ${s.id === selectId ? 'on' : ''}" data-id="${esc(s.id)}">
      ${platformIcon(s.platform, 28)}
      <span class="si-main"><b>${esc(s.channel)}</b><small class="muted">${fmtDate(s.startedAt)}</small></span>
      <span class="si-count" title="Moments forts">${s.moments || 0}</span>
    </button>`).join('');
  return index;
}

$('#session-list').addEventListener('click', (e) => {
  const b = e.target.closest('.session-item');
  if (!b) return;
  const url = new URL(location.href);
  url.searchParams.set('session', b.dataset.id);
  url.hash = '';
  history.replaceState(null, '', url);
  select(b.dataset.id);
});

async function select(id) {
  await renderList(id);
  const session = await getSession(id);
  if (!session) return;
  current = session;
  const clips = await listClips();
  clipsById = new Map(clips.map((c) => [c.id, c]));
  renderDetail(session);
}

/* ---------------- Détail d'un live ---------------- */
function renderDetail(s) {
  const dur = (s.endedAt || s.lastActivity || Date.now()) - s.startedAt;
  const plat = globalThis.HLAR_PLATFORM_LABEL[s.platform] || '';
  const tops = topMoments(s, 5);
  const donors = topDonors(s, 10);
  const g = s.biggestGift;

  $('#detail').innerHTML = `
    <div class="card hero-live glow-strong">
      ${platformIcon(s.platform, 52)}
      <div class="grow">
        <div class="muted small">${esc(plat)} · ${fmtDate(s.startedAt)} · ${fmtDur(dur)}</div>
        <h1 class="display h1 tight">${esc(s.channel)}</h1>
        <div class="muted ellipsis">${esc(s.title || '')}</div>
      </div>
      <span class="live-pill ${s.endedAt ? 'off' : ''}">${s.endedAt ? 'TERMINÉ' : 'EN COURS'}</span>
    </div>

    <div class="stats">
      <div class="card tilt stat">${icon('flame', 38)}<div><div class="label">Moments forts</div><div class="big">${s.moments.length}</div></div></div>
      <div class="card tilt stat">${icon('chart', 38)}<div><div class="label">Pic d'ambiance</div><div class="big">${s.peak ? Math.round(s.peak.rate || 0) : 0}<small> msg/10 s</small></div></div></div>
      <div class="card tilt stat">${icon('gift', 38)}<div><div class="label">Plus gros cadeau</div><div class="big">${g ? fmtNum(g.amount) : '—'}<small> ${g ? esc(g.unit || '') : ''}</small></div>${g ? `<div class="muted small">${icon('crown', 13)} par ${esc(g.user)}</div>` : ''}</div></div>
      <div class="card tilt stat">${icon('doc', 38)}<div><div class="label">Messages lus</div><div class="big">${fmtNum(s.messageCount || 0)}</div></div></div>
    </div>

    <div class="card mood-card">
      <div class="sec-head small-head">${icon('chart', 30)}<h2>Graphique d'ambiance</h2><span class="muted small">Énergie du chat · les traits jaunes sont les moments forts</span></div>
      <canvas id="mood-big" aria-label="Graphique d'ambiance du live"></canvas>
    </div>

    <div class="two">
      <div class="card moments-card">
        <div class="sec-head small-head">${icon('crown', 30)}<h2>Top 5 Moments</h2></div>
        <ol class="moment-list">
          ${tops.length ? tops.map((m, i) => momentRow(m, i)).join('') : '<li class="muted">Aucun moment fort pour ce live.</li>'}
        </ol>
        ${s.moments.length > 5 ? `<details class="all-moments"><summary>Voir les ${s.moments.length} moments</summary><ol class="moment-list">${s.moments.map((m, i) => momentRow(m, i, true)).join('')}</ol></details>` : ''}
      </div>
      <div class="card donors-card">
        <div class="sec-head small-head">${icon('trophy', 30)}<h2>Classement des donateurs</h2></div>
        <ol class="rank">
          ${donors.length ? donors.map((d, i) => `<li><span class="medal m${i + 1}">${i + 1}</span><span class="nm">${esc(d.name)}</span><span class="am">${fmtNum(d.total)}</span></li>`).join('') : '<li class="muted">Aucun cadeau détecté.</li>'}
        </ol>
      </div>
    </div>

    <div class="card share-card">
      <div class="sec-head small-head">${icon('share', 30)}<h2>Carte « Résumé du live »</h2><span class="muted small">Image 1080×1350 prête à partager</span></div>
      <div class="share-body">
        <canvas id="summary-canvas" class="summary-preview"></canvas>
        <div class="share-actions">
          <button class="btn" id="dl-card">${icons.download().replace('<svg ', '<svg width="18" height="18" ')} Télécharger la carte</button>
          <button class="btn ghost" id="share-native">Partager…</button>
          <p class="muted small">Ou publie directement : l'image est enregistrée, la légende copiée et la page d'envoi s'ouvre.</p>
          <div class="share-row">
            ${Object.keys(UPLOAD_PAGES).map((p) => `<button class="share-btn" data-p="${p}" title="${UPLOAD_PAGES[p].label}">${icon(p === 'x' ? 'x' : p, 44)}</button>`).join('')}
          </div>
          <button class="btn danger sm" id="del-session">Supprimer ce résumé</button>
        </div>
      </div>
    </div>`;

  drawMood($('#mood-big'), s.mood || [], { markers: s.moments.map((m) => m.t) });
  renderSummaryCard(s, $('#summary-canvas'));
}

function momentRow(m, i, compact) {
  const clip = m.clipId && clipsById.get(m.clipId);
  const thumb = safeThumb(m.thumb) ? `<img src="${safeThumb(m.thumb)}" alt="">` : `<span class="noimg">${icon('flame', 28)}</span>`;
  return `<li class="moment-row">
    <span class="thumb">${compact ? '' : thumb}${clip ? `<button class="play" data-clip="${esc(clip.id)}" aria-label="Lire le clip">${icons.play()}</button>` : ''}</span>
    <span class="mr-main"><b class="mono">${fmtDur(m.offset)}</b><span class="muted">${esc(m.reason)}</span></span>
    ${clip ? `<a class="btn ghost sm" href="editor.html?clip=${encodeURIComponent(clip.id)}">${icons.edit().replace('<svg ', '<svg width="15" height="15" ')} Éditer</a>` : `<span class="muted small">${m.clipPending ? 'clip en cours…' : 'pas de clip'}</span>`}
  </li>`;
}

$('#detail').addEventListener('click', async (e) => {
  const play = e.target.closest('.play');
  if (play) return openPlayer(play.dataset.clip);
  if (!current) return;
  if (e.target.closest('#dl-card')) {
    const c = await renderSummaryCard(current);
    c.toBlob((b) => download(b, `hlar-resume-${safeFileName(current.channel, 'live')}.png`), 'image/png');
  }
  if (e.target.closest('#share-native')) {
    const c = await renderSummaryCard(current);
    c.toBlob(async (b) => {
      const caption = buildCaption({ channel: current.channel, platform: current.platform, reason: 'Résumé du live' });
      const file = new File([b], `hlar-resume-${safeFileName(current.channel, 'live')}.png`, { type: 'image/png' });
      if (!(await nativeShare(file, caption))) {
        download(b, file.name);
        await copyText(caption);
        toast('Image enregistrée et légende copiée ✓');
      }
    }, 'image/png');
  }
  const sb = e.target.closest('.share-btn');
  if (sb) {
    const c = await renderSummaryCard(current);
    c.toBlob(async (b) => {
      const caption = buildCaption({ channel: current.channel, platform: current.platform, reason: 'Résumé du live' });
      await shareTo(sb.dataset.p, b, `hlar-resume-${safeFileName(current.channel, 'live')}.png`, caption);
      toast('Image enregistrée, légende copiée : colle-la sur la page qui vient de s\'ouvrir.');
    }, 'image/png');
  }
  const del = e.target.closest('#del-session');
  if (del) {
    if (!del.dataset.confirm) {
      del.dataset.confirm = '1';
      del.textContent = 'Confirmer la suppression';
      setTimeout(() => { delete del.dataset.confirm; del.textContent = 'Supprimer ce résumé'; }, 4000);
      return;
    }
    const id = current.id;
    for (const m of current.moments) if (m.clipId) await deleteClip(m.clipId).catch(() => {});
    const { sessionIndex = [] } = await chrome.storage.local.get('sessionIndex');
    await chrome.storage.local.set({ sessionIndex: sessionIndex.filter((s) => s.id !== id) });
    await chrome.storage.local.remove('session:' + id);
    toast('Résumé supprimé.');
    location.href = 'recap.html';
  }
});

/* ---------------- Clips ---------------- */
async function renderClips() {
  const clips = await listClips();
  const grid = $('#clip-grid');
  if (!clips.length) {
    grid.innerHTML = `<div class="card empty">${icon('camera', 60)}<h2>Pas encore de clip</h2><p class="muted">Les clips sont enregistrés automatiquement à chaque moment fort, ou avec le bouton « Créer un clip ».</p></div>`;
    return;
  }
  grid.innerHTML = clips.map((c) => {
    const dur = (c.durations || []).reduce((a, b) => a + b, 0);
    return `<article class="card tilt clip-card">
      <div class="clip-thumb">${safeThumb(c.thumb) ? `<img src="${safeThumb(c.thumb)}" alt="">` : ''}<button class="play" data-clip="${esc(c.id)}" aria-label="Lire">${icons.play()}</button><span class="dur">${fmtDur(dur).replace(/^00:/, '')}</span></div>
      <div class="clip-info">${platformIcon(c.platform, 20)}<b class="ellipsis">${esc(c.channel)}</b><small class="muted">${fmtDate(c.createdAt)}</small></div>
      <p class="muted small ellipsis">${esc(c.reason || '')}</p>
      <div class="row">
        <a class="btn sm" href="editor.html?clip=${encodeURIComponent(c.id)}">${icons.edit().replace('<svg ', '<svg width="15" height="15" ')} Éditer</a>
        <button class="icon-btn" data-del="${esc(c.id)}" title="Supprimer" aria-label="Supprimer le clip">${icons.trash()}</button>
      </div>
    </article>`;
  }).join('');
}

$('#clip-grid').addEventListener('click', async (e) => {
  const play = e.target.closest('.play');
  if (play) return openPlayer(play.dataset.clip);
  const del = e.target.closest('[data-del]');
  if (del) {
    if (!del.dataset.confirm) {
      del.dataset.confirm = '1';
      del.style.color = '#ff5c7a';
      del.title = 'Cliquer encore pour supprimer';
      toast('Clique encore une fois pour supprimer ce clip.');
      setTimeout(() => { delete del.dataset.confirm; del.style.color = ''; }, 4000);
      return;
    }
    await deleteClip(del.dataset.del);
    renderClips();
  }
});

/* ---------------- Lecteur ---------------- */
let player = null;
let playerClipId = null;
async function openPlayer(id) {
  const clip = await getClip(id);
  if (!clip) return toast('Clip introuvable.');
  if (player) player.destroy();
  playerClipId = id;
  $('#player-title').textContent = `${clip.channel} · ${clip.reason || ''}`;
  player = new SegmentPlayer(clip.segments, clip.durations, $('#player-video'));
  $('#player-video').controls = false;
  $('#player').showModal();
  await player.load();
  player.play();
}
$('#player-video').addEventListener('click', () => { if (!player) return; player.playing ? player.pause() : player.play(); });
$('#player-close').addEventListener('click', () => $('#player').close());
$('#player').addEventListener('close', () => { if (player) { player.destroy(); player = null; } });
$('#player-edit').addEventListener('click', () => { location.href = 'editor.html?clip=' + encodeURIComponent(playerClipId); });

/* ---------------- Démarrage ---------------- */
(async () => {
  const params = new URLSearchParams(location.search);
  const index = await renderList(params.get('session'));
  const id = params.get('session') || (index && index[0] && index[0].id);
  if (id) await select(id);
  route();
})();
