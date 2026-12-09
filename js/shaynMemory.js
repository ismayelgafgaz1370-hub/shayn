// Shayn Memory Layer
// Shayn-owned persistent memory abstraction.
// The storage backend is replaceable; the rest of Shayn does not depend on raw IndexedDB APIs.

const DB_NAME = 'shayn-memory';
const DB_VERSION = 1;
const STORE = 'memory';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('kind', 'kind', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function runTransaction(mode, action) {
  return openDb().then(db => {
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      let result;
      try { result = action(store); } catch (error) {
        db.close();
        reject(error);
        return;
      }
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    });
  });
}

export class ShaynMemory {
  constructor() {
    this.ready = false;
    this.initPromise = this.init();
  }

  async init() {
    try {
      const db = await openDb();
      if (db) db.close();
    } catch (_) {}
    this.ready = true;
    return this;
  }

  async waitReady() {
    await this.initPromise;
    return this;
  }

  async put(record = {}) {
    await this.waitReady();
    const id = String(record.id || '');
    if (!id) return null;
    const value = {
      ...record,
      id,
      updatedAt: record.updatedAt || new Date().toISOString()
    };
    await runTransaction('readwrite', store => store.put(value));
    return value;
  }

  async get(id) {
    await this.waitReady();
    return runTransaction('readonly', store => store.get(String(id)));
  }

  async getAll() {
    await this.waitReady();
    return runTransaction('readonly', store => store.getAll()) || [];
  }

  async getByKind(kind) {
    await this.waitReady();
    return runTransaction('readonly', store => store.index('kind').getAll(String(kind))) || [];
  }

  async remove(id) {
    await this.waitReady();
    await runTransaction('readwrite', store => store.delete(String(id)));
    return true;
  }

  async clearKind(kind) {
    await this.waitReady();
    const records = await this.getByKind(kind);
    for (const record of records) await this.remove(record.id);
    return records.length;
  }

  async stats() {
    const records = await this.getAll();
    const kinds = {};
    for (const record of records) {
      const kind = record.kind || 'unknown';
      kinds[kind] = (kinds[kind] || 0) + 1;
    }
    return {
      total: records.length,
      kinds,
      backend: typeof indexedDB === 'undefined' ? 'unavailable' : 'IndexedDB'
    };
  }
}

export const shaynMemory = new ShaynMemory();
