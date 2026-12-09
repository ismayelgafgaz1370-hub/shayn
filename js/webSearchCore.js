// Shayn Independent Web Search Core
// Search is orchestrated by Shayn itself. No Agent is required.
// Tavily is intentionally NOT used by this core.
const BRAVE_KEY_NAMES = [
  'shayn.brave_api_key',
  'shayn.brave_search_api_key'
];
const PERPLEXITY_KEY_NAME = 'shayn.perplexity_api_key';

// Iranian/Persian sources get a deliberate ranking advantage.
// The engine still keeps high-quality global sources when they are more relevant.
const IRANIAN_TLD_RE = /(^|\.)(?:ir|co\.ir|ac\.ir|gov\.ir|org\.ir|net\.ir|sch\.ir)(?=[:/]|$)/i;
const IRANIAN_DOMAIN_HINTS = [
  '.ir', 'isna.ir', 'irna.ir', 'tasnimnews.com', 'farsnews.ir', 'mehrnews.com',
  'yjc.ir', 'khabaronline.ir', 'tabnak.ir', 'khabarfoori.com', 'tejaratnews.com',
  'eghtesadonline.com', 'donya-e-eqtesad.com', 'digikala.com', 'torob.com',
  'divar.ir', 'snapp.ir', 'shatranj.ir', 'virgool.io'
];

