// Shayn dedicated memory + learning cores.
// These are local persistent services; they do not require a cloud LLM.
import { memoryManager } from './memoryManager.js?v=272';
import { learningEngine } from './learningEngine.js?v=278';
import { shaynArchiveMemoryCore, MAX_INLINE } from './shaynArchiveMemoryCore.js?v=278';

const clean = value => String(value ?? '').trim();

export const shaynMemoryCore = {
  id: 'shayn-memory-core',
  async remember(key, value, type = 'personal_knowledge', importance = 4, metadata = {}) {
    const text = clean(value);
    if (!text) return { success: false, error: 'empty_memory' };
    if (text.length > MAX_INLINE) return shaynArchiveMemoryCore.store(key, text, { type, importance, ...metadata });
    return memoryManager.saveMemory(
      'shayn-memory:' + clean(key).slice(0, 180),
      text.slice(0, 50000),
      type,
      'shayn_memory_core',
      importance,
      { ...metadata, core: this.id }
    );
  },
  async retrieve(query, limit = 12) {
    await memoryManager.ready;
    const result = await memoryManager.searchMemory(clean(query), null, null, Math.max(1, Math.min(20, limit)));
    return (result.results || []).slice(0, limit);
  },
  async buildContext(query, limit = 12) {
    const items = await this.retrieve(query, limit);
    return items.map(item => {
      const value = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      return '[حافظه شاین] ' + value.slice(0, 1800);
    }).join('\n');
  }
};

export const shaynLearningCore = {
  id: 'shayn-learning-core',
  async feedback(text) {
    return learningEngine.registerFeedback(clean(text));
  },
  async correction(originalText, correctedText) {
    return learningEngine.registerCorrection(clean(originalText), clean(correctedText));
  },
  async outcome(outcome) {
    return learningEngine.registerOutcome(outcome || {});
  },
  async relevantCorrections(query, limit = 8) {
    return learningEngine.getRelevantCorrections(clean(query), limit);
  },
  async buildContext(query, limit = 8) {
    const corrections = await this.relevantCorrections(query, limit);
    if (!corrections.length) return '';
    return corrections.map(item =>
      '[یادگیری شاین] قبلاً «' + item.originalText.slice(0, 700) +
      '» اصلاح شده به «' + item.correctedText.slice(0, 700) + '».'
    ).join('\n');
  }
};

export const shaynMemoryLearningStatus = () => ({
  memory: shaynMemoryCore.id,
  learning: shaynLearningCore.id,
  persistent: true,
  archive: shaynArchiveMemoryCore.status(),
  backend: memoryManager.backend
});


export { shaynArchiveMemoryCore };
