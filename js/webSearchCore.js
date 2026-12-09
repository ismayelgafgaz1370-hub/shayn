// Shayn Online Web Search Core — live evidence retrieval owned by Shayn Core.
// This module searches the internet; it never invents results and never performs external side effects.
const TAVILY_KEY_NAMES = ['shayn.tavily_api_key', 'shayn.tavily_api_key'];

function readKey() {
  try {
    for (const name of TAVILY_KEY_NAMES) {
      const direct = localStorage.getItem(name);
      if (direct && direct.trim()) return direct.trim();
      const alt = localStorage.getItem('shayn.api_key.' + name.replace(/^shayn\./, ''));
      if (alt && alt.trim()) return alt.trim();
    }
  } catch (_) {}
  return '';
}

async function tavilySearch(query, maxResults = 6) {
  const apiKey = readKey();
  if (!apiKey) return { ok: false, provider: 'tavily', reason: 'کلید Tavily تنظیم نشده است.', results: [] };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify({ api_key: apiKey, query: String(query || '').trim(), search_depth: 'advanced', topic: 'general', max_results: Math.max(3, Math.min(10, Number(maxResults) || 6)), include_answer: false, include_raw_content: false })
    });
    let body = null;
    try { body = await response.json(); } catch (_) {}
    if (!response.ok) {
      const error = new Error(body?.detail || body?.error || ('HTTP ' + response.status));
      error.status = response.status;
      throw error;
    }
    const results = Array.isArray(body?.results) ? body.results.map((item, index) => ({
      rank: index + 1,
      title: String(item?.title || '').slice(0, 300),
      url: String(item?.url || '').slice(0, 1000),
      content: String(item?.content || '').slice(0, 1800),
      score: Number(item?.score || 0) || null,
      source: 'Tavily'
    })).filter(x => x.title || x.content || x.url) : [];
    return { ok: true, provider: 'tavily', results, query: String(query || '').trim(), searchedAt: new Date().toISOString() };
  } catch (error) {
    return { ok: false, provider: 'tavily', reason: error?.name === 'AbortError' ? 'زمان جست‌وجوی وب تمام شد.' : (error?.message || String(error)), status: Number(error?.status || 0) || null, results: [] };
  } finally { clearTimeout(timer); }
}

export class ShaynWebSearchCore {
  constructor() { this.version = '1.0.0'; this.lastSearch = null; }
  async search(query, options = {}) {
    const result = await tavilySearch(query, options.maxResults || 6);
    this.lastSearch = result;
    return result;
  }
  status() { return { version: this.version, online: navigator.onLine !== false, provider: 'Tavily', configured: !!readKey(), lastSearch: this.lastSearch }; }
}
export const shaynWebSearch = new ShaynWebSearchCore();
if (typeof window !== 'undefined') window.shaynWebSearch = { search: (q,o) => shaynWebSearch.search(q,o), status: () => shaynWebSearch.status() };
