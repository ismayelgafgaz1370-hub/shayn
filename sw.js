const CACHE_NAME = 'shayn-shell-v168';
const SHELL = [
  '/',
  '/index.html?v=168',
  '/styles.css?v=168',
  '/js/app.js?v=168',
  '/js/colloquialUnderstanding.js?v=168',
  '/js/shaynCoreServices.js?v=168',
  '/js/memoryManager.js?v=168',
  '/js/learningEngine.js?v=168',
  '/js/localIntelligenceCore.js?v=168',
  '/js/offlineCore.js?v=168',
  '/js/coreManager.js?v=168',
  '/js/llmRouter.js?v=168',
  '/js/intentRouter.js?v=168',
  '/js/proxyPool.js?v=168',
  '/proxy/shaynPrivacyProxyWorker.js?v=168',
  '/js/hybridBridge.js?v=168',
  '/js/voiceAgent.js?v=168',
  '/js/visionAgent.js?v=168',
  '/js/multiAgentOrchestrator.js?v=168',
  '/js/accessManager.js?v=168',
  '/js/securityGuard.js?v=168',
  '/js/userApprovalCenter.js?v=168',
  '/js/emergencyStop.js?v=168',
  '/js/activityMonitor.js?v=168',
  '/js/retryFallbackEngine.js?v=168',
  '/js/liveKitVoiceAgent.js?v=168',
  '/js/walletSecurity.js?v=168'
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
        cache.put('/index.html?v=168', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=168')) || Response.error();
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
