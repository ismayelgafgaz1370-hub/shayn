// Shayn Core Memory: local-first persistent memory with privacy filtering.
const DB_NAME = 'shayn-core-memory';
const DB_VERSION = 1;
const STORE_NAME = 'memories';
const FALLBACK_KEY = 'shayn.core.memory.v1';
const MAX_ITEMS = 5000;
// Local long-term memory is temporarily disconnected by design. Data and code are preserved.
const LOCAL_MEMORY_ENABLED = false;
const MEMORY_STOP_WORDS = new Set(['من','تو','او','ما','شما','آنها','از','به','با','برای','در','را','این','آن','یک','و','یا','که','اگر','اما','هم','چی','چه','چطور','چگونه','هست','است','بود','شد','می','میخوام','میخواهم','لطفا','لطفاً']);
const normalizeMemoryText = value => String(value || '').normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200d]/g, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();

export class MemoryManager {
  constructor() {
    this.memoryStore = new Map();
    this.backend = 'memory';
    this.db = null;
    this.ready = this.initialize();
  }

  _isSensitive(value) {
    const text = typeof value === 'string' ? value : (() => {
      try { return JSON.stringify(value); } catch (_) { return String(value); }
    })();
    if (!text) return false;
    return [
      /(?:api[_-]?key|access[_-]?token|refresh[_-]?token|auth(?:orization)?\s*[:=]|bearer\s+[a-z0-9._-]{12,})/i,
      /(?:password|passwd|passcode|one[- ]?time\s*password|otp|secret|private\s*key|mnemonic|seed\s*phrase|api\s*key|access\s*token|refresh\s*token)\s*(?:[:=]|is\b)/i,
      /(?:diagnos(?:ed|is)|medical\s+condition|prescription|medication|دچار\s+بیماری|بیماری\s+من|داروی\s+مصرفی|تشخیص\s+پزشکی)/i,
      /(?:religious\s+affiliation|religion\s+is|مذهب\s+من|دین\s+من|اعتقاد\s+مذهبی)/i,
      /(?:political\s+party|party\s+membership|حزب\s+سیاسی|عضو\s+حزب|گرایش\s+سیاسی)/i,
      /(?:sexual\s+orientation|گرایش\s+جنسی|زندگی\s+جنسی)/i,
      /(?:criminal\s+record|سابقه\s+کیفری|محکومیت\s+کیفری)/i,
      /\b(?:gsk_[a-z0-9]{12,}|tvly-[a-z0-9]{12,}|sk[_-](?:live|test)[_-][a-z0-9]{12,}|ghp_[a-z0-9]{20,}|github_pat_[a-z0-9_]{20,}|xox[baprs]-[a-z0-9-]{12,})\b/i,
      /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
      /\b(?:\d[ -]*?){13,19}\b/,
      /\b09\d{9}\b|\+?98[\s-]?9\d{9}\b/,
      /\bIR\d{24}\b/i,
      /(?:شماره\s*ملی|کد\s*ملی|شماره\s*گذرنامه|شماره\s*کارت|شماره\s*حساب|شبا|آدرس\s*منزل|نشانی\s*منزل)\s*[:：=]?\s*[^\n]{3,}/i,
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
    ].some(pattern => pattern.test(text));
  }

