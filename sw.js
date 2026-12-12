const BUILD_VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE_NAME = 'shayn-shell-v' + BUILD_VERSION;
const STABLE_CACHE = 'shayn-stable-v' + BUILD_VERSION;
const CONTROL_CACHE = 'shayn-recovery-control-v1';
const BASE = new URL('./', self.location);
const cacheUrl = (file) => {
  const url = new URL(file, BASE);
  url.searchParams.set('v', BUILD_VERSION);
  return url.href;
};

const SHELL_FILES = [
  'index.html',
  'styles.css',
  'js/app.js',
  'js/interfaceInputCore.js',
  'js/voicePipeline.js',
  'js/colloquialUnderstanding.js',
  'js/shaynCoreServices.js',
  'js/memoryManager.js',
  'js/shaynPracticalKnowledge.js',
  'js/shayn90Knowledge.js',
  'js/shaynAdvancedReasoningKnowledge.js',
  'js/shaynSpiderArchitecture.js','js/shaynFrontierCapabilityLayer.js','js/shayn98KnowledgeCore.js','js/shayn98ReasoningCore.js','js/shaynCognitiveOrchestrator.js','js/shaynKnowledgeRetrievalCore.js','js/shaynAIKnowledgeRegistry.js','js/shaynAIKnowledgeIngestionCore.js',
  'js/shaynBenchmark.js','js/shaynOccupationalKnowledge.js',
  'js/learningEngine.js',
  'js/localIntelligenceCore.js',
  'js/shaynLocalChatCore.js',
  'js/shaynLocalChatWorker.js',
  'js/offlineCore.js',
  'js/coreManager.js',
  'js/llmRouter.js',
  'js/intentRouter.js',
  'js/proxyPool.js',
  'proxy/shaynPrivacyProxyWorker.js',
  'js/hybridBridge.js',
  'js/voiceAgent.js',
  'js/visionAgent.js',
  'js/multiAgentOrchestrator.js',
  'js/accessManager.js',
  'js/securityGuard.js',
  'js/userApprovalCenter.js',
  'js/emergencyStop.js',
  'js/activityMonitor.js',
  'js/retryFallbackEngine.js',
  'js/liveKitVoiceAgent.js',
  'js/walletSecurity.js',
  'js/recoveryManager.js',
  'js/codeRepository.js',
  'js/selfModifier.js'
];
const SHELL = SHELL_FILES.map(cacheUrl);
const INDEX_URL = cacheUrl('index.html');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(SHELL.map(url => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key =>
      (key.startsWith('shayn-shell-') && key !== CACHE_NAME) ||
      (key.startsWith('shayn-stable-') && key !== STABLE_CACHE)
    ).map(key => caches.delete(key)));
    const current = await caches.open(CACHE_NAME);
    const stable = await caches.open(STABLE_CACHE);
    await caches.delete(STABLE_CACHE);
    const freshStable = await caches.open(STABLE_CACHE);
    const requests = await current.keys();
    await Promise.all(requests.map(async request => {
      const response = await current.match(request);
      if (response) await freshStable.put(request, response.clone());
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'SHAYN_ROLLBACK_TO_STABLE') {
    event.waitUntil((async () => {
      const control = await caches.open(CONTROL_CACHE);
      await control.put(new Request('https://shayn.local/recovery-mode'), new Response('1'));
      self.rollbackMode = true;
    })());
  }
  if (event.data?.type === 'SHAYN_APPLY_CODE') {
    event.waitUntil((async () => {
      try {
        const path = String(event.data.path || '');
        const content = String(event.data.content || '');
        if (!path || !content) throw new Error('invalid code payload');
        const cache = await caches.open(CACHE_NAME);
        await cache.put(new Request(cacheUrl(path)), new Response(content, {
          headers: { 'Content-Type': path.endsWith('.html') ? 'text/html; charset=utf-8' : path.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }
        }));
        event.ports?.[0]?.postMessage({ok:true});
      } catch (e) {
        event.ports?.[0]?.postMessage({ok:false, error:String(e?.message || e)});
      }
    })());
  }
    if (event.data?.type === 'SHAYN_CLEAR_ROLLBACK') {
    event.waitUntil((async () => {
      const control = await caches.open(CONTROL_CACHE);
      await control.delete(new Request('https://shayn.local/recovery-mode'));
      self.rollbackMode = false;
    })());
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('.', BASE).pathname)) return;

  if (url.searchParams.has('v') && url.pathname.endsWith('/js/shaynIndependentSearchCore.js')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache:'no-store'});
        if (!response.ok) return response;
        let source = await response.text();
        // Search reliability patch: public news/search gateways were being given only
        // ~2.5s, which is too short for live RSS aggregation on mobile networks.
        // Keep the existing independent-search architecture, but give its public
        // fallback gateways enough time and prefer HTTPS when building the Jina URL.
        source = source
          .replace("u=>'https://r.jina.ai/http://'+String(u).replace(/^https?:\\/\\//i,'')",
                   "u=>'https://r.jina.ai/https://'+String(u).replace(/^https?:\\/\\//i,'')")
          .replace("Math.min(timeoutMs,3500)", "Math.min(timeoutMs,6000)")
          .replace("Math.min(timeoutMs,2500)", "Math.min(timeoutMs,9000)");
        return new Response(source, {
          status: response.status,
          statusText: response.statusText,
          headers: new Headers(response.headers)
        });
      } catch (_) {
        return fetch(request, {cache:'no-store'});
      }
    })());
    return;
  }

  if (url.searchParams.has('v')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache:'no-store'});
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match(request)) || Response.error();
      }
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const control = await caches.open(CONTROL_CACHE);
      const rollback = self.rollbackMode || !!(await control.match(new Request('https://shayn.local/recovery-mode')));
      if (rollback) {
        const stable = await caches.open(STABLE_CACHE);
        return (await stable.match(request)) || (await stable.match(INDEX_URL)) || (await caches.match(request)) || Response.error();
      }
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(INDEX_URL, response.clone()).catch(() => {});
        }
        return response;
      } catch (_) {
        return (await caches.match(request)) || (await caches.match(INDEX_URL)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const control = await caches.open(CONTROL_CACHE);
    const rollback = self.rollbackMode || !!(await control.match(new Request('https://shayn.local/recovery-mode')));
    if (rollback) {
      const stable = await caches.open(STABLE_CACHE);
      return (await stable.match(request)) || (await caches.match(request)) || Response.error();
    }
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
