const CACHE_NAME = 'shayn-shell-v92';
const SHELL = [
  '/',
  '/index.html?v=92',
  '/styles.css?v=92',
  '/js/app.js?v=92',
  '/js/colloquialUnderstanding.js?v=92',
  '/js/shaynCoreServices.js?v=92',
  '/js/memoryManager.js?v=92',
  '/js/learningEngine.js?v=92',
  '/js/localIntelligenceCore.js?v=92',
  '/js/offlineCore.js?v=92',
  '/js/coreManager.js?v=92',
  '/js/llmRouter.js?v=92',
  '/js/proxyPool.js?v=92',
  '/proxy/shaynPrivacyProxyWorker.js?v=92',
  '/js/hybridBridge.js?v=92',
  '/js/voiceAgent.js?v=92',
  '/js/visionAgent.js?v=92',
  '/js/liveKitVoiceAgent.js?v=92'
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
        cache.put('/index.html?v=92', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await caches.match('/index.html?v=92')) || Response.error();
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
