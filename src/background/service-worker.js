// HLAR Live Recap — service worker (Manifest V3).
// Relais entre les pages, sauvegarde locale des lives et des clips,
// raccourci clavier et notifications. Aucune requête réseau.

import '../lib/defaults.js';
import { putClip, pruneClips } from '../lib/db.js';

const SUPPORTED = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com|tiktok\.com)\//;

// Limites de sécurité (un spam ne doit pas remplir le disque)
const MAX_CLIPS = 200;                  // les plus vieux clips sont supprimés
const MAX_CLIP_BYTES = 300 * 1024 * 1024; // 300 Mo par clip
const MAX_SEGMENTS = 64;
const MAX_SESSION_CHARS = 5 * 1024 * 1024; // 5 Mo par résumé de live

// Message envoyé par HLAR lui-même (pas par une autre extension ou une page)
function fromHlar(sender) {
  return !!sender && sender.id === chrome.runtime.id;
}

// Texte court et propre pour une notification
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, max);

chrome.runtime.onInstalled.addListener(async (details) => {
  const { settings } = await chrome.storage.local.get('settings');
  if (!settings) await chrome.storage.local.set({ settings: globalThis.HLAR_DEFAULTS });
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/pages/welcome.html') });
  }
});

/* ---------------- Lives (sessions) ---------------- */
async function saveSession(session) {
  if (!session || typeof session.id !== 'string' || !/^[\w.-]{1,200}$/.test(session.id)) return;
  if (!Array.isArray(session.moments)) return;
  if (JSON.stringify(session).length > MAX_SESSION_CHARS) return;
  const key = 'session:' + session.id;
  const { sessionIndex = [] } = await chrome.storage.local.get('sessionIndex');
  const entry = {
    id: session.id,
    platform: session.platform,
    channel: session.channel,
    title: session.title,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    lastActivity: session.lastActivity,
    moments: session.moments.length,
    clips: session.moments.filter((m) => m.clipId).length,
    biggestGift: session.biggestGift
  };
  const i = sessionIndex.findIndex((s) => s.id === session.id);
  if (i >= 0) sessionIndex[i] = entry; else sessionIndex.unshift(entry);
  sessionIndex.sort((a, b) => b.startedAt - a.startedAt);
  await chrome.storage.local.set({ [key]: session, sessionIndex: sessionIndex.slice(0, 500) });
}

/* ---------------- Messages ---------------- */
const notifTabs = new Map();
let saveQueue = Promise.resolve();

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (!req || !req.type || !fromHlar(sender)) return;
  switch (req.type) {
    case 'hlar:save-session':
      // File d'attente : évite que deux onglets écrasent l'index en même temps
      saveQueue = saveQueue.then(() => saveSession(req.session)).catch(() => {});
      saveQueue.then(() => sendResponse({ ok: true }));
      return true;

    case 'hlar:relay-chat':
      // Chat YouTube (iframe) -> cadre principal de l'onglet
      if (sender.tab && sender.tab.id != null) {
        chrome.tabs.sendMessage(sender.tab.id, { type: 'hlar:relay-chat', msg: req.msg }, { frameId: 0 }).catch(() => {});
      }
      break;

    case 'hlar:notify': {
      const id = 'hlar-' + Date.now();
      if (sender.tab) notifTabs.set(id, { tabId: sender.tab.id, windowId: sender.tab.windowId });
      chrome.notifications.create(id, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon128.png'),
        title: clean(req.title, 80) || 'HLAR Live Recap',
        message: clean(req.message, 300),
        priority: 2
      });
      break;
    }
    default:
      break;
  }
});

chrome.notifications.onClicked.addListener((id) => {
  const t = notifTabs.get(id);
  if (t) {
    chrome.tabs.update(t.tabId, { active: true }).catch(() => {});
    chrome.windows.update(t.windowId, { focused: true }).catch(() => {});
  }
  chrome.notifications.clear(id);
});

/* ---------------- Réception des clips (morceaux base64) ---------------- */
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'hlar-clip' || !fromHlar(port.sender)) return;
  let meta = null;
  let parts = [];
  let total = 0;
  const fail = (msg) => { port.postMessage({ type: 'error', error: msg }); meta = null; parts = []; port.disconnect(); };
  port.onMessage.addListener(async (m) => {
    try {
      if (!m || typeof m.type !== 'string') return;
      if (m.type === 'meta') {
        const count = Number(m.count);
        if (!m.meta || typeof m.meta.id !== 'string' || !/^clip-[\w-]{1,80}$/.test(m.meta.id)) return fail('clip invalide');
        if (!Number.isInteger(count) || count < 1 || count > MAX_SEGMENTS) return fail('clip invalide');
        if (!/^video\/(webm|mp4)/.test(String(m.meta.mime || ''))) return fail('format vidéo inconnu');
        meta = m.meta;
        parts = Array.from({ length: count }, () => []);
        total = 0;
      } else if (m.type === 'chunk') {
        if (!meta || !Number.isInteger(m.seg) || m.seg < 0 || m.seg >= parts.length || typeof m.data !== 'string') return fail('morceau invalide');
        total += m.data.length * 0.75;
        if (total > MAX_CLIP_BYTES) return fail('clip trop gros');
        const bin = atob(m.data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        parts[m.seg].push(bytes);
      } else if (m.type === 'end') {
        if (!meta) return fail('clip invalide');
        const segments = parts.map((p) => new Blob(p, { type: meta.mime }));
        await putClip(Object.assign({}, meta, { segments, size: segments.reduce((a, b) => a + b.size, 0) }));
        port.postMessage({ type: 'saved', id: meta.id });
        pruneClips(MAX_CLIPS).catch(() => {});
      }
    } catch (e) {
      port.postMessage({ type: 'error', error: String(e && e.message || e) });
    }
  });
});

/* ---------------- Raccourci clavier ---------------- */
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'mark-moment') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !SUPPORTED.test(tab.url || '')) return;
  chrome.tabs.sendMessage(tab.id, { type: 'hlar:mark' }, { frameId: 0 }).catch(() => {});
});
