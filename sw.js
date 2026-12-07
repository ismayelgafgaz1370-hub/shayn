const CACHE_NAME = 'shayn-shell-v170';
const BASE = new URL('./', self.location);
const cacheUrl = (file) => new URL(file + '?v=170', BASE).href;

const SHELL_FILES = [
  'index.html',
  'styles.css',
  'js/app.js',
  'js/colloquialUnderstanding.js',
  'js/shaynCoreServices.js',
  'js/memoryManager.js',
  'js/learningEngine.js',
  'js/localIntelligenceCore.js',
  'js/offlineCore.js',
  'js/coreManager.js',
  'js/llmRouter.js',
  'js/intentRouter.js',
  'js/proxyPool.js',
  'proxy/shaynPrivacyProxyWorker.js',
  'js/hybridBridge.js',
  'js/voiceAgent.js',
  'js/visionAgent.js',
  'js/multiAgentOrchestrator.js',
  'js/accessManager.js',
  'js/securityGuard.js',
  'js/userApprovalCenter.js',
  'js/emergencyStop.js',
  'js/activityMonitor.js',
  'js/retryFallbackEngine.js',
  'js/liveKitVoiceAgent.js',
  'js/walletSecurity.js'
];
const SHELL = SHELL_FILES.map(cacheUrl);
const INDEX_URL = cacheUrl('index.html');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(SHELL.map(url => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('.', BASE).pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(INDEX_URL, response.clone()).catch(() => {});
        }
        return response;
      } catch (_) {
        return (await caches.match(request)) || (await caches.match(INDEX_URL)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-store' });
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (_) {
      return (await caches.match(request)) || Response.error();
    }
  })());
});
