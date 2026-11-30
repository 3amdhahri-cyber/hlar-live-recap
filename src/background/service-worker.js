// HLAR Live Recap — service worker (Manifest V3).
// Relais entre les pages, sauvegarde locale des lives et des clips,
// raccourci clavier et notifications. Aucune requête réseau.

import '../lib/defaults.js';
import { putClip } from '../lib/db.js';

const SUPPORTED = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com|tiktok\.com)\//;

chrome.runtime.onInstalled.addListener(async (details) => {
  const { settings } = await chrome.storage.local.get('settings');
  if (!settings) await chrome.storage.local.set({ settings: globalThis.HLAR_DEFAULTS });
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/pages/welcome.html') });
  }
});

/* ---------------- Lives (sessions) ---------------- */
async function saveSession(session) {
  if (!session || !session.id) return;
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
  if (!req || !req.type) return;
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
        title: req.title || 'HLAR Live Recap',
        message: req.message || '',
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
  if (port.name !== 'hlar-clip') return;
  let meta = null;
  let parts = [];
  port.onMessage.addListener(async (m) => {
    try {
      if (m.type === 'meta') {
        meta = m.meta;
        parts = Array.from({ length: m.count }, () => []);
      } else if (m.type === 'chunk') {
        const bin = atob(m.data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        parts[m.seg].push(bytes);
      } else if (m.type === 'end') {
        const segments = parts.map((p) => new Blob(p, { type: meta.mime }));
        await putClip(Object.assign({}, meta, { segments, size: segments.reduce((a, b) => a + b.size, 0) }));
        port.postMessage({ type: 'saved', id: meta.id });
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
