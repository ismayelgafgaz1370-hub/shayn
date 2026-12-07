const CACHE_NAME = 'shayn-shell-v163';
const SHELL = [
  '/',
  '/index.html?v=161',
  '/styles.css?v=161',
  '/js/app.js?v=161',
  '/js/colloquialUnderstanding.js?v=161',
  '/js/shaynCoreServices.js?v=161',
  '/js/memoryManager.js?v=161',
  '/js/learningEngine.js?v=161',
  '/js/localIntelligenceCore.js?v=161',
  '/js/offlineCore.js?v=161',
  '/js/coreManager.js?v=161',
  '/js/llmRouter.js?v=161',
  '/js/intentRouter.js?v=161',
  '/js/proxyPool.js?v=161',
  '/proxy/shaynPrivacyProxyWorker.js?v=161',
  '/js/hybridBridge.js?v=161',
  '/js/voiceAgent.js?v=161',
  '/js/visionAgent.js?v=161',
  '/js/multiAgentOrchestrator.js?v=161',
  '/js/accessManager.js?v=161',
  '/js/securityGuard.js?v=161',
  '/js/userApprovalCenter.js?v=161',
  '/js/emergencyStop.js?v=161',
  '/js/activityMonitor.js?v=161',
  '/js/retryFallbackEngine.js?v=161',
  '/js/liveKitVoiceAgent.js?v=161',
  '/js/walletSecurity.js?v=161'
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
        cache.put('/index.html?v=161', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=161')) || Response.error();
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
