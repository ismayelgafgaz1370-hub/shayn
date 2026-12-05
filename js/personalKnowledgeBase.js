// Structured personal knowledge API owned by Shayn Core.
import { ltm } from './longTermMemory.js';

class PersonalKnowledgeBase {
  async addKnowledge(key, value, importance = 4, metadata = {}) {
    return ltm.saveMemory(key, value, 'personal_knowledge', 'user', importance, metadata);
  }
  async recallKnowledge(key) {
    const result = await ltm.searchMemory('', 'personal_knowledge', key, 20);
    return { success: true, knowledge: result.results[0] || null };
  }
  async searchKnowledge(query = '') { return ltm.searchMemory(query, 'personal_knowledge'); }
  async updateKnowledge(id, updates) { return ltm.updateMemory(id, updates); }
  async deleteKnowledge(id) { return ltm.deleteMemory(id); }
  async listKnowledge() { return ltm.listMemories('personal_knowledge'); }
}
export const personalKnowledgeBase = new PersonalKnowledgeBase();
