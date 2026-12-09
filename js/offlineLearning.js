// Shayn Offline Learning: safe, local retrieval of useful online conversation examples.
// This stores reusable Q/A examples on this device; it does not train model weights.
import { memoryManager } from './memoryManager.js?v=301';

const ENABLE_KEY = 'shayn.offline_learning.enabled';
const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ')
  .replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ').trim();

export class ShaynOfflineLearning {
  constructor(manager = memoryManager) { this.manager = manager; }
  enabled() {
    try { return localStorage.getItem(ENABLE_KEY) !== '0'; } catch (_) { return true; }
  }
  setEnabled(value) {
    try { localStorage.setItem(ENABLE_KEY, value ? '1' : '0'); } catch (_) {}
    return this.enabled();
  }
  async capture(question, answer, meta = {}) {
    if (!this.enabled()) return { success:false, skipped:'disabled' };
    const q = String(question || '').trim().slice(0, 3000);
    const a = String(answer || '').trim().slice(0, 5000);
    if (q.length < 3 || a.length < 8 || this.manager._isSensitive(q) || this.manager._isSensitive(a)) {
      return { success:false, skipped:'sensitive_or_short' };
    }
    if (/^(?:خطا|متأسفم، خطا|موتورهای آنلاین شاین موفق|جست‌وجوی اینترنت فعلاً)/i.test(a)) {
      return { success:false, skipped:'non_answer' };
    }
    const key = 'offline_example:' + normalize(q).slice(0, 120);
    return this.manager.saveMemory(key, {
      question:q, answer:a, learnedFrom:'online_conversation',
      quality:'unverified_retrieval_example',
      savedAt:new Date().toISOString(),
      intent:String(meta.intent || 'general').slice(0,60)
    }, 'offline_example', 'local_learning', 2);
  }
  async answer(question) {
    if (!this.enabled()) return null;
    const q = normalize(question);
    if (q.length < 4 || this.manager._isSensitive(question)) return null;
    const result = await this.manager.searchMemory(question, 'offline_example', null, 40);
    const terms = q.split(' ').filter(x => x.length > 1);
    let best = null;
    for (const record of result.results || []) {
      const saved = record.value || {};
      const savedQ = normalize(saved.question || '');
      if (!savedQ || !saved.answer) continue;
      if (savedQ === q) return { answer:saved.answer, confidence:1, question:saved.question };
      const savedTerms = new Set(savedQ.split(' ').filter(x => x.length > 1));
      const overlap = terms.length ? terms.filter(x => savedTerms.has(x)).length / Math.max(terms.length, savedTerms.size) : 0;
      if (!best || overlap > best.confidence) best = { answer:saved.answer, confidence:overlap, question:saved.question };
    }
    return best && best.confidence >= 0.82 ? best : null;
  }
  async status() {
    const records = await this.manager.listMemories('offline_example', 5000);
    return { enabled:this.enabled(), storedExamples:records.memories.length, backend:records.backend || this.manager.backend, trainsModelWeights:false };
  }
}
export const shaynOfflineLearning = new ShaynOfflineLearning();
if (typeof window !== 'undefined') {
  window.ShaynOfflineLearning = {
    setEnabled:value=>shaynOfflineLearning.setEnabled(value),
    status:()=>shaynOfflineLearning.status()
  };
}
