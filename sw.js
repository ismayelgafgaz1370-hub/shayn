const CACHE_NAME = 'shayn-shell-v101';

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
const SHELL = [
  '/',
  '/index.html?v=101',
  '/styles.css?v=101',
  '/js/app.js?v=101',
  '/js/colloquialUnderstanding.js?v=101',
  '/js/shaynCoreServices.js?v=101',
  '/js/memoryManager.js?v=101',
  '/js/learningEngine.js?v=101',
  '/js/localIntelligenceCore.js?v=101',
  '/js/offlineCore.js?v=101',
  '/js/coreManager.js?v=101',
  '/js/llmRouter.js?v=101',
  '/js/proxyPool.js?v=101',
  '/proxy/shaynPrivacyProxyWorker.js?v=101',
  '/js/hybridBridge.js?v=101',
  '/js/voiceAgent.js?v=101',
  '/js/visionAgent.js?v=101',
  '/js/liveKitVoiceAgent.js?v=101'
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
        cache.put('/index.html?v=101', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=101')) || Response.error();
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
