const CACHE_NAME = 'shayn-shell-v150';
const SHELL = [
  '/',
  '/index.html?v=150',
  '/styles.css?v=150',
  '/js/app.js?v=150',
  '/js/colloquialUnderstanding.js?v=150',
  '/js/shaynCoreServices.js?v=150',
  '/js/memoryManager.js?v=150',
  '/js/learningEngine.js?v=150',
  '/js/localIntelligenceCore.js?v=150',
  '/js/offlineCore.js?v=150',
  '/js/coreManager.js?v=150',
  '/js/llmRouter.js?v=150',
  '/js/intentRouter.js?v=150',
  '/js/proxyPool.js?v=150',
  '/proxy/shaynPrivacyProxyWorker.js?v=150',
  '/js/hybridBridge.js?v=150',
  '/js/voiceAgent.js?v=150',
  '/js/visionAgent.js?v=150',
  '/js/liveKitVoiceAgent.js?v=150'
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
        cache.put('/index.html?v=150', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=150')) || Response.error();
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