function isIranianSource(item) {
  const url = String(item?.url || '').toLocaleLowerCase();
  const host = url.replace(/^https?:\/\//, '').split('/')[0].split('?')[0];
  return IRANIAN_TLD_RE.test(host) || IRANIAN_DOMAIN_HINTS.some(domain => host === domain || host.endsWith('.' + domain));
}

function iranianSourceBoost(item, query) {
  const q = normalizeQuery(query).toLocaleLowerCase();
  const faQuery = /[\u0600-\u06ff]/.test(q);
  if (!isIranianSource(item)) return 0;
  // Strongest preference for Persian/Iran-specific queries; never enough to hide a
  // highly relevant global result.
  return faQuery || /(?:ایران|ایرانی|تهران|تومان|ریال|دلار|طلا|بورس|خبر|قیمت|نرخ|بازار)/.test(q) ? 0.22 : 0.10;
}

function readStoredKey(names) {
  try {
    for (const name of names) {
      const direct = localStorage.getItem(name);
      if (direct && direct.trim()) return direct.trim();
      const short = name.replace(/^shayn\./, '');
      const alt = localStorage.getItem('shayn.api_key.' + short);
      if (alt && alt.trim()) return alt.trim();
    }
  } catch (_) {}
  return '';
}

function normalizeQuery(value) {
  return String(value || '').normalize('NFKC').replace(/[\u200c\u200d]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
}

function freshnessFor(query) {
  const text = normalizeQuery(query).toLocaleLowerCase();
  if (/(?:الان|لحظه.?ای|فوری|همین الان|امروز|خبر|اخبار|جدیدترین|آخرین|قیمت|نرخ|وضعیت فعلی|در حال حاضر)/.test(text)) return 'pd';
  if (/(?:این هفته|هفته اخیر)/.test(text)) return 'pw';
  if (/(?:این ماه|ماه اخیر)/.test(text)) return 'pm';
  return '';
}

function scoreResult(item, index, query) {
  const text = (String(item?.title || '') + ' ' + String(item?.content || '')).toLocaleLowerCase();
  const terms = normalizeQuery(query).toLocaleLowerCase().split(/\s+/).filter(x => x.length > 2);
  const hits = terms.reduce((n, term) => n + (text.includes(term) ? 1 : 0), 0);
  const sourceScore = Number(item?.score || 0);
  return Math.min(1, sourceScore * 0.55 + Math.min(1, hits / Math.max(3, terms.length)) * 0.23 + Math.max(0, 1 - index * 0.025) * 0.10 + iranianSourceBoost(item, query));
}

function dedupeAndRank(results, query, maxResults) {
  const seen = new Set();
  return results
    .filter(item => item && (item.url || item.title || item.content))
    .filter(item => {
      const key = String(item.url || item.title || item.content).toLocaleLowerCase().replace(/\W+/g, '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((item, index) => ({ ...item, relevance: scoreResult(item, index, query) }))
    .sort((a, b) => Number(b.relevance || 0) - Number(a.relevance || 0))
    .slice(0, Math.max(3, Math.min(20, Number(maxResults) || 8)))
    .map((item, index) => ({ ...item, rank: index + 1 }));
}

async function braveSearch(query, options = {}) {
  const apiKey = readStoredKey(BRAVE_KEY_NAMES);
  if (!apiKey) return { ok: false, provider: 'brave', reason: 'کلید Brave Search تنظیم نشده است.', results: [] };
  const q = normalizeQuery(query);
  if (!q) return { ok: false, provider: 'brave', reason: 'عبارت جست‌وجو خالی است.', results: [] };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(options.timeoutMs) || 12000);
  try {
    const params = new URLSearchParams({
      q,
      count: String(Math.max(5, Math.min(20, Number(options.maxResults) || 10))),
      country: String(options.country || (/^[\u0600-\u06ff]/.test(q) || /(?:ایران|ایرانی|تومان|ریال|تهران|بورس|دلار|طلا)/i.test(q) ? 'IR' : 'ALL')),
      search_lang: String(options.searchLang || (/^[\u0600-\u06ff]/.test(q) ? 'fa' : 'en')),
      ui_lang: String(options.uiLang || 'fa-IR'),
      safesearch: 'moderate',
      spellcheck: 'true',
      text_decorations: 'false',
      extra_snippets: 'true',
      operators: 'true'
    });
    const freshness = options.freshness || freshnessFor(q);
    if (freshness) params.set('freshness', freshness);
    const response = await fetch('https://api.search.brave.com/res/v1/web/search?' + params.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json', 'X-Subscription-Token': apiKey },
      cache: 'no-store',
      signal: controller.signal
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body?.message || body?.error || ('HTTP ' + response.status));
      error.status = response.status;
      throw error;
    }
    const raw = Array.isArray(body?.web?.results) ? body.web.results : [];
    const results = raw.map(item => ({
      title: String(item?.title || '').slice(0, 300),
      url: String(item?.url || '').slice(0, 1000),
      content: [item?.description, ...(Array.isArray(item?.extra_snippets) ? item.extra_snippets : [])].filter(Boolean).join('\n').slice(0, 3000),
      score: Number(item?.relevance_score || 0) || null,
      source: 'Brave Search',
      publishedAt: item?.age || item?.page_age || null
    }));
    return {
      ok: results.length > 0,
      provider: 'brave',
      query: q,
      searchedAt: new Date().toISOString(),
      freshness: freshness || null,
      moreResultsAvailable: !!body?.query?.more_results_available,
      results
    };
  } catch (error) {
    return {
      ok: false,
      provider: 'brave',
      query: q,
      reason: error?.name === 'AbortError' ? 'زمان جست‌وجوی وب تمام شد.' : (error?.message || String(error)),
      status: Number(error?.status || 0) || null,
      results: []
    };
  } finally { clearTimeout(timer); }
}

async function duckDuckGoInstant(query) {
  const q = normalizeQuery(query);
  if (!q) return { ok: false, provider: 'duckduckgo', results: [] };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = 'https://api.duckduckgo.com/?' + new URLSearchParams({
      q, format: 'json', no_html: '1', skip_disambig: '1', no_redirect: '1'
    }).toString();
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error('HTTP ' + response.status), { status: response.status });
    const results = [];
    if (body?.AbstractText || body?.AbstractURL) {
      results.push({ title: String(body?.Heading || 'DuckDuckGo'), url: String(body?.AbstractURL || ''), content: String(body?.AbstractText || '').slice(0, 2500), score: 0.75, source: 'DuckDuckGo' });
    }
    for (const item of Array.isArray(body?.RelatedTopics) ? body.RelatedTopics : []) {
      if (item?.Text || item?.FirstURL) results.push({ title: String(item?.Text || '').slice(0, 220), url: String(item?.FirstURL || ''), content: String(item?.Text || '').slice(0, 1500), score: 0.45, source: 'DuckDuckGo' });
      if (results.length >= 8) break;
    }
    return { ok: results.length > 0, provider: 'duckduckgo', query: q, searchedAt: new Date().toISOString(), results };
  } catch (error) {
    return { ok: false, provider: 'duckduckgo', reason: error?.name === 'AbortError' ? 'زمان جست‌وجوی وب تمام شد.' : (error?.message || String(error)), results: [] };
  } finally { clearTimeout(timer); }
}

async function perplexitySearch(query, maxResults = 6) {
  const apiKey = readStoredKey([PERPLEXITY_KEY_NAME]);
  if (!apiKey) return { ok: false, provider: 'perplexity', results: [] };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify({ model: 'sonar', messages: [{ role: 'user', content: normalizeQuery(query) }], max_tokens: 1200, temperature: 0.1 })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(body?.error?.message || ('HTTP ' + response.status)), { status: response.status });
    const answer = String(body?.choices?.[0]?.message?.content || '').trim();
    const citations = Array.isArray(body?.citations) ? body.citations : [];
    const results = citations.slice(0, Math.max(3, Math.min(10, Number(maxResults) || 6))).map((url, index) => ({
      title: 'منبع جست‌وجوی آنلاین', url: String(url), content: answer.slice(0, 2200), score: 0.55, source: 'Perplexity'
    }));
    if (!results.length && answer) results.push({ title: 'پاسخ جست‌وجوی آنلاین', url: '', content: answer.slice(0, 2200), score: 0.55, source: 'Perplexity' });
    return { ok: !!results.length, provider: 'perplexity', query: normalizeQuery(query), searchedAt: new Date().toISOString(), results };
  } catch (error) {
    return { ok: false, provider: 'perplexity', reason: error?.name === 'AbortError' ? 'زمان جست‌وجوی وب تمام شد.' : (error?.message || String(error)), status: Number(error?.status || 0) || null, results: [] };
  } finally { clearTimeout(timer); }
}