  async initialize() {
    if (!LOCAL_MEMORY_ENABLED) {
      this.backend = 'disabled';
      return { success: true, backend: this.backend, count: 0, disabled: true };
    }
    if (typeof indexedDB !== 'undefined') {
      try {
        this.db = await new Promise((resolve, reject) => {
          const request = indexedDB.open(DB_NAME, DB_VERSION);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'memoryId' });
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
        });
        const records = await new Promise((resolve, reject) => {
          const request = this.db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
          request.onsuccess = () => resolve(request.result || []);
          request.onerror = () => reject(request.error || new Error('IndexedDB read failed'));
        });
        records.forEach(record => {
          if (record && record.memoryId && !this._isSensitive(record)) this.memoryStore.set(record.memoryId, record);
        });
        this.backend = 'indexeddb';
        // Import an older local fallback only when its records are not already in IndexedDB.
        if (typeof localStorage !== 'undefined') {
          try {
            const legacy = JSON.parse(localStorage.getItem(FALLBACK_KEY) || '[]');
            if (Array.isArray(legacy)) {
              for (const record of legacy) {
                if (record && record.memoryId && !this._isSensitive(record) && !this.memoryStore.has(record.memoryId)) {
                  this.memoryStore.set(record.memoryId, record);
                }
              }
              if (this.memoryStore.size > records.length) await this._persistAll();
            }
          } catch (migrationError) {
            console.warn('Shayn Core memory migration skipped:', migrationError?.message || migrationError);
          }
        }
        this.backend = 'indexeddb';
        try { await this._backfillStableMemories(); } catch (error) { console.warn('Shayn memory backfill skipped:', error?.message || error); }
        return { success: true, backend: this.backend, count: this.memoryStore.size };
      } catch (error) {
        console.warn('Shayn Core memory: IndexedDB unavailable, using local fallback.', error?.message || error);
      }
    }
    try {
      const stored = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(FALLBACK_KEY) || '[]') : [];
      if (Array.isArray(stored)) stored.forEach(record => {
        if (record && record.memoryId && !this._isSensitive(record)) this.memoryStore.set(record.memoryId, record);
      });
      this.backend = typeof localStorage !== 'undefined' ? 'localstorage' : 'memory';
    } catch (_) {
      this.backend = 'memory';
    }
    try { await this._backfillStableMemories(); } catch (error) { console.warn('Shayn memory backfill skipped:', error?.message || error); }
    return { success: true, backend: this.backend, count: this.memoryStore.size };
  }

  _generateId() {
    return 'mem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
  }

  async _backfillStableMemories() {
    const conversations = [...this.memoryStore.values()]
      .filter(item => item.type === 'conversation' && item.value?.role === 'user' && typeof item.value?.content === 'string')
      .sort((a,b) => a.updatedAt.localeCompare(b.updatedAt))
      .slice(-300);
    const known = new Set([...this.memoryStore.values()].filter(item => ['personal_knowledge','project_context'].includes(item.type)).map(item => item.key));
    let added = 0;
    for (const item of conversations) {
      const text = String(item.value.content || '').trim();
      if (!text || this._isSensitive(text)) continue;
      const explicit = text.match(/^(?:یادت\s*(?:باشه|بمونه)|به خاطر بسپار|ذخیره کن)\s*[:،-]?\s*(.+)$/i);
      const stableSignal = /(?:ترجیح\s*می\s*(?:دهم|دم)|دوست\s*دارم|علاقه\s*دارم|هدفم|از\s*این\s*به\s*بعد|همیشه|من\s+.{2,90}(?:هستم|بلدم|کار\s*می\s*کنم|فعالیت\s*می\s*کنم)|مهارتم|شغلم|برای\s*پروژه|پروژه\s*شاین|شاین\s*باید)/i.test(text);
      if (!explicit && !stableSignal) continue;
      const isProjectContext = /(?:پروژه\s*شاین|شاین\s*باید|برای\s*شاین|در\s*شاین|اپلیکیشن\s*شاین)/i.test(text);
      const candidate = String(explicit?.[1] || text).trim().slice(0, 3000);
      if (!candidate) continue;
      const type = isProjectContext ? 'project_context' : 'personal_knowledge';
      const key = (isProjectContext ? 'project_context:' : 'auto_profile:') + candidate.normalize('NFKC').replace(/\s+/g, ' ').slice(0, 110);
      if (known.has(key)) continue;
      const now = new Date().toISOString();
      const record = {
        memoryId: this._generateId(), key, value: candidate, type,
        source: explicit ? 'explicit_user_request' : 'conversation_backfill',
        importance: explicit ? 5 : 4, metadata: { extractedAt: now, sourceConversationId: item.memoryId },
        createdAt: now, updatedAt: now, accessCount: 0
      };
      this.memoryStore.set(record.memoryId, record);
      known.add(key);
      added++;
    }
    if (added) await this._persistAll();
    return added;
  }

  async _persist(record) {
    if (this.backend === 'indexeddb' && this.db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
          tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
        });
        return;
      } catch (error) {
        if (typeof localStorage === 'undefined') throw error;
        this.backend = 'localstorage';
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(Array.from(this.memoryStore.values())));
        return;
      }
    }
    if (this.backend === 'localstorage' && typeof localStorage !== 'undefined') {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(Array.from(this.memoryStore.values())));
    }
  }

  async _persistAll() {
    if (this.backend === 'indexeddb' && this.db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.clear();
          this.memoryStore.forEach(record => store.put(record));
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error || new Error('IndexedDB sync failed'));
          tx.onabort = () => reject(tx.error || new Error('IndexedDB sync aborted'));
        });
        return;
      } catch (error) {
        if (typeof localStorage === 'undefined') throw error;
        this.backend = 'localstorage';
      }
    }
    if (this.backend === 'localstorage' && typeof localStorage !== 'undefined') {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(Array.from(this.memoryStore.values())));
    }
  }

  async saveMemory(key, value, type = 'fact', source = 'user', importance = 1, metadata = {}) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: false, error: 'memory_disabled' };
    if (this._isSensitive(key) || this._isSensitive(value) || this._isSensitive(metadata) || this._isSensitive(source) || this._isSensitive(type)) {
      return { success: false, error: 'sensitive_data_blocked' };
    }
    const safeKey = String(key || '').trim().slice(0, 160);
    if (!safeKey) return { success: false, error: 'memory_key_required' };
    const normalizedType = String(type || 'fact').slice(0, 60);
    let serialized;
    try { serialized = typeof value === 'string' ? value : JSON.stringify(value); }
    catch (_) { return { success: false, error: 'invalid_memory_value' }; }
    if (serialized === undefined || serialized.length > 50000) return { success: false, error: 'invalid_or_oversized_memory' };

    const snapshot = new Map(this.memoryStore);
    const existing = [...this.memoryStore.values()].find(item => item.key === safeKey && item.type === normalizedType);
    const now = new Date().toISOString();
    const record = existing ? {
      ...existing, value, source: String(source || existing.source).slice(0, 80),
      importance: Math.max(existing.importance || 1, Math.min(5, Number(importance) || 1)),
      metadata: { ...(existing.metadata || {}), ...metadata }, updatedAt: now, accessCount: (existing.accessCount || 0)
    } : {
      memoryId: this._generateId(), key: safeKey, value, type: normalizedType,
      source: String(source || 'user').slice(0, 80), importance: Math.max(1, Math.min(5, Number(importance) || 1)),
      metadata, createdAt: now, updatedAt: now, accessCount: 0
    };

    this.memoryStore.set(record.memoryId, record);
    try {
      let pruned = false;
      const conversations = [...this.memoryStore.values()].filter(item => item.type === 'conversation').sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
      while (conversations.length > 300 || this.memoryStore.size > MAX_ITEMS) {
        let oldest = conversations.length > 300 ? conversations.shift() : null;
        if (!oldest && this.memoryStore.size > MAX_ITEMS) {
          oldest = [...this.memoryStore.values()]
            .filter(item => !['personal_knowledge', 'learning_correction'].includes(item.type))
            .sort((a, b) => (Number(a.importance) || 1) - (Number(b.importance) || 1) || a.updatedAt.localeCompare(b.updatedAt))[0];
        }
        if (!oldest) break;
        this.memoryStore.delete(oldest.memoryId);
        pruned = true;
      }
      if (pruned) await this._persistAll();
      else await this._persist(record);
      return { success: true, memory: record, backend: this.backend };
    } catch (error) {
      this.memoryStore = snapshot;
      return { success: false, error: 'memory_persistence_failed', detail: error?.message || String(error) };
    }
  }

  async readMemory(memoryId) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: false, error: 'memory_disabled' };
    const memory = this.memoryStore.get(memoryId);
    if (!memory) return { success: false, error: 'memory_not_found' };
    memory.accessCount = (memory.accessCount || 0) + 1;
    memory.lastAccessedAt = new Date().toISOString();
    try { await this._persist(memory); } catch (_) {}
    return { success: true, memory };
  }

  async updateMemory(memoryId, updates = {}) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: false, error: 'memory_disabled' };
    const memory = this.memoryStore.get(memoryId);
    if (!memory) return { success: false, error: 'memory_not_found' };
    const allowed = ['key', 'value', 'type', 'source', 'importance', 'metadata'];
    const patch = Object.fromEntries(Object.entries(updates).filter(([key]) => allowed.includes(key)));
    if (this._isSensitive(patch)) return { success: false, error: 'sensitive_data_blocked' };
    const updated = { ...memory, ...patch, memoryId, updatedAt: new Date().toISOString() };
    this.memoryStore.set(memoryId, updated);
    try { await this._persist(updated); return { success: true, memory: updated }; }
    catch (error) { this.memoryStore.set(memoryId, memory); return { success: false, error: 'memory_persistence_failed', detail: error?.message || String(error) }; }
  }

  async deleteMemory(memoryId) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: false, error: 'memory_disabled' };
    const memory = this.memoryStore.get(memoryId);
    if (!memory) return { success: false, error: 'memory_not_found' };
    this.memoryStore.delete(memoryId);
    try {
      if (this.backend === 'indexeddb' && this.db) {
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(memoryId);
          tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
        });
      } else await this._persistAll();
      return { success: true };
    } catch (error) {
      this.memoryStore.set(memoryId, memory);
      return { success: false, error: 'memory_delete_failed', detail: error?.message || String(error) };
    }
  }

  async searchMemory(query = '', type = null, key = null, limit = 100) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: true, results: [], disabled: true };
    const terms = normalizeMemoryText(query).split(/\s+/).filter(term => term.length > 1 && !MEMORY_STOP_WORDS.has(term));
    const results = [...this.memoryStore.values()].filter(memory => {
      const body = normalizeMemoryText(String(memory.key) + ' ' + (typeof memory.value === 'string' ? memory.value : JSON.stringify(memory.value)));
      return (!type || memory.type === type) && (!key || memory.key === key) && (!terms.length || terms.some(term => body.includes(term)));
    }).map(memory => {
      const ageDays = Math.max(0, (Date.now() - new Date(memory.updatedAt).getTime()) / 86400000);
      const recency = 1 / (1 + ageDays);
      const body = normalizeMemoryText(String(memory.key) + ' ' + (typeof memory.value === 'string' ? memory.value : JSON.stringify(memory.value)));
      const matchedTerms = terms.filter(term => body.includes(term)).length;
      const score = (Number(memory.importance) || 1) * 2 + recency + Math.log1p(memory.accessCount || 0) * 0.2 + matchedTerms * 1.5;
      return { ...memory, relevanceScore: score };
    }).sort((a,b) => b.relevanceScore - a.relevanceScore).slice(0, Math.max(1, Math.min(500, limit)));
    return { success: true, results };
  }

  async listMemories(type = null, limit = 500) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: true, memories: [], backend: this.backend, disabled: true };
    const memories = [...this.memoryStore.values()].filter(item => !type || item.type === type)
      .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit);
    return { success: true, memories, backend: this.backend };
  }

  async getContext(query = '', options = {}) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return '';
    const maxItems = Math.max(1, Math.min(30, options.maxItems || 12));
    const [matched, profile, projects, corrections] = await Promise.all([
      this.searchMemory(query, null, null, Math.max(maxItems, 12)),
      this.listMemories('personal_knowledge', 100),
      this.listMemories('project_context', 100),
      this.listMemories('learning_correction', 8)
    ]);
    const stable = [...profile.memories, ...projects.memories]
      .sort((a,b) => (Number(b.importance) || 1) - (Number(a.importance) || 1) || b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, Math.min(12, maxItems));
    const recent = [...this.memoryStore.values()].filter(item => item.type === 'conversation')
      .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, Math.min(10, maxItems)).reverse();
    const selected = [...stable, ...matched.results.filter(item => !['conversation','personal_knowledge','project_context'].includes(item.type)), ...corrections.memories, ...recent];
    const unique = [...new Map(selected.map(item => [item.memoryId, item])).values()].slice(0, maxItems * 2);
    return unique.map(item => {
      const value = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      return '- [' + item.type + '] ' + item.key + ': ' + value.slice(0, 1200);
    }).join('\n');
  }

  async clearMemories(type = null) {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: true, remaining: 0, disabled: true };
    const previous = new Map(this.memoryStore);
    if (type) [...this.memoryStore.values()].filter(item => item.type === type).forEach(item => this.memoryStore.delete(item.memoryId));
    else this.memoryStore.clear();
    try { await this._persistAll(); return { success: true, remaining: this.memoryStore.size }; }
    catch (error) {
      this.memoryStore = previous;
      return { success: false, error: 'memory_clear_failed', detail: error?.message || String(error) };
    }
  }

  async compact() {
    await this.ready;
    if (!LOCAL_MEMORY_ENABLED) return { success: true, count: 0, disabled: true };
    const seen = new Map();
    for (const item of this.memoryStore.values()) {
      const signature = item.type + '|' + normalizeMemoryText(item.key) + '|' + normalizeMemoryText(typeof item.value === 'string' ? item.value : JSON.stringify(item.value));
      const previous = seen.get(signature);
      if (!previous || new Date(item.updatedAt) > new Date(previous.updatedAt)) seen.set(signature, item);
    }
    this.memoryStore = new Map([...seen.values()].map(item => [item.memoryId, item]));
    await this._persistAll();
    return { success: true, count: this.memoryStore.size };
  }
}

export const memoryManager = new MemoryManager();
