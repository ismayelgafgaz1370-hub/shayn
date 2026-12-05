const POOL_KEY = 'shayn.proxy_pool.v1';
const PUBLIC_KEY = 'shayn.public_proxy_pool.v1';
const MAX_POOL = 1000;
const FAIL_LIMIT = 3;
const SOURCE_REFRESH_MS = 10 * 60 * 1000;

const SOURCES = [
  {
    id: 'hproxy',
    label: 'HProxy',
    url: 'https://hproxy.com/api/proxy-list?format=json&protocol=http,https&limit=1000'
  },
  {
    id: 'proxyscrape',
    label: 'ProxyScrape',
    url: 'https://cdn.jsdelivr.net/gh/proxyscrape/free-proxy-list@main/proxies/all/data.json'
  },
  {
    id: 'dahono',
    label: 'Dahono',
    url: 'https://raw.githubusercontent.com/Dahono-com/free-proxy-list/main/proxies/all.txt'
  },
  {
    id: 'proxifly',
    label: 'Proxifly',
    url: 'https://cdn.jsdelivr.net/gh/proxifly/free-proxy-list@main/proxies/all/data.txt'
  }
];

function readPool() {
  try {
    const value = JSON.parse(localStorage.getItem(POOL_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => item && item.url) : [];
  } catch (_) { return []; }
}
function writePool(pool) {
  localStorage.setItem(POOL_KEY, JSON.stringify(dedupe(pool).slice(0, MAX_POOL)));
}
function readPublicPool() {
  try {
    const value = JSON.parse(localStorage.getItem(PUBLIC_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => item && item.proxy) : [];
  } catch (_) { return []; }
}
function writePublicPool(pool) {
  localStorage.setItem(PUBLIC_KEY, JSON.stringify(dedupePublic(pool).slice(0, MAX_POOL)));
}
function normalizeUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (!/^https?:$/.test(url.protocol)) return '';
    url.hash = '';
    return url.toString().replace(/\/$/, '');
  } catch (_) { return ''; }
}
function normalizeProxy(value) {
  const raw = String(value || '').trim().replace(/^['"]|['"]$/g, '');
  if (!raw) return '';
  const match = raw.match(/^(?:(https?):\/\/)?([^\s/:]+):(\d{1,5})$/i);
  if (!match) return '';
  const protocol = (match[1] || 'http').toLowerCase();
  const port = Number(match[3]);
  if (port < 1 || port > 65535) return '';
  return protocol + '://' + match[2] + ':' + port;
}
function dedupe(pool) {
  const map = new Map();
  pool.forEach(item => {
    const url = normalizeUrl(item.url);
    if (url) map.set(url, { ...item, url });
  });
  return [...map.values()];
}
function dedupePublic(pool) {
  const map = new Map();
  pool.forEach(item => {
    const proxy = normalizeProxy(item.proxy);
    if (proxy) map.set(proxy, { ...item, proxy });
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
function parseSourceData(source, data) {
  if (Array.isArray(data)) {
    return data.map(item => {
      if (typeof item === 'string') return item;
      if (item?.ip && item?.port) return (item.protocol || item.protocols?.[0] || 'http') + '://' + item.ip + ':' + item.port;
      return '';
    });
  }
  return String(data || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}
async function syncSource(source) {
  try {
    const response = await fetch(source.url, { method: 'GET', cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const type = response.headers.get('content-type') || '';
    const data = type.includes('json') ? await response.json() : await response.text();
    const proxies = parseSourceData(source, data).map(normalizeProxy).filter(Boolean);
    return { source: source.id, label: source.label, proxies };
  } catch (error) {
    return { source: source.id, label: source.label, proxies: [], error: error?.message || String(error) };
  }
}

export const shaynProxyPool = {
  MAX_POOL,
  SOURCES,
  async add(urls) {
    const incoming = Array.isArray(urls) ? urls : String(urls || '').split(/\s+/);
    const pool = dedupe([...readPool(), ...incoming.map(url => ({ url: normalizeUrl(url), failures: 0, successes: 0, latency: null, lastChecked: 0 }))]);
    writePool(pool);
    return pool;
  },
  list() { return readPool().sort((a,b) => (a.latency ?? 999999) - (b.latency ?? 999999)); },
  clear() { localStorage.removeItem(POOL_KEY); },
  publicList() { return readPublicPool().sort((a,b) => (a.latency ?? 999999) - (b.latency ?? 999999)); },
  async syncSources() {
    const results = await Promise.all(SOURCES.map(syncSource));
    const incoming = results.flatMap(result => result.proxies.map(proxy => ({
      proxy,
      source: result.source,
      sourceLabel: result.label,
      failures: 0,
      healthy: true,
      lastChecked: Date.now()
    })));
    const merged = dedupePublic([...readPublicPool(), ...incoming]);
    writePublicPool(merged);
    return {
      sources: results,
      total: Math.min(merged.length, MAX_POOL),
      fetched: incoming.length
    };
  },
  clearPublic() { localStorage.removeItem(PUBLIC_KEY); },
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

shaynProxyPool.syncSources().catch(() => {});
setInterval(() => {
  shaynProxyPool.syncSources().catch(() => {});
}, SOURCE_REFRESH_MS);
