// Persistent feedback and correction learning for Shayn Core.
import { memoryManager } from './memoryManager.js';

export class LearningEngine {
  constructor() { this.manager = memoryManager; }

  isSensitive(value) { return this.manager._isSensitive(value); }

  async registerFeedback(userFeedback) {
    if (this.isSensitive(userFeedback)) return { success: false, error: 'sensitive_data' };
    const result = await this.manager.saveMemory(
      'feedback:' + String(userFeedback).trim().slice(0, 120),
      { userFeedback: String(userFeedback).trim() },
      'learning_feedback', 'user', 3
    );
    return result.success ? { success: true, recordId: result.memory.memoryId } : result;
  }

  async registerCorrection(originalText, correctedText) {
    if (this.isSensitive(originalText) || this.isSensitive(correctedText)) return { success: false, error: 'sensitive_data' };
    const result = await this.manager.saveMemory(
      'correction:' + String(originalText).trim().slice(0, 100),
      { originalText: String(originalText), correctedText: String(correctedText) },
      'learning_correction', 'user', 5
    );
    return result.success ? { success: true, recordId: result.memory.memoryId } : result;
  }

  async detectPatterns() {
    const [feedback, corrections] = await Promise.all([
      this.manager.listMemories('learning_feedback', 500),
      this.manager.listMemories('learning_correction', 500)
    ]);
    return {
      feedbackCount: feedback.memories.length,
      correctionCount: corrections.memories.length,
      repeatedFeedback: this._repeated(feedback.memories, 'userFeedback'),
      repeatedCorrections: this._repeated(corrections.memories, 'originalText')
    };
  }

  _repeated(records, field) {
    const counts = new Map();
    records.forEach(record => {
      const value = record.value?.[field];
      if (value) counts.set(value, (counts.get(value) || 0) + 1);
    });
    return [...counts.entries()].filter(([, count]) => count > 1).map(([value, count]) => ({ value, count }));
  }

  async retrieveRecords(filter = {}) {
    const result = await this.manager.listMemories(null, 1000);
    return result.memories.filter(record => {
      if (filter.learningType && record.type !== filter.learningType) return false;
      if (filter.source && record.source !== filter.source) return false;
      if (filter.timestamp && new Date(record.updatedAt) < new Date(filter.timestamp)) return false;
      return record.type === 'learning_feedback' || record.type === 'learning_correction';
    });
  }

  async updateRecord(id, updates) { return this.manager.updateMemory(id, updates); }
  async deleteRecord(id) { return this.manager.deleteMemory(id); }
  async listRecords() {
    const records = await this.retrieveRecords();
    return records.map(record => ({ id: record.memoryId, type: record.type, timestamp: record.updatedAt, source: record.source }));
  }
}
export const learningEngine = new LearningEngine();
