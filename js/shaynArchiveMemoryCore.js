// Shayn scalable archive memory core.
// Large knowledge is stored in a separate archive tier so the active memory
// index stays small. This follows tiered/on-demand memory patterns used for
// scalable long-horizon systems.
import { memoryManager } from './memoryManager.js?v=276';

const clean = value => String(value ?? '').trim();
const MAX_INLINE = 12000;
const SHARDS = 4096;

const shardFor = key => {
  let h = 2166136261;
  const text = clean(key).toLowerCase();
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % SHARDS;
};

export const shaynArchiveMemoryCore = {
  id: 'shayn-archive-memory-core',
  tier: 'archive',
  shards: SHARDS,

  async store(key, value, metadata = {}) {
    const k = clean(key) || 'archive:' + Date.now();
    const text = clean(value);
    if (!text) return { success: false, error: 'empty_archive' };
    return memoryManager.saveMemory(
      'archive:' + shardFor(k) + ':' + k.slice(0, 180),
      text.slice(0, 500000),
      'archive',
      'shayn_archive_memory_core',
      3,
      {
        ...metadata,
        memoryCore: this.id,
        tier: 'archive',
        shard: shardFor(k),
        indexed: true,
        archivedAt: new Date().toISOString()
      }
    );
  },

  async retrieve(query, limit = 20) {
    await memoryManager.ready;
    const result = await memoryManager.searchMemory(clean(query), 'archive', null,
      Math.max(1, Math.min(50, Number(limit) || 20)));
    return result.results || [];
  },

  async buildContext(query, limit = 6) {
    const items = await this.retrieve(query, limit);
    return items.map(item => {
      const value = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      return '[آرشیو دانش شاین] ' + value.slice(0, 1800);
    }).join('\n');
  },

  status() {
    return {
      id: this.id,
      tier: this.tier,
      shards: this.shards,
      inlineLimit: MAX_INLINE,
      maxArchivedEntryChars: 500000,
      persistent: true,
      strategy: 'sharded-on-demand'
    };
  }
};

export { MAX_INLINE };
