const CACHE_NAME = 'shayn-shell-v158';
const SHELL = [
  '/',
  '/index.html?v=158',
  '/styles.css?v=158',
  '/js/app.js?v=158',
  '/js/colloquialUnderstanding.js?v=158',
  '/js/shaynCoreServices.js?v=158',
  '/js/memoryManager.js?v=158',
  '/js/learningEngine.js?v=158',
  '/js/localIntelligenceCore.js?v=158',
  '/js/offlineCore.js?v=158',
  '/js/coreManager.js?v=158',
  '/js/llmRouter.js?v=158',
  '/js/intentRouter.js?v=158',
  '/js/proxyPool.js?v=158',
  '/proxy/shaynPrivacyProxyWorker.js?v=158',
  '/js/hybridBridge.js?v=158',
  '/js/voiceAgent.js?v=158',
  '/js/visionAgent.js?v=158',
  '/js/multiAgentOrchestrator.js?v=158',
  '/js/accessManager.js?v=158',
  '/js/securityGuard.js?v=158',
  '/js/userApprovalCenter.js?v=158',
  '/js/emergencyStop.js?v=158',
  '/js/activityMonitor.js?v=158',
  '/js/retryFallbackEngine.js?v=158',
  '/js/liveKitVoiceAgent.js?v=158'
];

self.addEventListener('install', event => {
  self.skipWaiting();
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

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cache = await caches.open(CACHE_NAME);
        cache.put('/index.html?v=158', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=158')) || Response.error();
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
