const CACHE_NAME = 'shayn-shell-v160';
const SHELL = [
  '/',
  '/index.html?v=160',
  '/styles.css?v=160',
  '/js/app.js?v=160',
  '/js/colloquialUnderstanding.js?v=160',
  '/js/shaynCoreServices.js?v=160',
  '/js/memoryManager.js?v=160',
  '/js/learningEngine.js?v=160',
  '/js/localIntelligenceCore.js?v=160',
  '/js/offlineCore.js?v=160',
  '/js/coreManager.js?v=160',
  '/js/llmRouter.js?v=160',
  '/js/intentRouter.js?v=160',
  '/js/proxyPool.js?v=160',
  '/proxy/shaynPrivacyProxyWorker.js?v=160',
  '/js/hybridBridge.js?v=160',
  '/js/voiceAgent.js?v=160',
  '/js/visionAgent.js?v=160',
  '/js/multiAgentOrchestrator.js?v=160',
  '/js/accessManager.js?v=160',
  '/js/securityGuard.js?v=160',
  '/js/userApprovalCenter.js?v=160',
  '/js/emergencyStop.js?v=160',
  '/js/activityMonitor.js?v=160',
  '/js/retryFallbackEngine.js?v=160',
  '/js/liveKitVoiceAgent.js?v=160',
  '/js/walletSecurity.js?v=160'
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
        cache.put('/index.html?v=160', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=160')) || Response.error();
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
