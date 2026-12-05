// Long-term memory facade owned by Shayn Core.
import { memoryManager } from './memoryManager.js';

export class LongTermMemory {
  constructor() { this.manager = memoryManager; }

  async saveMemory(key, value, type = 'fact', source = 'user', importance = 1, metadata = {}) {
    return this.manager.saveMemory(key, value, type, source, importance, metadata);
  }
  async recallMemory(memoryId) { return this.manager.readMemory(memoryId); }
  async searchMemory(criteria = '', type = null, key = null, limit = 100) {
    if (criteria && typeof criteria === 'object') {
      return this.manager.searchMemory(criteria.query || '', criteria.type || null, criteria.key || null, criteria.limit || 100);
    }
    return this.manager.searchMemory(criteria, type, key, limit);
  }
  async updateMemory(memoryId, updates) { return this.manager.updateMemory(memoryId, updates); }
  async deleteMemory(memoryId) { return this.manager.deleteMemory(memoryId); }
  async listMemories(type = null, limit = 500) { return this.manager.listMemories(type, limit); }
  async clearMemories(type = null) { return this.manager.clearMemories(type); }
  async getContext(query = '', options = {}) { return this.manager.getContext(query, options); }
}
export const ltm = new LongTermMemory();
