const POOL_KEY = 'shayn.proxy_pool.v1';
const MAX_POOL = 1000;
const FAIL_LIMIT = 3;

function readPool() {
  try {
    const value = JSON.parse(localStorage.getItem(POOL_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => item && item.url) : [];
  } catch (_) { return []; }
}
function writePool(pool) {
  localStorage.setItem(POOL_KEY, JSON.stringify(pool.slice(0, MAX_POOL)));
}
function normalizeUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (!/^https?:$/.test(url.protocol)) return '';
    url.hash = '';
    return url.toString().replace(/\/$/, '');
  } catch (_) { return ''; }
}
function dedupe(pool) {
  const map = new Map();
  pool.forEach(item => {
    const url = normalizeUrl(item.url);
    if (url) map.set(url, { ...item, url });
  });
  return [...map.values()];
}
async function probe(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();
  try {
    const response = await fetch(normalizeUrl(url) + '/health', {
      method: 'GET', cache: 'no-store', signal: controller.signal
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return { ok: true, latency: Math.round(performance.now() - started) };
  } catch (error) {
    return { ok: false, latency: null, error: error?.message || 'network error' };
  } finally { clearTimeout(timer); }
}

export const shaynProxyPool = {
  MAX_POOL,
  async add(urls) {
    const incoming = Array.isArray(urls) ? urls : String(urls || '').split(/\s+/);
    const pool = dedupe([...readPool(), ...incoming.map(url => ({ url: normalizeUrl(url), failures: 0, successes: 0, latency: null, lastChecked: 0 }))]);
    writePool(pool);
    return pool;
  },
  list() { return readPool().sort((a,b) => (a.latency ?? 999999) - (b.latency ?? 999999)); },
  clear() { localStorage.removeItem(POOL_KEY); },
  async checkAll() {
    const pool = readPool();
    const results = await Promise.all(pool.map(async item => {
      const result = await probe(item.url);
      const next = { ...item, lastChecked: Date.now() };
      if (result.ok) {
        next.failures = 0;
        next.successes = Number(item.successes || 0) + 1;
        next.latency = result.latency;
        next.healthy = true;
      } else {
        next.failures = Number(item.failures || 0) + 1;
        next.healthy = false;
        next.lastError = result.error;
      }
      return next;
    }));
    const alive = results.filter(item => Number(item.failures || 0) < FAIL_LIMIT);
    writePool(alive);
    return alive.sort((a,b) => (a.healthy ? 0 : 1) - (b.healthy ? 0 : 1) || (a.latency ?? 999999) - (b.latency ?? 999999));
  },
  async best() {
    const pool = readPool();
    const healthy = pool.filter(item => item.healthy && item.latency != null);
    if (healthy.length) return healthy.sort((a,b) => a.latency - b.latency)[0];
    const candidates = pool.filter(item => Number(item.failures || 0) < FAIL_LIMIT);
    for (const item of candidates.sort((a,b) => (a.latency ?? 999999) - (b.latency ?? 999999))) {
      const result = await probe(item.url);
      if (result.ok) {
        const updated = { ...item, healthy: true, failures: 0, successes: Number(item.successes || 0) + 1, latency: result.latency, lastChecked: Date.now() };
        writePool(dedupe(readPool().map(x => x.url === item.url ? updated : x)));
        return updated;
      }
      item.failures = Number(item.failures || 0) + 1;
    }
    writePool(readPool().filter(item => Number(item.failures || 0) < FAIL_LIMIT));
    return null;
  },
  async waitForBest(isEnabled = () => true) {
    while (isEnabled()) {
      const best = await this.best();
      if (best) return best;
      await new Promise(resolve => setTimeout(resolve, 2500));
    }
    return null;
  }
};