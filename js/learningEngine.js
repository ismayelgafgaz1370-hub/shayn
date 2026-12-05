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

  async registerOutcome(outcome = {}) {
    const safe = {
      intent: String(outcome.intent || 'unknown').slice(0, 60),
      success: !!outcome.success,
      attempts: Math.max(1, Number(outcome.attempts) || 1),
      durationMs: Math.max(0, Number(outcome.durationMs) || 0),
      fallbackUsed: !!outcome.fallbackUsed,
      strategy: String(outcome.strategy || '').slice(0, 120),
      errorCategory: String(outcome.errorCategory || '').slice(0, 80)
    };
    const result = await this.manager.saveMemory(
      'outcome:' + safe.intent + ':' + safe.success + ':' + Date.now(),
      safe,
      'learning_outcome', 'shayn_core', safe.success ? 2 : 3
    );
    return result.success ? { success: true, recordId: result.memory.memoryId } : result;
  }

  async getExecutionStrategy(intent = 'unknown') {
    const records = (await this.manager.listMemories('learning_outcome', 1000)).memories
      .filter(record => record.value?.intent === intent);
    const recent = records.slice(-100);
    const successes = recent.filter(record => record.value?.success).length;
    const failures = recent.length - successes;
    const avgAttempts = recent.length
      ? recent.reduce((sum, record) => sum + (Number(record.value?.attempts) || 1), 0) / recent.length
      : 1;
    const strategyStats = new Map();
    recent.forEach(record => {
      const strategy = String(record.value?.strategy || '').trim();
      if (!strategy) return;
      const item = strategyStats.get(strategy) || { strategy, success: 0, total: 0 };
      item.total++;
      if (record.value?.success) item.success++;
      strategyStats.set(strategy, item);
    });
    const preferredStrategies = [...strategyStats.values()]
      .map(x => ({ ...x, successRate: x.success / x.total }))
      .sort((a,b) => (b.successRate - a.successRate) || (b.total - a.total))
      .slice(0, 5);
    return {
      intent,
      samples: recent.length,
      successRate: recent.length ? successes / recent.length : null,
      failureRate: recent.length ? failures / recent.length : null,
      averageAttempts: Number(avgAttempts.toFixed(2)),
      maxAttempts: recent.length && failures > successes ? 8 : 12,
      preferFallback: recent.length >= 3 && failures >= successes,
      preferredStrategies
    };
  }

  async getRelevantCorrections(query = '', limit = 8) {
    const text = String(query || '').toLocaleLowerCase().trim();
    if (!text) return [];
    const tokens = text.split(/\s+/).filter(x => x.length >= 3);
    const result = await this.manager.listMemories('learning_correction', 500);
    return result.memories
      .map(record => {
        const original = String(record.value?.originalText || '');
        const corrected = String(record.value?.correctedText || '');
        const haystack = (original + ' ' + corrected).toLocaleLowerCase();
        const score = tokens.reduce((n, token) => n + (haystack.includes(token) ? 1 : 0), 0);
        return { originalText: original, correctedText: corrected, score, updatedAt: record.updatedAt };
      })
      .filter(x => x.score > 0)
      .sort((a,b) => (b.score - a.score) || String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, limit);
  }

  async detectPatterns() {
    const [feedback, corrections, outcomes] = await Promise.all([
      this.manager.listMemories('learning_feedback', 500),
      this.manager.listMemories('learning_correction', 500),
      this.manager.listMemories('learning_outcome', 500)
    ]);
    return {
      feedbackCount: feedback.memories.length,
      correctionCount: corrections.memories.length,
      outcomeCount: outcomes.memories.length,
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
