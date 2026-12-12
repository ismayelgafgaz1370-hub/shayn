// Shayn Local Knowledge Circuit
// Connects the local generative core to Shayn's knowledge cores.
// Intentionally excludes Core #1 and the independent web-search engine.
import { shaynUniversalKnowledgeCore } from './shaynUniversalKnowledgeCore.js?v=321';
import { shayn98KnowledgeCore } from './shayn98KnowledgeCore.js?v=285';
import { shaynKnowledgeRetrievalCore } from './shaynKnowledgeRetrievalCore.js?v=370';
import { shaynAIKnowledgeIngestionCore } from './shaynAIKnowledgeIngestionCore.js?v=284';

const clean = v => String(v ?? '').normalize('NFKC').trim();

export const shaynLocalKnowledgeCircuit = {
  id: 'shayn-local-knowledge-circuit',
  version: 2,
  excluded: ['shayn-core-1', 'shayn-independent-search-core'],
  cores: {
    universal: shaynUniversalKnowledgeCore,
    quality98: shayn98KnowledgeCore,
    retrieval: shaynKnowledgeRetrievalCore,
    aiKnowledge: shaynAIKnowledgeIngestionCore
  },
  async buildContext(query, options = {}) {
    const q = clean(query);
    if (!q) return { query: '', context: '', sources: [], diagnostics: [], connected: Object.keys(this.cores) };
    const universalPolicy = shaynUniversalKnowledgeCore.buildPolicy(q, [], { fresh: false });
    const qualityPolicy = shayn98KnowledgeCore.buildKnowledgePolicy(q, []);
    const diagnostics = [];
    let retrieval = { results: [], sources: [] };
    let aiContext = '';
    const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    // آفلاین، فقط سیاست‌ها و دانش از قبل موجود در خود هسته محلی استفاده می‌شود؛
    // مسیرهای شبکه‌ای دانش عمداً اجرا نمی‌شوند تا چت محلی معطل اینترنت نماند.
    if (!online) {
      const context = [
        'مدار دانش محلی شاین:',
        'حالت آفلاین: فقط هسته‌های دانش داخلی و سیاست‌های محلی فعال‌اند.',
        'هسته شماره یک و موتور جست‌وجوی مستقل عمداً در این مدار نیستند.',
        'حوزه‌های مرتبط: ' + (universalPolicy.domains || []).join('، '),
        'سیاست کیفیت: ' + (qualityPolicy.rules || []).slice(0, 5).join(' | ')
      ].filter(Boolean).join('\n\n');
      return { query: q, context: context.slice(0, 12000), sources: [], diagnostics: [{ core: 'local-knowledge-circuit', status: 'offline-local-only' }], connected: Object.keys(this.cores) };
    }
    try {
      retrieval = await shaynKnowledgeRetrievalCore.search(q, { limit: Math.min(6, Math.max(3, Number(options.retrievalLimit || 5))) });
      diagnostics.push({ core: 'knowledge-retrieval', status: retrieval.ok ? 'success' : 'empty', count: retrieval.results?.length || 0 });
    } catch (error) {
      diagnostics.push({ core: 'knowledge-retrieval', status: 'failed', error: error?.message || String(error) });
    }
    try {
      if (options.includeAIKnowledge !== false) {
        aiContext = await shaynAIKnowledgeIngestionCore.buildContext(q, { maxFamilies: 1 });
        diagnostics.push({ core: 'ai-knowledge-ingestion', status: aiContext ? 'success' : 'empty' });
      }
    } catch (error) {
      diagnostics.push({ core: 'ai-knowledge-ingestion', status: 'failed', error: error?.message || String(error) });
    }
    const evidence = (retrieval.results || []).slice(0, 5).map((r, i) =>
      '[' + (i + 1) + '] ' + clean(r.title) + '\n' + clean(r.excerpt || r.description) + '\nمنبع: ' + clean(r.source)
    ).join('\n\n');
    const context = [
      'مدار دانش محلی شاین:',
      'هسته‌های متصل: هسته دانش جامع، هسته دانش ۹۸، بازیابی دانش، هسته ورود دانش هوش مصنوعی.',
      'هسته شماره یک و موتور جست‌وجوی مستقل عمداً در این مدار نیستند.',
      'حوزه‌های مرتبط: ' + (universalPolicy.domains || []).join('، '),
      'سیاست کیفیت: ' + (qualityPolicy.rules || []).slice(0, 5).join(' | '),
      evidence ? 'شواهد بازیابی‌شده:\n' + evidence : '',
      aiContext ? 'زمینه دانش هوش مصنوعی:\n' + aiContext.slice(0, 5000) : ''
    ].filter(Boolean).join('\n\n');
    return { query: q, context: context.slice(0, 12000), sources: retrieval.results || [], diagnostics, connected: Object.keys(this.cores) };
  },
  status() {
    return { id: this.id, version: this.version, connected: Object.keys(this.cores), excluded: this.excluded };
  }
};
if (typeof window !== 'undefined') window.shaynLocalKnowledgeCircuit = shaynLocalKnowledgeCircuit;
