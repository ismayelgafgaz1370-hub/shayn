// Shayn Core: three dedicated memory cores.
// They share the existing persistent MemoryManager so data is not duplicated.
// 1) conversation: fluent dialogue context
// 2) knowledge: books, files, notes and reference material
// 3) learning: corrections, feedback and successful patterns
import { memoryManager } from './memoryManager.js?v=171';

const safeText = value => String(value ?? '').trim();

class ShaynMemoryCore {
  constructor(id, type, label) { this.id = id; this.type = type; this.label = label; }

  async put(key, value, metadata = {}, importance = 3) {
    const text = safeText(value);
    if (!text) return { success: false, error: 'empty_memory' };
    return memoryManager.saveMemory(
      this.id + ':' + safeText(key).slice(0, 180),
      text.slice(0, 50000), this.type, 'shayn_core', importance,
      { ...metadata, memoryCore: this.id }
    );
  }
  async search(query, limit = 20) { return memoryManager.searchMemory(query, this.type, null, limit); }
  async list(limit = 100) { return memoryManager.listMemories(this.type, limit); }
}

export const shaynMemoryCores = {
  conversation: new ShaynMemoryCore('conversation', 'conversation', 'هسته حافظه گفتگو'),
  knowledge: new ShaynMemoryCore('knowledge', 'knowledge', 'هسته حافظه دانش و فایل'),
  learning: new ShaynMemoryCore('learning', 'learning', 'هسته حافظه یادگیری'),

  async rememberConversation(role, content, metadata = {}) {
    const text = safeText(content);
    if (!text) return { success: false, error: 'empty_conversation' };
    return this.conversation.put(Date.now() + ':' + role,
      JSON.stringify({ role, content: text, at: new Date().toISOString() }), metadata, 2);
  },

  async ingestKnowledge(name, content, metadata = {}) {
    const text = safeText(content);
    if (!text) return { success: false, error: 'empty_knowledge' };
    return this.knowledge.put(safeText(name) || 'document:' + Date.now(), text,
      { ...metadata, sourceName: safeText(name) || 'document' }, 4);
  },

  async learn(kind, content, metadata = {}) {
    return this.learning.put(safeText(kind) + ':' + Date.now(), content, metadata, 4);
  },

  async buildChatContext(query = '', maxItems = 30) {
    const [conversation, knowledge, learning] = await Promise.all([
      this.conversation.search(query, Math.max(8, Math.floor(maxItems * 0.4))),
      this.knowledge.search(query, Math.max(8, Math.floor(maxItems * 0.4))),
      this.learning.search(query, Math.max(6, Math.floor(maxItems * 0.2)))
    ]);
    const format = (title, items) => items.map(item => {
      const value = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      return '[' + title + '] ' + value.slice(0, 1600);
    });
    return [
      ...format('گفتگو', conversation.results || []),
      ...format('دانش', knowledge.results || []),
      ...format('یادگیری', learning.results || [])
    ].join('\n');
  },

  status() {
    return {
      conversation: this.conversation.label,
      knowledge: this.knowledge.label,
      learning: this.learning.label,
      persistentBackend: memoryManager.backend
    };
  }
};
