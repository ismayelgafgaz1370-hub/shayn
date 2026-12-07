const CACHE_NAME = 'shayn-shell-v159';
const SHELL = [
  '/',
  '/index.html?v=159',
  '/styles.css?v=159',
  '/js/app.js?v=159',
  '/js/colloquialUnderstanding.js?v=159',
  '/js/shaynCoreServices.js?v=159',
  '/js/memoryManager.js?v=159',
  '/js/learningEngine.js?v=159',
  '/js/localIntelligenceCore.js?v=159',
  '/js/offlineCore.js?v=159',
  '/js/coreManager.js?v=159',
  '/js/llmRouter.js?v=159',
  '/js/intentRouter.js?v=159',
  '/js/proxyPool.js?v=159',
  '/proxy/shaynPrivacyProxyWorker.js?v=159',
  '/js/hybridBridge.js?v=159',
  '/js/voiceAgent.js?v=159',
  '/js/visionAgent.js?v=159',
  '/js/multiAgentOrchestrator.js?v=159',
  '/js/accessManager.js?v=159',
  '/js/securityGuard.js?v=159',
  '/js/userApprovalCenter.js?v=159',
  '/js/emergencyStop.js?v=159',
  '/js/activityMonitor.js?v=159',
  '/js/retryFallbackEngine.js?v=159',
  '/js/liveKitVoiceAgent.js?v=159',
  '/js/walletSecurity.js?v=159'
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
        cache.put('/index.html?v=159', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=159')) || Response.error();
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
