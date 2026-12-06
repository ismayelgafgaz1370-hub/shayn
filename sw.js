const CACHE_NAME = 'shayn-shell-v127';

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
const SHELL = [
  '/',
  '/index.html?v=127',
  '/styles.css?v=127',
  '/js/app.js?v=127',
  '/js/colloquialUnderstanding.js?v=127',
  '/js/shaynCoreServices.js?v=127',
  '/js/memoryManager.js?v=127',
  '/js/learningEngine.js?v=127',
  '/js/localIntelligenceCore.js?v=127',
  '/js/offlineCore.js?v=127',
  '/js/coreManager.js?v=127',
  '/js/llmRouter.js?v=127',
  '/js/proxyPool.js?v=127',
  '/proxy/shaynPrivacyProxyWorker.js?v=127',
  '/js/hybridBridge.js?v=127',
  '/js/voiceAgent.js?v=127',
  '/js/visionAgent.js?v=127',
  '/js/liveKitVoiceAgent.js?v=127'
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
        const response = await fetch(new Request(request, { cache: 'no-store' }));
        const cache = await caches.open(CACHE_NAME);
        cache.put('/index.html?v=127', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=127')) || Response.error();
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
