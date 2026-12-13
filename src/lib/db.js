// HLAR Live Recap — stockage local des clips (IndexedDB, origine de l'extension).
// Rien ne quitte l'ordinateur.

const DB_NAME = 'hlar-live-recap';
const DB_VERSION = 1;

let dbPromise = null;

export function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('clips')) {
        const s = db.createObjectStore('clips', { keyPath: 'id' });
        s.createIndex('sessionId', 'sessionId');
        s.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('exports')) {
        const e = db.createObjectStore('exports', { keyPath: 'id' });
        e.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

function reqP(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const putClip = (clip) => tx('clips', 'readwrite', (s) => reqP(s.put(clip)));
export const getClip = (id) => tx('clips', 'readonly', (s) => reqP(s.get(id)));
export const deleteClip = (id) => tx('clips', 'readwrite', (s) => reqP(s.delete(id)));
export const listClips = () => tx('clips', 'readonly', (s) => reqP(s.getAll()))
  .then((all) => all.sort((a, b) => b.createdAt - a.createdAt));
export const listClipsBySession = (sessionId) => tx('clips', 'readonly',
  (s) => reqP(s.index('sessionId').getAll(sessionId)));

// Garde seulement les `max` clips les plus récents (protège le disque).
export const pruneClips = (max) => tx('clips', 'readwrite', async (s) => {
  const keys = await reqP(s.index('createdAt').getAllKeys()); // du plus vieux au plus récent
  const extra = keys.length - max;
  for (let i = 0; i < extra; i++) s.delete(keys[i]);
  return Math.max(0, extra);
});

export const putExport = (e) => tx('exports', 'readwrite', (s) => reqP(s.put(e)));
export const getExport = (id) => tx('exports', 'readonly', (s) => reqP(s.get(id)));

export async function clearAll() {
  await tx('clips', 'readwrite', (s) => reqP(s.clear()));
  await tx('exports', 'readwrite', (s) => reqP(s.clear()));
}
