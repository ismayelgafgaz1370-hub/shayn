const CACHE_NAME = 'shayn-shell-v94';
const SHELL = [
  '/',
  '/index.html?v=93',
  '/styles.css?v=93',
  '/js/app.js?v=93',
  '/js/colloquialUnderstanding.js?v=93',
  '/js/shaynCoreServices.js?v=93',
  '/js/memoryManager.js?v=93',
  '/js/learningEngine.js?v=93',
  '/js/localIntelligenceCore.js?v=93',
  '/js/offlineCore.js?v=93',
  '/js/coreManager.js?v=93',
  '/js/llmRouter.js?v=93',
  '/js/proxyPool.js?v=93',
  '/proxy/shaynPrivacyProxyWorker.js?v=93',
  '/js/hybridBridge.js?v=93',
  '/js/voiceAgent.js?v=93',
  '/js/visionAgent.js?v=93',
  '/js/liveKitVoiceAgent.js?v=93'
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
        cache.put('/index.html?v=93', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=93')) || Response.error();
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
