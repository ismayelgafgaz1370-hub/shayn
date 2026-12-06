const CACHE_NAME = 'shayn-shell-v104';

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
const SHELL = [
  '/',
  '/index.html?v=104',
  '/styles.css?v=104',
  '/js/app.js?v=104',
  '/js/colloquialUnderstanding.js?v=104',
  '/js/shaynCoreServices.js?v=104',
  '/js/memoryManager.js?v=104',
  '/js/learningEngine.js?v=104',
  '/js/localIntelligenceCore.js?v=104',
  '/js/offlineCore.js?v=104',
  '/js/coreManager.js?v=104',
  '/js/llmRouter.js?v=104',
  '/js/proxyPool.js?v=104',
  '/proxy/shaynPrivacyProxyWorker.js?v=104',
  '/js/hybridBridge.js?v=104',
  '/js/voiceAgent.js?v=104',
  '/js/visionAgent.js?v=104',
  '/js/liveKitVoiceAgent.js?v=104'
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
        cache.put('/index.html?v=104', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=104')) || Response.error();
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