async function loadShaynIndex() {
  const candidates = [
    './data/search-index.json',
    '/shayn/data/search-index.json'
  ];
  let lastReason = 'فهرست وب شاین در دسترس نیست.';
  for (const url of candidates) {
    try {
      const response = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) {
        lastReason = 'فهرست وب شاین HTTP ' + response.status + ' برگرداند.';
        continue;
      }
      const body = await response.json().catch(() => null);
      const items = Array.isArray(body?.items) ? body.items : [];
      if (items.length) return { ok: true, items, updatedAt: body?.updatedAt || null, sourceCount: Number(body?.sourceCount || 0) };
      lastReason = 'فهرست وب شاین هنوز داده‌ای ندارد.';
    } catch (error) {
      lastReason = error?.message || lastReason;
    }
  }
  return { ok: false, items: [], reason: lastReason };
}

function nativeSearch(items, query, maxResults) {
  const q = normalizeQuery(query).toLocaleLowerCase();
  const terms = q.split(/\\s+/).filter(term => term.length > 1);
  const iranFocus = /^[\\u0600-\\u06ff]/.test(q) || /(?:ایران|ایرانی|تومان|ریال|تهران|بورس|دلار|طلا|خبر|نرخ|قیمت|بازار)/i.test(q);
  const scored = items.map((item, index) => {
    const haystack = [
      item?.title, item?.content, item?.description, item?.source, item?.url
    ].map(value => String(value || '').toLocaleLowerCase()).join(' ');
    const hits = terms.reduce((sum, term) => sum + (haystack.includes(term) ? 1 : 0), 0);
    const exact = q && haystack.includes(q) ? 0.35 : 0;
    const sourceBoost = iranFocus && isIranianSource(item) ? 0.18 : 0;
    const recency = item?.publishedAt ? Math.max(0, 0.12 - (Date.now() - Date.parse(item.publishedAt)) / 86400000 * 0.01) : 0;
    const base = Math.min(1, hits / Math.max(1, terms.length)) * 0.55 + exact + sourceBoost + recency;
    return { ...item, relevance: Math.min(1, base), _index: index };
  }).filter(item => item.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance || a._index - b._index)
    .slice(0, Math.max(3, Math.min(20, Number(maxResults) || 8)));
  return scored.map((item, index) => {
    const { _index, ...clean } = item;
    return { ...clean, rank: index + 1, score: clean.relevance };
  });
}

export class ShaynWebSearchCore {
  constructor() {
    this.version = '3.0.0';
    this.lastSearch = null;
    this.mode = 'shayn-native-index';
  }

  async search(query, options = {}) {
    const q = normalizeQuery(query);
    if (!q) return { ok: false, provider: 'shayn-search-core', results: [], reason: 'عبارت جست‌وجو خالی است.' };

    // Shayn now searches its own continuously refreshed web index.
    // Brave, DuckDuckGo and Perplexity remain in this file but stay disconnected.
    const index = await loadShaynIndex();
    const results = index.ok ? nativeSearch(index.items, q, options.maxResults || 8) : [];
    const result = {
      ok: results.length > 0,
      provider: 'shayn-search-core',
      mode: this.mode,
      query: q,
      providers: results.length ? ['Shayn Native Web Index'] : [],
      searchedAt: new Date().toISOString(),
      indexUpdatedAt: index.updatedAt || null,
      indexedSources: index.sourceCount || 0,
      freshness: freshnessFor(q) || null,
      results,
      attempts: {
        shaynNativeIndex: { ok: index.ok, reason: index.reason || null },
        brave: { ok: false, reason: 'مسیر Brave از شاین قطع است.' },
        duckduckgo: { ok: false, reason: 'مسیر DuckDuckGo از شاین قطع است.' },
        perplexityFallback: { ok: false, reason: 'مسیر Perplexity از شاین قطع است.' }
      }
    };
    this.lastSearch = result;
    return result;
  }

  status() {
    return {
      version: this.version,
      mode: this.mode,
      online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
      provider: 'Shayn Native Web Index',
      iranianPriority: true,
      configured: true,
      lastSearch: this.lastSearch
    };
  }
}

export const shaynWebSearch = new ShaynWebSearchCore();
if (typeof window !== 'undefined') {
  window.shaynWebSearch = {
    search: (q, o) => shaynWebSearch.search(q, o),
    status: () => shaynWebSearch.status()
  };
}
