
/* ========================= Shayn Global Diagnostic System v160 ========================= */
const SHAYN_APP_BUILD = '161';
(() => {
  const KEY = 'shayn.global_diagnostics.v1';
  const MAX = 120;
  const seen = new Map();

  function clean(value, max = 1200) {
    if (value === undefined || value === null) return '';
    return String(value)
      .replace(/Bearer\s+r8_[A-Za-z0-9_-]+/gi, 'Bearer r8_***')
      .replace(/r8_[A-Za-z0-9_-]{8,}/g, 'r8_***')
      .replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***')
      .slice(0, max);
  }

  function stackLocation(stack) {
    const lines = String(stack || '').split('\n').map(x => x.trim()).filter(Boolean);
    const useful = lines.find(x => !/globalDiagnostic|reportShaynError|reportShaynNetworkError|app\.js:/.test(x)) || lines[1] || '';
    const match = useful.match(/(https?:\/\/[^\s)]+):(\d+):(\d+)/);
    return match ? { url: match[1], line: Number(match[2]), column: Number(match[3]) } : { raw: clean(useful, 500) };
  }

  function classify(url = '', operation = '') {
    const u = String(url || '');
    if (/replicate\.com|\/v1\/replicate/i.test(u)) return 'ساخت تصویر / Replicate';
    if (/openai\.com/i.test(u)) return 'OpenAI';
    if (/groq\.com/i.test(u)) return 'Groq';
    if (/googleapis\.com|generativelanguage/i.test(u)) return 'Google/Gemini';
    if (/api\.x\.com|x\.com/i.test(u)) return 'X';
    if (/workers\.dev|\/v1\/chat|\/v1\//i.test(u)) return 'Shayn Worker / API';
    if (/tavily|brave/i.test(u)) return 'جست‌وجوی وب';
    if (/livekit/i.test(u)) return 'مکالمه صوتی';
    return operation || 'ارتباط شبکه';
  }

  function readHistory() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (_) { return []; }
  }

  function save(item) {
    try {
      const history = readHistory();
      history.push(item);
      localStorage.setItem(KEY, JSON.stringify(history.slice(-MAX)));
    } catch (_) {}
  }

  function duplicateKey(item) {
    return [item.kind, item.category, item.message, item.url, item.status].join('|');
  }

  function render(item) {
    const messages = document.querySelector('#messages');
    if (!messages) return;
    document.querySelector('#welcome')?.remove();
    const row = document.createElement('div');
    row.className = 'msg msg--assistant';
    row.dataset.shaynDiagnostic = 'true';
    const bubble = document.createElement('div');
    bubble.className = 'msg__bubble shayn-diagnostic';
    const title = document.createElement('strong');
    title.textContent = '🩺 گزارش مشکل شاین';
    const summary = document.createElement('div');
    summary.className = 'shayn-diagnostic__summary';
    summary.textContent = 'مرحله: ' + item.category + ' — ' + item.message;
    const details = document.createElement('details');
    const summaryEl = document.createElement('summary');
    summaryEl.textContent = 'جزئیات دقیق';
    const pre = document.createElement('pre');
    pre.textContent = [
      'شناسه خطا: ' + item.id,
      'زمان: ' + item.time,
      'بخش: ' + item.category,
      item.operation ? 'عملیات: ' + item.operation : '',
      item.status ? 'HTTP: ' + item.status : '',
      item.url ? 'آدرس: ' + item.url : '',
      item.location?.url ? 'محل کد: ' + item.location.url + ':' + item.location.line + ':' + item.location.column : '',
      item.location?.raw ? 'محل کد: ' + item.location.raw : '',
      'پیام: ' + item.message,
      item.stack ? 'Stack:\n' + item.stack : ''
    ].filter(Boolean).join('\n');
    details.append(summaryEl, pre);
    bubble.append(title, summary, details);
    row.appendChild(bubble);
    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
  }

  window.shaynDiagnostics = {
    report(item) {
      const normalized = {
        id: 'diag_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
        time: new Date().toLocaleString('fa-IR'),
        kind: item.kind || 'error',
        category: clean(item.category || 'بخش نامشخص', 120),
        operation: clean(item.operation || '', 240),
        message: clean(item.message || 'خطای نامشخص'),
        status: item.status ?? '',
        url: clean(item.url || '', 500).replace(/([?&]key=)[^&]+/gi, '$1***'),
        location: item.location || {},
        stack: clean(item.stack || '', 2500)
      };
      const key = duplicateKey(normalized);
      const now = Date.now();
      if (seen.has(key) && now - seen.get(key) < 5000) return normalized.id;
      seen.set(key, now);
      save(normalized);
      try { console.error('[Shayn Diagnostic]', normalized); } catch (_) {}
      render(normalized);
      return normalized.id;
    },
    history() { return readHistory(); },
    clear() { try { localStorage.removeItem(KEY); } catch (_) {} },
    last() { const h = readHistory(); return h[h.length - 1] || null; }
  };

  window.reportShaynError = function(error, context = {}) {
    const err = error instanceof Error ? error : new Error(clean(error));
    return window.shaynDiagnostics.report({
      kind: 'error',
      category: context.category || 'خطای داخلی',
      operation: context.operation || '',
      message: err.message || String(error),
      url: context.url || '',
      status: context.status || '',
      stack: err.stack || '',
      location: context.location || (context.filename ? { url: context.filename, line: Number(context.line || 0), column: Number(context.column || 0) } : {})
    });
  };

  async function diagnoseNetworkReachability(url, context = {}) {
    const target = String(url || '');
    if (!target || !/^https?:\/\//i.test(target)) return;
    const category = context.category || classify(target, context.operation);
    const started = performance.now();
    const isWorker = /workers\\.dev/i.test(target);
    let probeUrl = target;
    try {
      const parsed = new URL(target);
      if (isWorker) probeUrl = parsed.origin + '/health';
      else probeUrl = parsed.origin + '/';
    } catch (_) {}

    try {
      const probe = await nativeFetch(probeUrl, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store'
      });
      const elapsedMs = Math.round(performance.now() - started);
      const opaque = probe.type === 'opaque';
      window.shaynDiagnostics.report({
        kind: 'network-diagnosis',
        category,
        operation: 'تشخیص دسترسی شبکه',
        message: opaque
          ? (isWorker
              ? 'Worker از نظر شبکه قابل دسترسی است؛ مشکل اصلی احتمالاً CORS، مسیر API یا پاسخ خود Worker است.'
              : 'سرویس از نظر شبکه قابل دسترسی است؛ مشکل احتمالاً CORS، احراز هویت، مسیر API یا پاسخ سرویس است.')
          : 'سرویس پاسخ شبکه‌ای داد؛ مشکل در لایه بالاتر از اتصال خام شبکه است.',
        url: probeUrl,
        status: opaque ? 'REACHABLE' : String(probe.status || 'REACHABLE'),
        stack: 'Network probe: ' + elapsedMs + 'ms'
      });
    } catch (probeError) {
      window.shaynDiagnostics.report({
        kind: 'network-diagnosis',
        category,
        operation: 'تشخیص دسترسی شبکه',
        message: isWorker
          ? 'خود Worker قابل دسترسی نیست؛ مشکل قبل از رسیدن درخواست به Worker رخ داده است: ' + (probeError?.message || 'خطای شبکه')
          : 'سرویس از نظر شبکه قابل دسترسی نیست؛ مشکل احتمالاً اینترنت، DNS، مسیریابی یا مسدودشدن اتصال است: ' + (probeError?.message || 'خطای شبکه'),
        url: probeUrl,
        status: 'UNREACHABLE',
        stack: probeError?.stack || ''
      });
    }
  }

  window.reportShaynNetworkError = function(url, context = {}) {
    const id = window.shaynDiagnostics.report({
      kind: 'network',
      category: context.category || classify(url, context.operation),
      operation: context.operation || '',
      message: context.message || ('درخواست شبکه با HTTP ' + (context.status || 'نامشخص') + ' شکست خورد.'),
      url,
      status: context.status || '',
      stack: context.stack || ''
    });
    if (context.status === 'NETWORK' || context.status === 'UNREACHABLE') {
      diagnoseNetworkReachability(url, context).catch(() => {});
    }
    return id;
  };

  window.addEventListener('error', event => {
    window.reportShaynError(event.error || new Error(event.message || 'خطای JavaScript'), {
      category: 'JavaScript / رابط کاربری',
      operation: event.filename ? 'اجرای فایل' : 'اجرای رابط',
      url: event.filename || '',
      filename: event.filename || '',
      line: event.lineno || 0,
      column: event.colno || 0
    });
  });

  window.addEventListener('unhandledrejection', event => {
    window.reportShaynError(event.reason instanceof Error ? event.reason : new Error(String(event.reason || 'Promise rejection')), {
      category: 'Promise / عملیات غیرهمگام',
      operation: 'Unhandled Promise'
    });
  });

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input?.url || '';
    const operation = init?.shaynOperation || '';
    try {
      const response = await nativeFetch(input, init);
      if (!response.ok && /\/v1\/|api\.|workers\.dev|replicate\.com|openai\.com|groq\.com|googleapis\.com|tavily|brave/i.test(String(url))) {
        let detail = '';
        try {
          const clone = response.clone();
          const data = await clone.json();
          detail = data?.detail || data?.error?.message || data?.error || data?.message || '';
        } catch (_) {}
        window.reportShaynNetworkError(url, {
          category: classify(url, operation),
          operation,
          status: response.status,
          message: clean(detail || response.statusText || 'پاسخ ناموفق از سرویس دریافت شد.')
        });
      }
      return response;
    } catch (error) {
      window.reportShaynNetworkError(url, {
        category: classify(url, operation),
        operation,
        status: 'NETWORK',
        message: error?.message || 'اتصال شبکه برقرار نشد.',
        stack: error?.stack || ''
      });
      throw error;
    }
  };

  window.getShaynDiagnosticReport = () => {
    const h = readHistory();
    return h.map((x, i) => (i + 1) + '. [' + x.time + '] ' + x.category + ' — ' + x.message + (x.status ? ' | HTTP ' + x.status : '') + (x.url ? ' | ' + x.url : '')).join('\n');
  };
})();


// Service Worker is optional: never let an unavailable WebView/browser SW API stop the app UI.
if ('serviceWorker' in navigator && navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (window.__shaynControllerReloaded) return;
    window.__shaynControllerReloaded = true;
    window.location.reload();
  });

  // Fast-update bootstrap: refresh the shell when Service Worker support exists.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/shayn/sw.js?v=152', { updateViaCache: 'none' })
      .then(registration => {
        registration.update().catch(() => {});
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      })
      .catch(() => {});
  });
}
let llmRouter = null;
let shaynProxyPool = null;
let multiAgentOrchestrator = null;
const llmRouterReady = import('./llmRouter.js?v=86')
  .then((module) => { llmRouter = module.llmRouter; return llmRouter; })
  .catch((error) => { console.error('LLM Router failed to load:', error); reportShaynError(error, { category: 'LLM Router', operation: 'بارگذاری مسیریاب مدل' }); return null; });
const proxyPoolReady = import('./proxyPool.js').then(module => { shaynProxyPool = module.shaynProxyPool; return shaynProxyPool; }).catch(() => null);
const multiAgentOrchestratorReady = import('./multiAgentOrchestrator.js?v=87')
  .then((module) => { multiAgentOrchestrator = module.multiAgentOrchestrator; return multiAgentOrchestrator; })
  .catch((error) => { console.error('Multi-Agent Orchestrator failed to load:', error); reportShaynError(error, { category: 'Multi-Agent', operation: 'بارگذاری هماهنگ‌کننده چندعاملی' }); return null; });
let shaynServices = null;
let colloquialUnderstandingReady = import('./colloquialUnderstanding.js?v=85').then(m=>m.colloquialUnderstanding||null).catch(()=>null);
let memoryManagerReady = import('./memoryManager.js?v=85')
  .then((module) => module.memoryManager || null)
  .catch((error) => { console.error('Direct memory manager failed to load:', error); reportShaynError(error, { category: 'حافظه', operation: 'بارگذاری Memory Manager' }); return null; });
let liveKitReady = Promise.resolve(null);
let voiceAgentReady = Promise.resolve(null);
let visionAgentReady = import('./visionAgent.js?v=89').catch((error) => { console.warn('Vision Agent unavailable:', error); reportShaynError(error, { category: 'بینایی', operation: 'بارگذاری Vision Agent' }); return null; });
let shaynCoreReady = import('./shaynCoreServices.js?v=87')
  .then((module) => {
    shaynServices = module;
    return module.shaynCore || null;
  })
  .catch((error) => {
    console.error('Shayn Core failed to load; keeping interface controls active:', error); reportShaynError(error, { category: 'هسته شاین', operation: 'بارگذاری Shayn Core' });
    return null;
  });

const $ = (selector) => document.querySelector(selector);

window.shaynAndroid = {
  available: () => typeof window.ShaynAndroid !== 'undefined',
  openAccessibilitySettings: () => window.ShaynAndroid?.openAccessibilitySettings?.() ?? false,
  isAccessibilityEnabled: () => window.ShaynAndroid?.isAccessibilityEnabled?.() ?? false,
  startSnappRide: (request) => window.ShaynAndroid?.startSnappRide?.(request) ?? false,
  openApp: (packageName) => window.ShaynAndroid?.openApp?.(packageName) ?? false,
  openUrl: (url) => window.ShaynAndroid?.openUrl?.(url) ?? false,
  installedApps: () => {
    try { return JSON.parse(window.ShaynAndroid?.installedAppsJson?.() || '[]'); } catch (_) { return []; }
  }
};
const inputEl = $('#input');
const sendBtn = $('#sendBtn');
const messagesEl = $('#messages');
const composerNote = $('.composer__note');
const welcomeMarkup = $('#welcome')?.outerHTML || '';
// --- Privacy Proxy control ---
const PROXY_URL_KEY = 'shayn.proxy_url';
const PROXY_ENABLED_KEY = 'shayn.proxy_enabled';
function getProxyUrl() { const fallback = 'https://muddy-dust-a7f1.ismayelgafgaz1370.workers.dev'; try { const saved = String(localStorage.getItem(PROXY_URL_KEY) || '').trim().replace(/\/$/, ''); if (/^https:\/\/yellow-dream-d9d2\.ismayelgafgaz1370\.workers\.dev$/i.test(saved)) { localStorage.removeItem(PROXY_URL_KEY); return fallback; } return saved || fallback; } catch (_) { return fallback; } }
function isProxyEnabled() { try { return localStorage.getItem(PROXY_ENABLED_KEY) === '1'; } catch (_) { return false; } }
function setProxyEnabled(enabled) { localStorage.setItem(PROXY_ENABLED_KEY, enabled ? '1' : '0'); }
async function checkProxyHealth() { const pool=await proxyPoolReady; if(pool){ const list=pool.list(); if(list.length) return !!(await pool.best()); } const url=getProxyUrl(); if(!url) return false; try { const r=await fetch(url+'/health',{method:'GET',cache:'no-store'}); return r.ok; } catch (_) { return false; } }
function updateProxySettingsToggle() {
  const toggle = $('#proxySettingsToggle');
  if (toggle) toggle.checked = isProxyEnabled();
}
function updateProxyButton(state=null) {
  const button=$('#proxyBtn'); if(!button) return;
  const enabled=isProxyEnabled();
  const label=state==='checking'?'در حال بررسی پروکسی…':state==='online'?'پروکسی متصل':state==='offline'?'پروکسی قطع؛ در انتظار اتصال':enabled?'پروکسی روشن':'پروکسی خاموش';
  button.dataset.proxy=enabled?(state||'on'):'off'; button.textContent=enabled?(state==='online'?'🟢':state==='offline'?'🟠':'🔵'):'⚫'; button.title=label; button.setAttribute('aria-label',label);
  updateProxySettingsToggle();
  const status=$('#proxyStatus'); if(status) status.textContent=label; const switchBtn=$('#proxySwitch'); if(switchBtn){ switchBtn.textContent=enabled?'پروکسی روشن':'پروکسی خاموش'; switchBtn.setAttribute('aria-pressed',enabled?'true':'false'); switchBtn.dataset.proxy=enabled?'on':'off'; }
}
async function refreshProxyState() { if(!isProxyEnabled()){updateProxyButton('off');return false;} updateProxyButton('checking'); const ok=await checkProxyHealth(); updateProxyButton(ok?'online':'offline'); return ok; }
async function refreshProxyPoolUI() {
  const pool=await proxyPoolReady; if(!pool) return;
  const list=pool.list(); const healthy=list.filter(x=>x.healthy).length;
  const publicList=pool.publicList?.() || [];
  const box=$('#proxyPoolStatus'); if(box) box.textContent='رله‌های شاین: '+list.length+' از ۱۰۰۰ — سالم: '+healthy+' | پروکسی‌های رایگان دانلودشده: '+publicList.length;
}
async function syncPublicProxySources(showNotice=false) {
  const pool=await proxyPoolReady; if(!pool?.syncSources) return;
  const result=await pool.syncSources();
  await refreshProxyPoolUI();
  if(showNotice) notify('منابع رایگان پروکسی بررسی شدند و '+Math.min(result.total || 0, 1000)+' مورد در مخزن عمومی ثبت شد.');
  return result;
}
async function addProxyPoolEntries() {
  const input=$('#proxyPoolInput'); const value=input?.value.trim()||''; if(!value) return notify('حداقل یک آدرس رله وارد کن.',true);
  const pool=await proxyPoolReady; if(!pool) return; await pool.add(value.split(/\s+/)); input.value=''; await pool.checkAll(); await refreshProxyPoolUI(); await refreshProxyState(); notify('رله‌ها اضافه و بررسی شدند.');
}
async function toggleProxy() {
  const pool=await proxyPoolReady; const list=pool?.list?.()||[]; const url=getProxyUrl();
  if(!url && !list.length){ notify('اول حداقل یک رله مورداعتماد در تنظیمات پروکسی اضافه کن.',true); return; }
  if(isProxyEnabled()){ setProxyEnabled(false); updateProxyButton('off'); notify('پروکسی از مدار خارج شد؛ درخواست‌های جدید مستقیم ارسال می‌شوند.'); return; }
  setProxyEnabled(true); const ok=await refreshProxyState(); await refreshProxyPoolUI(); notify(ok?'پروکسی وصل شد؛ درخواست‌ها فقط از پروکسی عبور می‌کنند.':'پروکسی روشن است اما فعلاً قطع است؛ درخواست‌ها تا اتصال مجدد متوقف می‌مانند.',!ok);
}
setInterval(async()=>{
  const pool=await proxyPoolReady;
  if(pool && isProxyEnabled()){ await pool.checkAll(); }
  await refreshProxyPoolUI();
  if(isProxyEnabled()) await refreshProxyState();
},15000);
setTimeout(() => { syncPublicProxySources(false).catch(() => {}); }, 1500);
setInterval(() => { syncPublicProxySources(false).catch(() => {}); }, 10 * 60 * 1000);


const OFFLINE_QUEUE_KEY = 'shayn.offline_queue.v1';
function readOfflineQueue() {
  try { const value = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch (_) { return []; }
}
function queueOfflineMessage(message) {
  const queue = readOfflineQueue();
  if (!queue.some(item => item.message === message && Date.now() - item.createdAt < 10000)) {
    queue.push({ id: 'offline_' + Date.now(), message: String(message).slice(0, 12000), createdAt: Date.now() });
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue.slice(-50)));
  }
}
async function flushOfflineQueue() {
  if (!navigator.onLine || sending) return;
  const queue = readOfflineQueue();
  if (!queue.length) return;
  localStorage.removeItem(OFFLINE_QUEUE_KEY);
  for (const item of queue) {
    if (!navigator.onLine) { queueOfflineMessage(item.message); break; }
    await sendMessage(item.message);
  }
}

let sending = false;
let shaynPoweredOn = localStorage.getItem('shayn.power') !== '0';
let voiceRecognition = null;
let voiceActive = false;
let voiceSpeaking = false;
// Voice mode is intentionally browser-local for now: no LiveKit/Voice Agent connection.
const SHAYN_LOCAL_VOICE_ONLY = true;
let liveKitSession = null;
let liveKitAudioElements = [];
let visionStream = null;
let visionAudioTrack = null;
let visionMicActive = false;
let shaynVideoStream = null;
let shaynVideoAnimation = null;
let visionActive = false;
let visionBusy = false;
let visionTimer = null;
let visionAgent = null;
let voiceAgent = null;
let openaiRealtimePc = null;
let openaiRealtimeDc = null;
let openaiRealtimeLocalStream = null;
let openaiRealtimeAudioElement = null;
let openaiRealtimeActive = false;

function voiceDiagnostic(stage, detail = '', status = 'OK') {
  const message = '🎙️ صوت | ' + stage + ' | ' + status + (detail ? ' | ' + detail : '');
  console.info('[Shayn Voice Diagnostic]', message);
  try { notify(message, status === 'ERROR'); } catch (_) {}
}

function getSpeechRecognition() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;
  if (voiceRecognition) return voiceRecognition;
  voiceRecognition = new Recognition();
  voiceRecognition.lang = 'fa-IR';
  voiceRecognition.continuous = true;
  voiceRecognition.interimResults = true;
  voiceRecognition.maxAlternatives = 1;

  voiceRecognition.onstart = () => {
    voiceDiagnostic('۲/۸ میکروفون', 'SpeechRecognition شروع شد');
    voiceActive = true;
    voiceBtnState(true);
    setVoiceOrbVisible(true);
    notify('مکالمه صوتی فعال شد؛ صحبت کن.');
  };
  voiceRecognition.onresult = (event) => {
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
    }
    if (finalText.trim() && !sending) {
      voiceDiagnostic('۳/۸ تبدیل صدا به متن', finalText.trim());
      sendMessage(finalText.trim(), { speakReply: true });
    }
  };
  voiceRecognition.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      voiceActive = false;
      voiceBtnState(false);
      voiceDiagnostic('۲/۸ میکروفون', 'دسترسی میکروفون رد شد', 'ERROR');
      notify('دسترسی میکروفون داده نشد.', true);
      return;
    }
    if (event.error !== 'aborted') console.warn('Shayn voice recognition:', event.error);
  };
  voiceRecognition.onend = () => {
    if (voiceActive && !voiceSpeaking) {
      try { voiceRecognition.start(); } catch (_) {}
    } else {
      voiceBtnState(false);
    }
  };
  return voiceRecognition;
}

function voiceBtnState(active) {
  const button = $('#voiceBtn');
  if (!button) return;
  button.dataset.active = active ? '1' : '0';
  button.setAttribute('aria-label', active ? 'توقف مکالمه صوتی' : 'شروع مکالمه صوتی');
  button.title = active ? 'توقف مکالمه صوتی' : 'مکالمه صوتی';
}

async function speakShayn(text) {
  if (!text) return;
  const fullText = String(text).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!fullText) return;

  voiceSpeaking = true;
  try { getSpeechRecognition()?.stop(); } catch (_) {}

  // Online-first human voice: use OpenAI TTS when an OpenAI key exists.
  // Browser SpeechSynthesis remains the offline fallback.
  const apiKey = (localStorage.getItem('shayn.openai_api_key') || '').trim();
  const canUseOnlineTts = navigator.onLine !== false && apiKey && !apiKey.startsWith('gsk_');

  if (canUseOnlineTts) {
    try {
      voiceDiagnostic('۷/۸ شروع صدای شاین', 'OpenAI TTS؛ صدای انسانی آنلاین');
      const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4o-mini-tts',
          voice: 'alloy',
          input: fullText,
          response_format: 'mp3',
          instructions: 'Speak naturally in Persian (Farsi), warm, friendly, conversational, clear and not robotic.'
        }),
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('OpenAI TTS HTTP ' + response.status);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = 1;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        voiceSpeaking = false;
        voiceDiagnostic('۸/۸ پایان صدای شاین', 'پاسخ کامل با صدای انسانی پخش شد');
        if (voiceActive) setTimeout(() => { try { getSpeechRecognition()?.start(); } catch (_) {} }, 200);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        voiceSpeaking = false;
        voiceDiagnostic('۷/۸ صدای شاین', 'پخش فایل صوتی ناموفق بود', 'ERROR');
      };
      await audio.play();
      return;
    } catch (error) {
      console.warn('Shayn online TTS failed; using browser voice:', error);
      voiceDiagnostic('۷/۸ صدای شاین', 'TTS آنلاین ناموفق؛ رفتن به صدای دستگاه', 'ERROR');
    }
  }

  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) {
    voiceSpeaking = false;
    voiceDiagnostic('۷/۸ صدای شاین', 'هیچ موتور صدایی در دسترس نیست', 'ERROR');
    return;
  }

  const synthesis = window.speechSynthesis;
  synthesis.cancel();
  try { synthesis.resume?.(); } catch (_) {}
  const voices = synthesis.getVoices?.() || [];
  const offlineVoice = voices.find(v => /^fa(-|_|$)/i.test(String(v.lang || '')) && v.localService === true)
    || voices.find(v => /^fa(-|_|$)/i.test(String(v.lang || '')))
    || voices[0];

  const chunks = fullText.match(/.{1,180}(?:\s+|$)/g)?.map(s => s.trim()).filter(Boolean) || [fullText];
  let index = 0;
  const speakNext = () => {
    if (index >= chunks.length) {
      voiceSpeaking = false;
      voiceDiagnostic('۸/۸ پایان صدای شاین', 'پاسخ با صدای دستگاه پخش شد');
      if (voiceActive) setTimeout(() => { try { getSpeechRecognition()?.start(); } catch (_) {} }, 200);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[index++]);
    utterance.lang = offlineVoice?.lang || 'fa-IR';
    utterance.rate = 0.9;
    utterance.volume = 1;
    if (offlineVoice) utterance.voice = offlineVoice;
    utterance.onend = () => setTimeout(speakNext, 40);
    utterance.onerror = (event) => {
      voiceSpeaking = false;
      voiceDiagnostic('۷/۸ صدای شاین', 'صدای دستگاه خطا داد: ' + (event?.error || 'unknown'), 'ERROR');
    };
    try { synthesis.speak(utterance); } catch (error) {
      voiceSpeaking = false;
      voiceDiagnostic('۷/۸ صدای شاین', 'خطای پخش: ' + (error?.message || error), 'ERROR');
    }
  };
  speakNext();
}

/* Shayn TTS reliability fix v160 */
function primeSpeechSynthesis() {
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
  try {
    const synthesis = window.speechSynthesis;
    // Do not play a hidden warm-up utterance: on some Android devices it
    // produces only the system "ding" and can interfere with the real reply.
    synthesis.cancel();
    synthesis.resume?.();
    synthesis.getVoices?.();
  } catch (_) {}
}

async function stopVoiceConversation() {
  setVoiceOrbVisible(false);
  if (openaiRealtimeActive) {
    await stopOpenAIRealtimeConversation();
  } else if (voiceAgent) {
    try { await voiceAgent.stop(); } catch (_) {}
  } else if (liveKitSession) {
    await stopLiveKitVoiceConversation();
  }
  voiceActive = false;
  voiceSpeaking = false;
  try { voiceRecognition?.stop(); } catch (_) {}
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  voiceBtnState(false);
  notify('مکالمه صوتی متوقف شد.');
}

async function startOpenAIRealtimeConversation() {
  const apiKey = (localStorage.getItem('shayn.openai_api_key') || '').trim();
  if (!apiKey || apiKey.startsWith('gsk_')) {
    notify('اول کلید OpenAI را در تنظیمات شاین ذخیره کن.', true);
    return false;
  }
  try {
    const workerUrl = getProxyUrl();
    const tokenResponse = await fetch(workerUrl + '/v1/realtime/client_secrets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey, 'X-Shayn-Client': 'shayn-web' },
      body: JSON.stringify({ model: 'gpt-realtime-2.1', voice: 'alloy', instructions: 'تو شاین هستی؛ یک دستیار فارسی صمیمی، طبیعی و سریع. کوتاه و مستقیم جواب بده. لحن محاوره‌ای و دوستانه داشته باش. وقتی کاربر وسط حرفت می‌زند، پاسخ را متوقف کن و گوش بده.' })
    });
    if (!tokenResponse.ok) throw new Error('Realtime token HTTP ' + tokenResponse.status);
    const tokenData = await tokenResponse.json();
    const ephemeralKey = tokenData?.value;
    if (!ephemeralKey) throw new Error('Realtime client secret دریافت نشد');

    const pc = new RTCPeerConnection();
    const dc = pc.createDataChannel('oai-events');
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.setAttribute('aria-label', 'صدای پاسخ شاین');
    audio.volume = 1;
    document.body.appendChild(audio);
    openaiRealtimePc = pc;
    openaiRealtimeDc = dc;
    openaiRealtimeAudioElement = audio;

    pc.ontrack = (event) => {
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      audio.srcObject = stream;
      audio.play?.().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState) && openaiRealtimeActive) {
        stopOpenAIRealtimeConversation().catch(() => {});
      }
    };
    dc.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data || '{}');
        if (data.type === 'response.output_audio_transcript.done' && data.transcript) {
          renderMessage(data.transcript, 'assistant');
        } else if (data.type === 'conversation.item.input_audio_transcription.completed' && data.transcript) {
          renderMessage(data.transcript, 'user');
        }
      } catch (_) {}
    };

    openaiRealtimeLocalStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    openaiRealtimeLocalStream.getTracks().forEach(track => pc.addTrack(track, openaiRealtimeLocalStream));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const answerResponse = await fetch('https://api.openai.com/v1/realtime/calls', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + ephemeralKey, 'Content-Type': 'application/sdp' },
      body: offer.sdp
    });
    if (!answerResponse.ok) throw new Error('Realtime WebRTC HTTP ' + answerResponse.status);
    const answerSdp = await answerResponse.text();
    await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
    openaiRealtimeActive = true;
    voiceActive = true;
    voiceBtnState(true);
    setVoiceOrbVisible(true);
    notify('مکالمه صوتی شاین با OpenAI Realtime وصل شد؛ صحبت کن.');
    return true;
  } catch (error) {
    console.warn('OpenAI Realtime failed:', error);
    await stopOpenAIRealtimeConversation();
    notify('اتصال OpenAI Realtime برقرار نشد: ' + (error?.message || error), true);
    return false;
  }
}

async function stopOpenAIRealtimeConversation() {
  openaiRealtimeActive = false;
  try { openaiRealtimeDc?.close(); } catch (_) {}
  try { openaiRealtimePc?.close(); } catch (_) {}
  openaiRealtimeLocalStream?.getTracks().forEach(track => { try { track.stop(); } catch (_) {} });
  try { openaiRealtimeAudioElement?.pause(); } catch (_) {}
  try { openaiRealtimeAudioElement?.remove(); } catch (_) {}
  openaiRealtimeDc = null;
  openaiRealtimePc = null;
  openaiRealtimeLocalStream = null;
  openaiRealtimeAudioElement = null;
}

async function startLocalVoiceFallback(reason = '') {
  const recognition = getSpeechRecognition();
  if (!recognition) {
    notify('صدای LiveKit در دسترس نبود و مرورگر هم مسیر جایگزین صدا را ندارد.', true);
    return false;
  }
  try { await stopLiveKitVoiceConversation(); } catch (_) {}
  liveKitSession = null;
  primeSpeechSynthesis();
  voiceActive = true;
  voiceBtnState(true);
  setVoiceOrbVisible(true);
  if (reason) console.warn('Shayn voice fallback:', reason);
  voiceDiagnostic('۱/۸ فعال‌سازی صوت', 'صدای داخلی شاین؛ بدون Voice Agent');
  notify('صدای داخلی خود شاین فعال شد؛ بدون اتصال به Voice Agent.');
  // Start one short utterance directly from the user click so Android keeps
  // speech synthesis unlocked for the later AI replies.
  try {
    const synthesis = window.speechSynthesis;
    if (synthesis && window.SpeechSynthesisUtterance) {
      synthesis.cancel();
      synthesis.resume?.();
      const voices = synthesis.getVoices?.() || [];
      const testVoice = voices.find(v => /^fa(-|_|$)/i.test(String(v.lang || ''))) || voices[0];
      const test = new SpeechSynthesisUtterance('صدای شاین فعال شد.');
      test.lang = testVoice?.lang || 'fa-IR';
      test.rate = 0.9;
      test.volume = 1;
      if (testVoice) test.voice = testVoice;
      test.onstart = () => voiceDiagnostic('۷/۸ شروع صدای شاین', 'تست اولیه پخش شد');
      test.onerror = (event) => voiceDiagnostic('۷/۸ صدای شاین', 'پخش تست ناموفق: ' + (event?.error || 'unknown'), 'ERROR');
      synthesis.speak(test);
    }
  } catch (error) {
    voiceDiagnostic('۷/۸ صدای شاین', 'خطای شروع پخش: ' + (error?.message || error), 'ERROR');
  }
  try {
    recognition.start();
  } catch (_) {
    try { recognition.stop(); } catch (_) {}
    setTimeout(() => { try { if (voiceActive) recognition.start(); } catch (_) {} }, 250);
  }
  return true;
}

async function startLiveKitVoiceConversation() {
  // Local browser voice only. LiveKit and Voice Agent are intentionally disabled for now.
  const recognition = getSpeechRecognition();
  if (!recognition) {
    notify('میکروفون و صدای داخلی شاین در این مرورگر در دسترس نیست.', true);
    return false;
  }
  primeSpeechSynthesis();
  voiceActive = true;
  voiceBtnState(true);
  setVoiceOrbVisible(true);
  notify('مکالمه صوتی خود شاین فعال شد؛ صحبت کن.');
  try {
    recognition.start();
  } catch (_) {
    try { recognition.stop(); } catch (_) {}
    setTimeout(() => { try { if (voiceActive) recognition.start(); } catch (_) {} }, 250);
  }
  return true;
}
async function stopLiveKitVoiceConversation() {
  if (liveKitSession) {
    try {
      const liveKit = await liveKitReady;
      await liveKit?.disconnectLiveKit?.(liveKitSession);
    } catch (_) {}
  }
  liveKitSession = null;
  liveKitAudioElements.forEach((element) => {
    try { element.remove(); } catch (_) {}
  });
  liveKitAudioElements = [];
}

function setVoiceOrbVisible(visible) {
  const orb = $('#voiceOrbStage');
  if (!orb) return;
  orb.hidden = !visible;
  orb.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function toggleVoiceConversation() {
  if (openaiRealtimeActive || voiceActive) {
    stopVoiceConversation();
    return;
  }
  // Shayn speaks and listens locally through the browser only.
  // No OpenAI Realtime, LiveKit, or Voice Agent connection is started.
  startLocalVoiceFallback();
}

function startShaynVideo() {
  const video = $('#shaynVideo');
  if (!video || !HTMLCanvasElement.prototype.captureStream) return;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const startedAt = performance.now();
  const draw = (now) => {
    const t = (now - startedAt) / 1000;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#111827');
    bg.addColorStop(1, '#0b0d12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(255,255,255,.82)';
    ctx.font = '600 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('شاین', canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = 'rgba(255,255,255,.58)';
    ctx.font = '16px sans-serif';
    ctx.fillText('در حال تماس تصویری', canvas.width / 2, canvas.height / 2 + 38);
    shaynVideoAnimation = requestAnimationFrame(draw);
  };
  shaynVideoStream?.getTracks().forEach((track) => track.stop());
  shaynVideoStream = canvas.captureStream(24);
  video.srcObject = shaynVideoStream;
  video.play?.().catch(() => {});
  shaynVideoAnimation = requestAnimationFrame(draw);
}

function stopShaynVideo() {
  if (shaynVideoAnimation) cancelAnimationFrame(shaynVideoAnimation);
  shaynVideoAnimation = null;
  shaynVideoStream?.getTracks().forEach((track) => track.stop());
  shaynVideoStream = null;
  const video = $('#shaynVideo');
  if (video) video.srcObject = null;
}

function setVisionMic(active) {
  visionMicActive = !!active;
  if (visionAudioTrack) visionAudioTrack.enabled = visionMicActive;
  const button = $('#visionMicBtn');
  if (button) {
    button.dataset.active = visionMicActive ? '1' : '0';
    button.setAttribute('aria-label', visionMicActive ? 'خاموش کردن میکروفون' : 'روشن کردن میکروفون');
    button.title = visionMicActive ? 'خاموش کردن میکروفون' : 'روشن کردن میکروفون';
    button.textContent = visionMicActive ? '🎙️ میکروفون روشن' : '🔇 میکروفون خاموش';
  }
  $('#visionMicStatus') && ($('#visionMicStatus').textContent = visionMicActive ? 'میکروفون فعال است' : 'میکروفون خاموش است');
}

function toggleVisionMic() {
  if (!visionAudioTrack) return;
  const next = !visionMicActive;
  setVisionMic(next);
  const recognition = getSpeechRecognition();
  if (next && recognition) {
    voiceActive = true;
    try { recognition.start(); } catch (_) {}
  } else if (!next) {
    voiceActive = false;
    try { recognition?.stop(); } catch (_) {}
  }
}

async function startVisionConversation() {
  if (!navigator.mediaDevices?.getUserMedia) {
    notify('مرورگر این دستگاه از دوربین و میکروفون پشتیبانی نمی‌کند.', true);
    return;
  }
  if (visionActive) return;
  try {
    primeSpeechSynthesis();
    visionStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user' },
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    const video = $('#visionVideo');
    if (!video) throw new Error('نمایشگر دوربین پیدا نشد.');
    video.srcObject = visionStream;
    visionAudioTrack = visionStream.getAudioTracks()[0] || null;
    setVisionMic(!!visionAudioTrack);
    startShaynVideo();

    visionActive = true;
    $('#visionDrawer')?.classList.add('open');
    $('#visionDrawer')?.removeAttribute('hidden');
    $('#visionAskBtn')?.removeAttribute('disabled');
    $('#visionStatus').textContent = 'دوربین و میکروفون روشن است؛ مکالمه تصویری آماده است.';
    notify('مکالمه تصویری فعال شد؛ دوربین و میکروفون هر دو روشن هستند.');

    const recognition = getSpeechRecognition();
    if (recognition) {
      voiceActive = true;
      try { recognition.start(); } catch (_) {}
    }

    captureVisionFrame();
    visionTimer = window.setInterval(captureVisionFrame, 10000);
  } catch (error) {
    stopVisionConversation();
    notify('دسترسی به دوربین یا میکروفون ناموفق بود: ' + (error?.message || error), true);
  }
}

function stopVisionConversation() {
  visionActive = false;
  visionBusy = false;
  voiceActive = false;
  if (visionTimer) window.clearInterval(visionTimer);
  visionTimer = null;
  try { voiceRecognition?.stop(); } catch (_) {}
  visionStream?.getTracks().forEach((track) => track.stop());
  visionStream = null;
  visionAudioTrack = null;
  visionMicActive = false;
  stopShaynVideo();
  const video = $('#visionVideo');
  if (video) video.srcObject = null;
  $('#visionAskBtn')?.setAttribute('disabled', '');
  $('#visionStatus') && ($('#visionStatus').textContent = 'مکالمه تصویری خاموش است.');
  setVisionMic(false);
  $('#visionDrawer')?.classList.remove('open');
  window.setTimeout(() => {
    const drawer = $('#visionDrawer');
    if (drawer && !drawer.classList.contains('open')) drawer.hidden = true;
  }, 250);
}

function captureVisionFrame() {
  if (!visionActive || visionBusy) return;
  const video = $('#visionVideo');
  const canvas = $('#visionCanvas');
  if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;
  canvas.width = Math.min(video.videoWidth, 960);
  canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const imageData = canvas.toDataURL('image/jpeg', 0.72);
  analyzeVisionFrame(imageData);
}

async function analyzeVisionFrame(imageData) {
  if (!visionActive || visionBusy) return;
  const module = await visionAgentReady;
  visionAgent = module?.visionAgent || visionAgent;
  if (!visionAgent) return;
  visionBusy = true;
  const status = $('#visionStatus');
  if (status) status.textContent = 'Vision Agent شاین در حال تحلیل تصویر با Groq است...';
  try {
    const reply = await visionAgent.analyzeImage(imageData);
    if (reply && visionActive) {
      renderMessages(reply, 'agent');
      if (shaynServices?.shaynCore) await shaynServices.shaynCore.rememberConversation('assistant', reply);
      if (voiceActive) speakShayn(reply);
      if (status) status.textContent = 'Vision Agent تصویر را تحلیل کرد و آماده نگاه بعدی است.';
    }
  } catch (error) {
    if (status) status.textContent = 'تحلیل تصویر انجام نشد: ' + (error?.message || error);
  } finally {
    visionBusy = false;
  }
}

function notify(message, isError = false) {
  if (!composerNote) return;
  composerNote.textContent = (isError ? '⚠️ ' : '✓ ') + message;
  composerNote.dataset.state = isError ? 'error' : 'success';
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => {
    composerNote.textContent = 'پاسخ‌ها از طریق Groq API تولید می‌شوند. اگر کلید API تنظیم نشده باشد، پیام خطا نمایش داده می‌شود.';
    delete composerNote.dataset.state;
  }, 4000);
}

function bind(element, eventName, handler) {
  if (!element) return;
  element.addEventListener(eventName, async (event) => {
    try {
      await handler(event);
    } catch (error) {
      console.error('Shayn control error:', error);
      notify(error?.message || 'اجرای این فرمان ناموفق بود.', true);
    }
  });
}

function normalizeAssistantText(message) {
  let text = String(message ?? '')
    .replace(/\uFFFD/g, '')
    .replace(/[□■◆◇★☆▪▫◼◻◾◽]/g, '');
  // Keep the assistant's content readable: remove Markdown heading/bold markers
  // and normalize common list markers without changing the actual wording.
  text = text
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/gs, '$1')
    .replace(/__(.*?)__/gs, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/_([^_\n]+)_/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return text;
}

function renderMessages(message, type = 'assistant') {
  if (!messagesEl || message === null || message === undefined || message === '') return;
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg ' + (type === 'user' ? 'msg--user' : 'msg--assistant');
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  bubble.textContent = normalizeAssistantText(message);
  bubble.style.fontSize = getFontSize();
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderTitle(title) {
  const titleEl = $('#topbarTitle');
  if (titleEl) titleEl.textContent = title;
}

function renderAll() {
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function getFontSize() {
  const size = localStorage.getItem('shayn.font_size') || $('#fontSelect')?.value || 'md';
  return ({ sm: '13px', md: '15px', lg: '18px' })[size] || '15px';
}

function applyFontSize(size) {
  const safeSize = ['sm', 'md', 'lg'].includes(size) ? size : 'md';
  localStorage.setItem('shayn.font_size', safeSize);
  if ($('#fontSelect')) $('#fontSelect').value = safeSize;
  document.querySelectorAll('.msg__bubble').forEach((bubble) => {
    bubble.style.fontSize = getFontSize();
  });
}

function applyTheme(enabled) {
  document.documentElement.classList.toggle('dark', !!enabled);
  localStorage.setItem('shayn.dark_mode', enabled ? '1' : '0');
  const toggle = $('#darkToggle');
  if (toggle) toggle.checked = !!enabled;
}
function applyLanguage(language) {
  const safe = ['fa','en','tr'].includes(language) ? language : 'fa';
  const labels = {
    fa: { dir:'rtl', lang:'fa', settings:'تنظیمات', login:'ورود به حساب', logout:'خروج از حساب', language:'زبان', appearance:'ظاهر', connection:'اتصال و حریم خصوصی', operations:'مرکز عملیات شاین', keys:'کلیدها و سرویس‌ها', save:'ذخیره تنظیمات مکالمه زنده', clear:'حذف همه گفتگوها', standard:'استاندارد', large:'بزرگ', small:'کوچک' },
    en: { dir:'ltr', lang:'en', settings:'Settings', login:'Sign in', logout:'Sign out', language:'Language', appearance:'Appearance', connection:'Connection & Privacy', operations:'Shayn Operations', keys:'Keys & Services', save:'Save live conversation settings', clear:'Clear all conversations', standard:'Standard', large:'Large', small:'Small' },
    tr: { dir:'ltr', lang:'tr', settings:'Ayarlar', login:'Hesaba giriş', logout:'Hesaptan çıkış', language:'Dil', appearance:'Görünüm', connection:'Bağlantı ve Gizlilik', operations:'Shayn İşlemleri', keys:'Anahtarlar ve Servisler', save:'Canlı konuşma ayarlarını kaydet', clear:'Tüm konuşmaları sil', standard:'Standart', large:'Büyük', small:'Küçük' }
  }[safe];
  document.documentElement.lang = labels.lang;
  document.documentElement.dir = labels.dir;
  localStorage.setItem('shayn.language', safe);
  const set = (selector, value) => { const el=document.querySelector(selector); if(el) el.textContent=value; };
  set('#settingsBtn span', labels.settings);
  set('#loginBtn span', labels.login);
  set('#logoutBtn span', labels.logout);
  set('#settingsTitle', labels.settings);
  set('#apiKeysTitle', labels.keys);
  const languageHead = $('#languageSelect')?.closest('.drawer-section')?.querySelector('.drawer-section__head strong');
  const appearanceHead = $('#darkToggle')?.closest('.drawer-section')?.querySelector('.drawer-section__head strong');
  const connectionHead = $('#proxySettingsToggle')?.closest('.drawer-section')?.querySelector('.drawer-section__head strong');
  if(languageHead) languageHead.textContent=labels.language;
  if(appearanceHead) appearanceHead.textContent=labels.appearance;
  if(connectionHead) connectionHead.textContent=labels.connection;
  set('#showOperationsWindow b', labels.operations);
  set('#openApiKeysFromSettings b', labels.keys);
  set('#saveLiveKitConfig b', labels.save);
  set('#clearHistory b', labels.clear);
  const font = $('#fontSelect');
  if(font){ const opts=font.options; if(opts[0]) opts[0].textContent=labels.standard; if(opts[1]) opts[1].textContent=labels.large; if(opts[2]) opts[2].textContent=labels.small; }
  const languageSelect=$('#languageSelect'); if(languageSelect) languageSelect.value=safe;
}

function closeSidebar() {
  $('#sidebar')?.classList.remove('open');
  const scrim = $('#scrim');
  if (scrim) scrim.hidden = true;
  $('#menuBtn')?.setAttribute('aria-expanded', 'false');
}

function openSidebar() {
  const sidebar = $('#sidebar');
  const scrim = $('#scrim');
  if (!sidebar || !scrim) return;
  $('#settingsDrawer')?.classList.remove('open');
  $('#settingsDrawer')?.setAttribute('hidden', '');
  sidebar.classList.add('open');
  scrim.hidden = false;
  $('#menuBtn')?.setAttribute('aria-expanded', 'true');
}

let settingsOpenedFromSidebar = false;
let apiKeysOpenedFromSettings = false;
let operationsReturnToSettings = false;

function openApiKeys(fromSettings = false) {
  apiKeysOpenedFromSettings = !!fromSettings;
  if (!fromSettings) closeSidebar();
  const drawer = $('#apiKeysDrawer');
  if (!drawer) return;
  drawer.hidden = false;
  requestAnimationFrame(() => drawer.classList.add('open'));
}
function closeApiKeys() {
  const drawer = $('#apiKeysDrawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  window.setTimeout(() => {
    drawer.hidden = true;
    if (apiKeysOpenedFromSettings) {
      apiKeysOpenedFromSettings = false;
      openSettings(false);
    }
  }, 350);
}
function backFromApiKeys() {
  apiKeysOpenedFromSettings = false;
  const drawer = $('#apiKeysDrawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  window.setTimeout(() => {
    drawer.hidden = true;
    openSettings(false);
  }, 350);
}
function normalizeApiKey(value) {
  // API keys are ASCII; remove invisible/Unicode characters that would make
  // fetch() reject the Authorization header before the request is sent.
  return String(value || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .trim();
}
function saveApiKey(storageKey, inputId, label) {
  const input = $('#' + inputId);
  const key = normalizeApiKey(input?.value);
  if (!key) return notify('کلید ' + label + ' را وارد کن.', true);
  localStorage.setItem(storageKey, key);
  localStorage.setItem('shayn.api_key.' + storageKey.replace(/^shayn\./, ''), key);
  if (storageKey === 'shayn.groq_api_key') window.GROQ_API_KEY = key;
  input.value = '';
  setApiKeyStatus(label, true, 'ذخیره شد');
  notify('کلید ' + label + ' ذخیره شد.');
}
function setApiKeyStatus(label, ok, detail = '') {
  const box = $('#apiKeysStatus');
  if (!box) return;
  box.textContent = (ok ? '✓ ' : '⚠️ ') + label + (detail ? ' — ' + detail : '');
  box.dataset.state = ok ? 'success' : 'error';
}
async function testApiKey(kind, label) {
  const keyMap = {
    openai:'shayn.openai_api_key', github:'shayn.github_api_key', telegram:'shayn.telegram_api_key',
    replicate:'shayn.replicate_api_key', tavily:'shayn.tavily_api_key', braveSearch:'shayn.brave_search_api_key', groq:'shayn.groq_api_key',
    grok:'shayn.grok_api_key', hiphap:'shayn.hiphap_api_key',
    anthropic:'shayn.anthropic_api_key', gemini:'shayn.gemini_api_key', openrouter:'shayn.openrouter_api_key',
    deepseek:'shayn.deepseek_api_key', mistral:'shayn.mistral_api_key', perplexity:'shayn.perplexity_api_key',
    together:'shayn.together_api_key', fireworks:'shayn.fireworks_api_key', huggingface:'shayn.huggingface_api_key',
    elevenlabs:'shayn.elevenlabs_api_key', assemblyai:'shayn.assemblyai_api_key', deepgram:'shayn.deepgram_api_key',
    googlemaps:'shayn.google_maps_api_key', twilio:'shayn.twilio_api_key', discord:'shayn.discord_api_key',
    slack:'shayn.slack_api_key'
  };
  const key = normalizeApiKey(localStorage.getItem(keyMap[kind]) || '');
  if (!key) return setApiKeyStatus(label, false, 'کلید ذخیره نشده است');
  if (kind === 'openai' && (!/^sk-[A-Za-z0-9_-]+$/.test(key) || key.startsWith('gsk_'))) return setApiKeyStatus(label, false, 'این کلید OpenAI نیست؛ کلید باید با sk- شروع شود.');
  if (kind === 'replicate' && !key.startsWith('r8_')) {
    return setApiKeyStatus(label, false, 'فرمت کلید نامعتبر است؛ کلید Replicate باید با r8_ شروع شود.');
  }
  const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  try {
    let url = '', init = { method: 'GET', headers };
    if (kind === 'openai') url = 'https://api.openai.com/v1/models';
    if (kind === 'grok') url = 'https://api.x.ai/v1/models';
    if (kind === 'groq') url = 'https://api.groq.com/openai/v1/models';
    if (kind === 'github') url = 'https://api.github.com/user';
    if (kind === 'telegram') { url = 'https://api.telegram.org/bot' + key + '/getMe'; init = { method:'GET' }; }
    if (kind === 'replicate') url = isProxyEnabled() && getProxyUrl() ? (getProxyUrl() + '/v1/replicate/account') : 'https://api.replicate.com/v1/account';
    if (kind === 'tavily') {
      url = 'https://api.tavily.com/search';
      init = { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({api_key:key,query:'Shayn API key test',max_results:1}) };
    }
    if (kind === 'braveSearch') { url = 'https://api.search.brave.com/res/v1/web/search?q=Shayn&count=1'; init = { method:'GET', headers:{Accept:'application/json','X-Subscription-Token':key} }; }
    if (kind === 'hiphap') return setApiKeyStatus(label, true, 'ذخیره شده؛ API رسمی این سرویس در پروژه مشخص نشده است');
    let response;
    try {
      response = await fetch(url, init);
    } catch (directError) {
      if (kind !== 'replicate') throw directError;
      const relayUrl = 'https://corsproxy.io/?url=' + encodeURIComponent(url);
      response = await fetch(relayUrl, { method: 'GET', headers: { Accept: 'application/json', Authorization: 'Bearer ' + key } });
    }
    let data = null; try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error('HTTP ' + response.status + (data?.message || data?.error?.message || data?.detail ? ' — ' + (data.message || data.error.message || data.detail) : ''));
    setApiKeyStatus(label, true, 'اتصال موفق');
  } catch (error) {
    setApiKeyStatus(label, false, 'اتصال ناموفق: ' + (error?.message || 'خطای شبکه'));
  }
}

function openSettings(fromSidebar = true) {
  settingsOpenedFromSidebar = !!fromSidebar;
  closeSidebar();
  const drawer = $('#settingsDrawer');
  if (!drawer) return;
  drawer.hidden = false;
  requestAnimationFrame(() => drawer.classList.add('open'));
}
function backFromSettings() {
  const drawer = $('#settingsDrawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  window.setTimeout(() => {
    drawer.hidden = true;
    if (settingsOpenedFromSidebar) {
      settingsOpenedFromSidebar = false;
      openSidebar();
    }
  }, 620);
}
function closeSettings() {
  const drawer = $('#settingsDrawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  window.setTimeout(() => { drawer.hidden = true; }, 620);
}

function resetConversation() {
  if (!messagesEl) return;
  messagesEl.innerHTML = '';
  if (welcomeMarkup) {
    const template = document.createElement('template');
    template.innerHTML = welcomeMarkup.trim();
    messagesEl.appendChild(template.content.cloneNode(true));
  }
  renderTitle('گفتگوی جدید');
  closeSidebar();
  closeSettings();
}

function getCasualChatReply(userInput = '') {
  const text = String(userInput).trim().replace(/[؟?!.،]+$/g, '').trim();
  if (/^(?:سلام|درود|های|هلو|hello|hi)$/i.test(text)) return 'سلام! در خدمتم؛ بگو چه کاری انجام بدم.';
  if (/^(?:خوبی|خوبی شاین|حالت چطوره|حالت خوبه)$/i.test(text)) return 'آره، خوبم 😊 بگو ببینم چه کاری برات انجام بدم.';
  if (/^(?:چه خبر|خبری هست)$/i.test(text)) return 'همه‌چیز آماده‌ست. بگو چه کاری می‌خوای انجام بدم.';
  return null;
}

async function handleLocationRequest(userInput, options = {}, shaynCore = null) {
  try {
    const orchestrator = await multiAgentOrchestratorReady;
    if (!orchestrator) throw new Error('موتور عامل شاین بارگذاری نشد.');
    await orchestrator.initialize();
    const capability = { name: 'Location', enabled: true, requiredPermissions: [] };
    const locationResult = await orchestrator.delegateTask({ text: userInput }, capability);
    if (locationResult?.success) {
      try {
        const data = JSON.parse(String(locationResult.response));
        const parts = [];
        if (data.address) parts.push('آدرس تقریبی: ' + data.address);
        else if (data.city || data.region || data.country) parts.push('موقعیت تقریبی: ' + [data.city, data.region, data.country].filter(Boolean).join('، '));
        if (Number.isFinite(Number(data.latitude)) && Number.isFinite(Number(data.longitude))) {
          parts.push('مختصات: ' + Number(data.latitude).toFixed(6) + '، ' + Number(data.longitude).toFixed(6));
        }
        parts.push('روش تشخیص: ' + (data.source || 'خودکار'));
        if (data.accuracy) parts.push('دقت تقریبی: ' + Math.round(Number(data.accuracy)) + ' متر');
        const reply = parts.join('\\n');
        renderMessages(reply || String(locationResult.response), 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', reply || String(locationResult.response));
        if (voiceActive) speakShayn(reply || String(locationResult.response));
        return true;
      } catch (_) {
        const reply = String(locationResult.response || 'موقعیت دریافت شد.');
        renderMessages(reply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', reply);
        return true;
      }
    }
    const errorReply = locationResult?.error || 'موقعیت قابل دریافت نبود.';
    renderMessages(errorReply, 'system_error');
    if (shaynCore) await shaynCore.rememberConversation('assistant', errorReply);
    return true;
  } catch (locationError) {
    // اگر موتور عامل به هر دلیل بارگذاری نشد، موقعیت دقیق دستگاه را مستقیم از مرورگر می‌گیریم.
    try {
      if (!navigator.geolocation) throw new Error('مرورگر قابلیت موقعیت مکانی را ندارد.');
      renderMessages('در حال دریافت موقعیت دقیق دستگاه...', 'agent');
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000
        });
      });
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      let address = '';
      try {
        const response = await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' +
          encodeURIComponent(latitude) + '&lon=' + encodeURIComponent(longitude),
          { headers: { Accept: 'application/json' }, cache: 'no-store' }
        );
        if (response.ok) {
          const data = await response.json();
          address = data.display_name || data.address?.city || data.address?.town || data.address?.village || '';
        }
      } catch (_) {}
      const reply = [
        address ? 'آدرس تقریبی: ' + address : 'موقعیت دقیق دستگاه دریافت شد.',
        'مختصات: ' + latitude.toFixed(6) + '، ' + longitude.toFixed(6),
        'روش تشخیص: موقعیت دقیق دستگاه',
        'دقت تقریبی: ' + Math.round(position.coords.accuracy) + ' متر'
      ].join('\\n');
      renderMessages(reply, 'agent');
      if (shaynCore) await shaynCore.rememberConversation('assistant', reply);
      return true;
    } catch (directLocationError) {
      const code = directLocationError?.code;
      const errorReply = code === 1
        ? 'برای پیدا کردن لوکیشن زنده، اجازه دسترسی Location را برای شاین فعال کن و دوباره درخواست بده.'
        : 'تلاش برای پیدا کردن موقعیت ناموفق بود: ' + (directLocationError?.message || locationError?.message || locationError);
      renderMessages(errorReply, 'system_error');
      if (shaynCore) await shaynCore.rememberConversation('assistant', errorReply);
      return true;
    }
  }
}

async function directLiveMarketAnswer(text) {
  const value = String(text || '').trim();
  const names = [
    ['usd','دلار آمریکا'], ['eur','یورو'], ['gbp','پوند'], ['try','لیر'],
    ['aed','درهم'], ['chf','فرانک'], ['jpy','ین'], ['cad','دلار کانادا'], ['aud','دلار استرالیا']
  ];
  const match = names.find(([id, label]) => {
    if (id === 'usd') return /دلار(?!\s*(?:کانادا|استرالیا))/i.test(value) || /\busd\b/i.test(value);
    return new RegExp(label + '|\\b' + id + '\\b', 'i').test(value);
  });
  if (!match) return null;
  const [id, label] = match;
  const urls = [
    'https://nerkhara.com/api/v1/latest/' + id + '.json',
    'https://nerkhara.com/api/v1/latest.json'
  ];
  let item = null;
  let lastError = null;
  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      item = data?.item || (Array.isArray(data?.items) ? data.items.find(x => x?.id === id) : null);
      if (item) break;
    } catch (error) {
      lastError = error;
      try {
        const relay = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url);
        const response = await fetch(relay, { cache: 'no-store', headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const data = await response.json();
        item = data?.item || (Array.isArray(data?.items) ? data.items.find(x => x?.id === id) : null);
        if (item) break;
      } catch (relayError) {
        lastError = relayError;
      }
    }
  }
  const price = Number(item?.price);
  if (!Number.isFinite(price) || price <= 0) throw lastError || new Error('live_market_unavailable');
  const change = Number(item?.change_pct);
  const updated = item?.updated_utc ? new Date(item.updated_utc).toLocaleString('fa-IR') : new Date().toLocaleString('fa-IR');
  return 'الان قیمت ' + (id === 'usd' ? 'دلار' : label) + ' حدود ' + Math.round(price).toLocaleString('fa-IR') + ' تومان است.' +
    (Number.isFinite(change) ? ' تغییر ۲۴ ساعت: ' + change.toFixed(2) + '٪.' : '') +
    '\nزمان دریافت: ' + updated + '\nمنبع: NerkhAra (بازار آزاد تهران)';
}

async function directGroqVisionAnswer(imageData, userQuestion = '') {
  const apiKey = normalizeApiKey(
    window.GROQ_API_KEY
    || localStorage.getItem('shayn.groq_api_key')
    || localStorage.getItem('shayn.api_key.groq_api_key')
    || ''
  );
  if (!apiKey) throw new Error('کلید API Groq تنظیم نشده است.');
  const instruction = String(userQuestion || '').trim()
    ? 'به سؤال کاربر درباره این تصویر پاسخ بده: ' + String(userQuestion).trim()
    : 'این تصویر را دقیق و کوتاه به فارسی توصیف کن و فقط چیزهایی را بگو که واضحاً در تصویر دیده می‌شوند.';
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: [
        { type: 'text', text: instruction },
        { type: 'image_url', image_url: { url: imageData } }
      ] }],
      temperature: 0.25,
      max_completion_tokens: 350
    })
  });
  if (!response.ok) {
    let detail = '';
    try { const errorData = await response.json(); detail = errorData?.error?.message || ''; } catch (_) {}
    throw new Error('خطای بینایی Groq: ' + response.status + (detail ? ' — ' + detail : ''));
  }
  const data = await response.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Groq برای تصویر پاسخ قابل استفاده‌ای برنگرداند.');
  return reply;
}

function createImageDiagnostic(prompt) {
  const startedAt = performance.now();
  return {
    id: 'imgdiag_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
    prompt: String(prompt || '').slice(0, 500),
    startedAt,
    events: [],
    lastStage: 'شروع',
    finished: false
  };
}

function redactDiagnosticValue(value) {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return text
    .replace(/Bearer\s+r8_[A-Za-z0-9_-]+/gi, 'Bearer r8_***')
    .replace(/r8_[A-Za-z0-9_-]{8,}/g, 'r8_***')
    .slice(0, 800);
}

function addImageDiagnostic(diag, stage, status, detail = '', extra = {}) {
  if (!diag) return;
  const event = {
    atMs: Math.round(performance.now() - diag.startedAt),
    stage: String(stage),
    status: String(status),
    detail: redactDiagnosticValue(detail),
    ...extra
  };
  diag.lastStage = event.stage;
  diag.events.push(event);
  if (diag.events.length > 80) diag.events.shift();
  try { console.debug('[Shayn Image Diagnostic]', event); } catch (_) {}
}

function diagnosticErrorDetail(error) {
  if (!error) return 'خطای نامشخص';
  const parts = [error.name, error.message].filter(Boolean);
  return redactDiagnosticValue(parts.join(': '));
}

function responseDiagnostic(response, data = null) {
  const detail = data?.detail || data?.error?.message || data?.error || data?.message || data?.error?.detail || '';
  return {
    status: response?.status ?? null,
    statusText: response?.statusText || '',
    detail: redactDiagnosticValue(detail),
    requestId: response?.headers?.get?.('x-shayn-request-id') || '',
    stage: response?.headers?.get?.('x-shayn-stage') || '',
    upstreamStatus: response?.headers?.get?.('x-shayn-upstream-status') || ''
  };
}

function formatImageDiagnostic(diag, finalError = null) {
  const totalMs = Math.round(performance.now() - diag.startedAt);
  const lines = [
    'شناسه تشخیص: ' + diag.id,
    'زمان کل: ' + totalMs + 'ms',
    'آخرین مرحله: ' + diag.lastStage,
    'کلید Replicate: ' + (diag.keyPresent ? 'خوانده شد (مخفی)' : 'خوانده نشد'),
    'مسیر: ' + (diag.route || 'نامشخص')
  ];
  if (diag.predictionId) lines.push('Prediction ID: ' + diag.predictionId);
  if (diag.finalStatus) lines.push('وضعیت نهایی Prediction: ' + diag.finalStatus);
  if (finalError) lines.push('خطای نهایی: ' + diagnosticErrorDetail(finalError));
  lines.push('');
  lines.push('گزارش مرحله‌به‌مرحله:');
  diag.events.forEach((event, index) => {
    const icon = event.status === 'ok' ? '✅' : event.status === 'error' ? '❌' : event.status === 'warn' ? '⚠️' : '🔵';
    let line = (index + 1) + '. ' + icon + ' [' + event.atMs + 'ms] ' + event.stage + ' — ' + event.status;
    if (event.detail) line += ' — ' + event.detail;
    if (event.statusCode) line += ' | HTTP ' + event.statusCode;
    if (event.requestId) line += ' | RID ' + event.requestId;
    if (event.predictionStatus) line += ' | Prediction=' + event.predictionStatus;
    lines.push(line);
  });
  return lines.join('\n');
}

function showImageDiagnostic(diag, finalError = null) {
  const report = formatImageDiagnostic(diag, finalError);
  const safe = report.replace(/[&<>]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[ch]));
  $('#welcome')?.remove();
  if (!messagesEl) return;
  const row = document.createElement('div');
  row.className = 'msg msg--assistant';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  bubble.innerHTML =
    '<strong>🔎 گزارش عیب‌یابی ساخت تصویر</strong>' +
    '<details style="margin-top:8px">' +
      '<summary style="cursor:pointer">نمایش گزارش کامل</summary>' +
      '<pre style="white-space:pre-wrap;direction:rtl;text-align:right;font:12px/1.7 monospace;margin:10px 0 0">' + safe + '</pre>' +
    '</details>';
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  try {
    localStorage.setItem('shayn.last_image_diagnostic', JSON.stringify({
      ...diag,
      finishedAt: new Date().toISOString(),
      totalMs: Math.round(performance.now() - diag.startedAt),
      finalError: finalError ? diagnosticErrorDetail(finalError) : null
    }));
  } catch (_) {}
}

async function directReplicateImageAnswer(prompt) {
  const diag = createImageDiagnostic(prompt);
  window.__shaynLastImageDiagnostic = diag;

  const apiKey = normalizeApiKey(
    localStorage.getItem('shayn.replicate_api_key')
    || localStorage.getItem('shayn.api_key.replicate_api_key')
    || ''
  );
  diag.keyPresent = !!apiKey;
  addImageDiagnostic(diag, '۱. خواندن کلید Replicate', apiKey ? 'ok' : 'error',
    apiKey ? 'کلید خوانده شد؛ مقدار کلید در گزارش نمایش داده نمی‌شود.' : 'کلید Replicate در localStorage پیدا نشد.');
  if (!apiKey) {
    const error = new Error('کلید Replicate تنظیم نشده است.');
    showImageDiagnostic(diag, error);
    throw error;
  }
  if (!apiKey.startsWith('r8_')) {
    const error = new Error('فرمت کلید Replicate نامعتبر است؛ کلید باید با r8_ شروع شود.');
    showImageDiagnostic(diag, error);
    throw error;
  }

  const proxyEnabled = isProxyEnabled();
  const configuredProxyUrl = getProxyUrl() || 'https://muddy-dust-a7f1.ismayelgafgaz1370.workers.dev';
  const directTarget = 'https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions';
  const relayTarget = configuredProxyUrl + '/v1/replicate/v1/models/black-forest-labs/flux-schnell/predictions';
  const headers = {
    Authorization: 'Bearer ' + apiKey,
    'Content-Type': 'application/json',
    Prefer: 'wait=60',
    'Cancel-After': '90s'
  };
  const body = JSON.stringify({ input: { prompt: String(prompt || '').trim() } });

  diag.route = proxyEnabled ? 'Shayn Worker (Proxy روشن)' : 'Direct → Shayn Worker fallback';
  addImageDiagnostic(diag, '۲. آماده‌سازی درخواست', 'ok',
    'مدل black-forest-labs/flux-schnell آماده شد؛ Prefer=wait=60؛ توکن هرگز در گزارش ذخیره نمی‌شود.');

  async function request(url, mode) {
    const requestStarted = performance.now();
    addImageDiagnostic(diag, '۳. ارسال درخواست ' + mode, 'info', url.replace(apiKey, '***'));
    try {
      const response = await fetch(url, { method: 'POST', headers, body, cache: 'no-store' });
      let data = null;
      try { data = await response.clone().json(); } catch (_) {}
      const meta = responseDiagnostic(response, data);
      meta.elapsedMs = Math.round(performance.now() - requestStarted);
      if (response.ok) {
        addImageDiagnostic(diag, '۳. پاسخ درخواست ' + mode, 'ok',
          'Prediction ایجاد شد یا در حال شروع است.', {
            statusCode: response.status,
            requestId: meta.requestId,
            predictionStatus: data?.status || '',
            elapsedMs: meta.elapsedMs
          });
        return { response, data, mode, meta };
      }
      addImageDiagnostic(diag, '۳. پاسخ درخواست ' + mode, 'error',
        meta.detail || meta.statusText || 'HTTP error', {
          statusCode: response.status,
          requestId: meta.requestId,
          elapsedMs: meta.elapsedMs
        });
      return { response: null, data, mode, meta, httpError: meta };
    } catch (error) {
      addImageDiagnostic(diag, '۳. خطای شبکه ' + mode, 'error', diagnosticErrorDetail(error));
      return { response: null, mode, networkError: error };
    }
  }

  let result;
  if (proxyEnabled) {
    result = await request(relayTarget, 'Shayn Worker');
  } else {
    result = await request(directTarget, 'Direct Replicate');
    if (!result.response) {
      addImageDiagnostic(diag, '۴. تغییر مسیر خودکار', 'warn',
        'اتصال مستقیم ناموفق بود؛ شاین مسیر خودش را از طریق Worker امتحان می‌کند.');
      result = await request(relayTarget, 'Shayn Worker fallback');
    }
  }

  if (!result.response) {
    if (!proxyEnabled && result.networkError) {
      const healthStarted = performance.now();
      const healthUrl = configuredProxyUrl + '/health';
      addImageDiagnostic(diag, '۴. بررسی سلامت Shayn Worker', 'info', healthUrl);
      try {
        const healthResponse = await fetch(healthUrl, { method: 'GET', cache: 'no-store' });
        let healthData = null;
        try { healthData = await healthResponse.clone().json(); } catch (_) {}
        const healthMeta = responseDiagnostic(healthResponse, healthData);
        healthMeta.elapsedMs = Math.round(performance.now() - healthStarted);
        if (healthResponse.ok) {
          addImageDiagnostic(diag, '۴. بررسی سلامت Shayn Worker', 'ok',
            'Worker پاسخ داد؛ build=' + (healthData?.build || 'نامشخص') + '؛ رله Replicate=' + (healthData?.replicateRelay ? 'فعال' : 'نامشخص') + '.', {
              statusCode: healthResponse.status, elapsedMs: healthMeta.elapsedMs, requestId: healthMeta.requestId
            });
        } else {
          addImageDiagnostic(diag, '۴. بررسی سلامت Shayn Worker', 'error',
            'Worker پاسخ HTTP ناموفق داد: ' + (healthMeta.detail || healthMeta.statusText || 'HTTP error'), {
              statusCode: healthResponse.status, elapsedMs: healthMeta.elapsedMs, requestId: healthMeta.requestId
            });
        }
      } catch (healthError) {
        addImageDiagnostic(diag, '۴. بررسی سلامت Shayn Worker', 'error',
          'خود Worker قابل دسترسی نیست؛ قبل از رسیدن درخواست به Replicate متوقف می‌شود. ' + diagnosticErrorDetail(healthError), {
            elapsedMs: Math.round(performance.now() - healthStarted)
          });
      }
    }
    const error = result.httpError
      ? new Error('HTTP ' + result.httpError.status + (result.httpError.detail ? ' — ' + result.httpError.detail : ''))
      : result.networkError || new Error('Worker/Replicate قابل دسترسی نیست.');
    addImageDiagnostic(diag, '۵. توقف قبل از Prediction', 'error', diagnosticErrorDetail(error));
    showImageDiagnostic(diag, error);
    throw error;
  }

  let prediction = result.data;
  if (!prediction) {
    try { prediction = await result.response.json(); }
    catch (error) {
      addImageDiagnostic(diag, '۵. خواندن پاسخ Prediction', 'error', diagnosticErrorDetail(error));
      showImageDiagnostic(diag, error);
      throw error;
    }
  }

  diag.predictionId = prediction?.id || '';
  diag.finalStatus = prediction?.status || '';
  addImageDiagnostic(diag, '۵. دریافت Prediction', prediction?.id ? 'ok' : 'error',
    prediction?.id ? 'Prediction ID دریافت شد.' : 'پاسخ Replicate/Worker فاقد Prediction ID است.', {
      predictionStatus: prediction?.status || 'unknown'
    });

  if (!prediction?.id) {
    const detail = prediction?.detail || prediction?.error?.message || prediction?.error || 'Prediction ID دریافت نشد.';
    const error = new Error(redactDiagnosticValue(detail));
    showImageDiagnostic(diag, error);
    throw error;
  }

  if (!['succeeded','failed','canceled'].includes(prediction.status)) {
    addImageDiagnostic(diag, '۶. انتظار برای تکمیل Prediction', 'info',
      'شاین وضعیت Prediction را تا ۳۰ بار بررسی می‌کند؛ هر بررسی حدود ۱.۲ ثانیه فاصله دارد.');
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 1200));
      const pollUrl = prediction.urls?.get || ('https://api.replicate.com/v1/predictions/' + prediction.id);
      const directPoll = pollUrl;
      const shaynPoll = configuredProxyUrl + '/v1/replicate' + new URL(pollUrl).pathname + new URL(pollUrl).search;
      let poll = null;
      let pollMode = relayModeForPrediction(result.mode);

      const pollRequest = async (url, mode) => {
        const pollStarted = performance.now();
        try {
          const response = await fetch(url, {
            method: 'GET',
            headers: { Authorization: 'Bearer ' + apiKey },
            cache: 'no-store'
          });
          let data = null;
          try { data = await response.clone().json(); } catch (_) {}
          const meta = responseDiagnostic(response, data);
          meta.elapsedMs = Math.round(performance.now() - pollStarted);
          if (!response.ok) {
            addImageDiagnostic(diag, '۶. بررسی Prediction #' + (attempt + 1) + ' — ' + mode, 'error',
              meta.detail || meta.statusText || 'HTTP error', {
                statusCode: response.status, requestId: meta.requestId, elapsedMs: meta.elapsedMs
              });
            return { response: null, data, meta, error: new Error('HTTP ' + response.status + (meta.detail ? ' — ' + meta.detail : '')) };
          }
          addImageDiagnostic(diag, '۶. بررسی Prediction #' + (attempt + 1) + ' — ' + mode, 'ok',
            'وضعیت: ' + (data?.status || 'unknown'), {
              statusCode: response.status, requestId: meta.requestId, predictionStatus: data?.status || '', elapsedMs: meta.elapsedMs
            });
          return { response, data, meta };
        } catch (error) {
          addImageDiagnostic(diag, '۶. خطای شبکه Prediction #' + (attempt + 1) + ' — ' + mode, 'error', diagnosticErrorDetail(error));
          return { response: null, error };
        }
      };

      if (result.mode === 'Shayn Worker' || result.mode === 'Shayn Worker fallback') {
        poll = await pollRequest(shaynPoll, 'Shayn Worker');
      } else {
        poll = await pollRequest(directPoll, 'Direct Replicate');
        if (!poll.response) {
          poll = await pollRequest(shaynPoll, 'Shayn Worker fallback');
        }
      }

      if (!poll?.response) {
        const error = poll?.error || new Error('اتصال برای بررسی وضعیت Prediction قطع شد.');
        addImageDiagnostic(diag, '۶. توقف Polling', 'error', diagnosticErrorDetail(error));
        showImageDiagnostic(diag, error);
        throw error;
      }

      prediction = poll.data;
      diag.finalStatus = prediction?.status || '';
      if (['succeeded','failed','canceled'].includes(prediction?.status)) break;
    }
  }

  if (prediction.status !== 'succeeded') {
    const detail = prediction?.error?.message || prediction?.error || prediction?.detail || prediction?.status || 'خطای نامشخص';
    const error = new Error('Prediction موفق نشد: ' + redactDiagnosticValue(detail));
    addImageDiagnostic(diag, '۷. نتیجه Prediction', 'error', diagnosticErrorDetail(error), {
      predictionStatus: prediction?.status || ''
    });
    showImageDiagnostic(diag, error);
    throw error;
  }

  const output = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  if (!output) {
    const error = new Error('Prediction موفق شد اما خروجی تصویر ندارد.');
    addImageDiagnostic(diag, '۸. دریافت خروجی تصویر', 'error', diagnosticErrorDetail(error));
    showImageDiagnostic(diag, error);
    throw error;
  }

  const outputUrl = String(output);
  let outputHost = '';
  try { outputHost = new URL(outputUrl).hostname; } catch (_) {}
  addImageDiagnostic(diag, '۸. دریافت خروجی تصویر', 'ok',
    'آدرس خروجی دریافت شد؛ دامنه: ' + (outputHost || 'نامشخص'));
  diag.finished = true;
  diag.finalStatus = 'succeeded';
  addImageDiagnostic(diag, '۹. تحویل تصویر به رابط شاین', 'ok', 'تصویر برای نمایش به رابط کاربری تحویل داده شد.');
  return outputUrl;
}

function relayModeForPrediction(mode) {
  return mode;
}

function renderGeneratedImage(imageUrl, prompt) {
  if (!messagesEl || !imageUrl) return;
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg msg--assistant';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  const image = document.createElement('img');
  image.src = imageUrl;
  image.alt = prompt || 'تصویر ساخته‌شده با هوش مصنوعی';
  image.loading = 'lazy';
  image.style.maxWidth = '100%';
  image.style.borderRadius = '14px';
  image.style.display = 'block';
  image.onload = () => {
    const diag = window.__shaynLastImageDiagnostic;
    if (diag) addImageDiagnostic(diag, '۹. نمایش تصویر در رابط', 'ok', 'مرورگر تصویر خروجی را با موفقیت بارگذاری کرد.');
  };
  image.onerror = () => {
    const diag = window.__shaynLastImageDiagnostic;
    if (diag) {
      addImageDiagnostic(diag, '۹. نمایش تصویر در رابط', 'error', 'Prediction موفق بود اما مرورگر نتوانست فایل تصویر را نمایش دهد. دامنه خروجی: ' + (() => { try { return new URL(imageUrl).hostname; } catch (_) { return 'نامشخص'; } })());
      showImageDiagnostic(diag, new Error('فایل خروجی ساخته شد اما نمایش تصویر در مرورگر شکست خورد.'));
    }
  };
  bubble.appendChild(image);
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function directOpenAIVisionAnswer(imageData, userQuestion = '') {
  const apiKey = normalizeApiKey(
    localStorage.getItem('shayn.openai_api_key')
    || localStorage.getItem('shayn.api_key.openai_api_key')
    || ''
  );
  if (!apiKey || !/^sk-[A-Za-z0-9_-]+$/.test(apiKey)) {
    throw new Error('کلید معتبر OpenAI تنظیم نشده است. کلید OpenAI باید با sk- شروع شود.');
  }
  const instruction = String(userQuestion || '').trim()
    ? 'به سؤال کاربر درباره این تصویر پاسخ بده: ' + String(userQuestion).trim()
    : 'این تصویر را دقیق و کوتاه به فارسی توصیف کن و فقط چیزهایی را بگو که واضحاً در تصویر دیده می‌شوند.';
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      input: [{
        role: 'user',
        content: [
          { type: 'input_text', text: instruction },
          { type: 'input_image', image_url: imageData }
        ]
      }],
      max_output_tokens: 350
    })
  });
  if (!response.ok) {
    let detail = '';
    try { const errorData = await response.json(); detail = errorData?.error?.message || ''; } catch (_) {}
    throw new Error('خطای بینایی OpenAI: ' + response.status + (detail ? ' — ' + detail : ''));
  }
  const data = await response.json();
  const reply = data.output_text?.trim()
    || data.output?.flatMap(item => item.content || []).find(item => item.type === 'output_text')?.text?.trim();
  if (!reply) throw new Error('OpenAI برای تصویر پاسخ قابل استفاده‌ای برنگرداند.');
  return reply;
}

async function handleUserInput(userInput, options = {}) {
  if (!userInput) return;
  renderMessages(userInput, 'user');


  const originalUserInput = String(userInput).trim();

  // If the user refers to the most recently sent image, send that actual image
  // back to the Vision Agent instead of asking the normal text model to guess.
  const asksAboutLastImage = !!lastImageContext && /(?:تحلیل|بررسی|توضیح|توصیف|ببین|بگو.*عکس|عکس.*چی|این عکس|همین عکس|تصویر|عکسش)/i.test(originalUserInput);
  if (asksAboutLastImage) {
    renderTitle('در حال تحلیل تصویر...');
    try {
      let reply = null;
      const wantsDeepVisionAgent = /(?:بیشتر|دقیق(?:تر)?|عمیق(?:تر)?|جزئی(?:ات)?|موشکاف(?:ی)?|تخصصی|حرفه(?:ای)?|کامل(?:تر)?|ادامه\s*(?:بررسی|تحلیل)|تحلیل\s*(?:بیشتر|دقیق|عمیق)|بررسی\s*(?:بیشتر|دقیق|عمیق)|با\s*ایجنت|از\s*ایجنت)/i.test(originalUserInput);

      // Normal image questions stay on Shayn's direct Vision path first.
      // An Agent is promoted only when the user explicitly asks for deeper analysis.
      if (!wantsDeepVisionAgent) {
        try {
          reply = await directGroqVisionAnswer(lastImageContext.dataUrl, originalUserInput);
        } catch (groqError) {
          console.warn('Direct Shayn Vision failed; using OpenAI Vision fallback:', groqError);
          try {
            reply = await directOpenAIVisionAnswer(lastImageContext.dataUrl, originalUserInput);
          } catch (openaiError) {
            console.warn('Direct Vision fallback failed; trying Vision Agent:', openaiError);
          }
        }
      }

      if (!reply) {
        const module = await visionAgentReady;
        visionAgent = module?.visionAgent || visionAgent;
        if (visionAgent) reply = await visionAgent.analyzeImage(lastImageContext.dataUrl, originalUserInput);
      }

      if (!reply) throw new Error('هیچ مسیر بینایی در دسترس نبود.');
      renderMessages(reply, 'agent');
      const core = await shaynCoreReady;
      if (core) await core.rememberConversation('assistant', reply);
      if (voiceActive) speakShayn(reply);
    } catch (error) {
      reportShaynError(error, { category: 'تحلیل تصویر', operation: 'تحلیل تصویر ورودی' });
      renderMessages('تصویر رو دارم، ولی تحلیلش الان انجام نشد: ' + (error?.message || 'خطای نامشخص') + ' اگر کلید Groq تنظیم نشده، اول کلید Groq را در تنظیمات شاین ذخیره کن.', 'system_error');
    } finally {
      renderTitle('گفتگوی جدید');
      renderAll();
    }
    return;
  }
  const colloquialUnderstanding = await colloquialUnderstandingReady;
  // First pass is deliberately cheap; it gives us a safe canonical form for command routing.
  const firstUnderstood = colloquialUnderstanding
    ? colloquialUnderstanding.understand(originalUserInput)
    : { canonicalText: originalUserInput, intent: 'unknown', confidence: 0, signals: [], entities: [], keywords: [] };
  let understood = firstUnderstood;
  let routingText = understood.canonicalText || originalUserInput;

  // Memory commands must bypass the LLM completely. This is a safe fallback
  // so a failed Shayn Core module cannot turn a memory request into a generic answer.
  const memoryManagerDirect = await memoryManagerReady;
  const memoryText = String(routingText).trim();
  const rememberMatch = memoryText.match(/^(?:یادت\s*(?:باشه|بمونه)|به خاطر بسپار|ذخیره کن)\s*[:：-]?\s*(.+)$/i);
  if (rememberMatch && memoryManagerDirect) {
    const fact = rememberMatch[1].trim();
    const saved = await memoryManagerDirect.saveMemory(
      'user_note:' + fact.slice(0, 100),
      fact,
      'personal_knowledge',
      'explicit_user_request',
      5
    );
    const reply = saved.success
      ? 'باشه، این مورد را در حافظه بلندمدتم ذخیره کردم.'
      : 'ذخیره در حافظه انجام نشد: ' + (saved.error || 'خطای ذخیره‌ساز');
    renderMessages(reply, 'agent');
    renderTitle('گفتگوی جدید');
    renderAll();
    return;
  }
  if (/^(?:(?:چی|چ[یی])\s*(?:از من\s*)?(?:می[‌ ]دونی|یادت\s*(?:ه|مونده)|یادت\s*ه|یادت\s*مونده)|چه چیزهایی از من یادت(?:ه|مونده)|چی\s*یادت\s*(?:مونده|ه)|یادت\s*چی(?:ه|مونده|یادت\s*ه)|حافظه[‌ ]ات رو نشون بده|حافظه\s*منو\s*(?:نشون بده|بگو)|از من چی یادت مونده)\s*(?:بگو|رو\s*بگو)?\s*[؟?]?$/i.test(memoryText) && memoryManagerDirect) {
    const result = await memoryManagerDirect.listMemories('personal_knowledge', 100);
    const notes = result.memories.slice(0, 30).map(item => {
      const content = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      return '• ' + content;
    });
    const reply = notes.length
      ? 'این موارد را در حافظه بلندمدتم دارم:\n' + notes.join('\n')
      : 'هنوز یادداشت بلندمدت مشخصی درباره‌ات ذخیره نشده است.';
    renderMessages(reply, 'agent');
    renderTitle('گفتگوی جدید');
    renderAll();
    return;
  }

  // Location is self-first too. Use the device/browser directly; do not wake
  // an Agent unless the user explicitly asks for more effort.
  if (/موقعیت|لوکیشن|location/i.test(routingText)) {
    const wantsLocationAgent = /(?:بیشتر تلاش کن|تلاش بیشتر|دقیق(?:تر)?|عمیق(?:تر)?|از ایجنت|با ایجنت|چند ایجنت|خودت پیگیری کن)/i.test(originalUserInput);
    renderTitle('در حال پیدا کردن موقعیت...');
    if (wantsLocationAgent) {
      const shaynCoreForLocation = await shaynCoreReady;
      return handleLocationRequest(userInput, options, shaynCoreForLocation);
    }
    try {
      if (!navigator.geolocation) throw new Error('موقعیت‌یابی دستگاه در این مرورگر در دسترس نیست.');
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
      });
      const { latitude, longitude, accuracy } = position.coords;
      let address = '';
      try {
        const response = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + encodeURIComponent(latitude) + '&lon=' + encodeURIComponent(longitude), { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          address = data.display_name || [data.address?.city, data.address?.state, data.address?.country].filter(Boolean).join('، ');
        }
      } catch (_) {}
      const reply = address
        ? 'موقعیت فعلی‌ات: ' + address + (accuracy ? '\nدقت تقریبی: ' + Math.round(accuracy) + ' متر' : '')
        : 'مختصات فعلی: ' + latitude.toFixed(6) + '، ' + longitude.toFixed(6);
      renderMessages(reply, 'agent');
      if (shaynCore) await shaynCore.rememberConversation('assistant', reply);
      if (voiceActive) speakShayn(reply);
    } catch (error) {
      reportShaynError(error, { category: 'موقعیت دستگاه', operation: 'موقعیت‌یابی مستقیم بدون Agent' });
      renderMessages('موقعیت دستگاه را نتوانستم مستقیم دریافت کنم. اگر می‌خواهی مسیرهای بیشتری را امتحان کنم، بگو «بیشتر تلاش کن».', 'system_error');
    } finally {
      renderTitle('گفتگوی جدید');
      renderAll();
    }
    return;
  }

  // Execution routing belongs to Shayn Core. Do not hard-code one financial
  // response here; otherwise USD/EUR/USDT and other commands get collapsed into
  // the same reply before the central executor can understand the user's intent.
  // مکالمه‌های کوتاه و عادی نباید بی‌دلیل به Groq وابسته باشند.
  // Deterministic web-search routing: explicit «بگرد/جستجو/پیدا کن/درباره ... پیدا کن» must reach the real web engine before ordinary chat.
  const explicitWebSearch = /(?:بگرد|جستجو\s*کن|جست‌وجو\s*کن|روی\s*اینترنت\s*(?:بگرد|پیدا)|در\s*اینترنت\s*(?:بگرد|پیدا)|درباره\s+.+\s+پیدا\s*کن|اطلاعات\s+.+\s+پیدا\s*کن)/i.test(originalUserInput);
  if (explicitWebSearch) {
    renderTitle('در حال جست‌وجو در اینترنت...');
    try {
      if (!shaynServices?.webSearchEngine) throw new Error('موتور جست‌وجوی وب بارگذاری نشده است.');
      const data = await shaynServices.webSearchEngine.search(originalUserInput, { max_results: 7, cacheTtlMs: 0 });
      const lines = (data.results || []).slice(0, 7).map((item, index) =>
        (index + 1) + '. ' + (item.title || 'بدون عنوان') + '\n' + (item.content || '') + '\nمنبع: ' + (item.url || '')
      ).join('\n\n');
      const reply = normalizeAssistantText([data.answer || 'نتایج جست‌وجوی اینترنت:', lines].filter(Boolean).join('\n\n'));
      renderMessages(reply || 'چیزی قابل استفاده پیدا نکردم.', 'agent');
      if (shaynCore) await shaynCore.rememberConversation('assistant', reply);
    } catch (error) {
      reportShaynError(error, { category: 'جست‌وجوی وب', operation: 'جست‌وجوی اینترنت' });
      renderMessages('جست‌وجوی اینترنت فعلاً به منبع جست‌وجو وصل نیست. اگر Tavily یا Brave را وصل کنی، جست‌وجوی کامل وب فعال می‌شود.', 'system_error');
    } finally {
      renderTitle('گفتگوی جدید');
      renderAll();
    }
    return;
  }

  const imageGenerationRequest = /(?:عکس|تصویر|نقاشی|پوستر|تصویرسازی)\s*(?:بده|می‌خوام|میخوام|لازم دارم|نشون بده|ارسال کن|بفرست|بساز|ایجاد کن|تولید کن|درست کن|بکش)|(?:عکس|تصویر|نقاشی|پوستر|تصویرسازی)\s+.+|(?:بساز|ایجاد کن|تولید کن|بکش|درست کن)\s+(?:یه\s+|یک\s+)?(?:عکس|تصویر|نقاشی|پوستر|تصویرسازی)/i.test(originalUserInput);
  if (imageGenerationRequest) {
    renderTitle('در حال ساخت تصویر...');
    try {
      const imageUrl = await directReplicateImageAnswer(originalUserInput);
      renderGeneratedImage(imageUrl, originalUserInput);
      const core = await shaynCoreReady;
      if (core) await core.rememberConversation('assistant', 'تصویر ساخته شد.');
    } catch (error) {
      reportShaynError(error, { category: 'ساخت تصویر', operation: 'تولید تصویر با Replicate' });
      renderMessages('ساخت تصویر انجام نشد: ' + (error?.message || 'خطای نامشخص') + ' اگر کلید Replicate تنظیم نشده، آن را در تنظیمات شاین ذخیره کن.', 'system_error');
    } finally {
      renderTitle('گفتگوی جدید');
      renderAll();
    }
    return;
  }
  const casualReply = getCasualChatReply(originalUserInput);
  if (casualReply) {
    renderMessages(casualReply, 'agent');
    const shaynCoreForChat = await shaynCoreReady;
    if (shaynCoreForChat) await shaynCoreForChat.rememberConversation('assistant', casualReply);
    if (voiceActive) speakShayn(casualReply);
    renderTitle('گفتگوی جدید');
    renderAll();
    return;
  }
  renderTitle('در حال پردازش...');
  try {
    const shaynCore = await shaynCoreReady;
    if (shaynCore) await shaynCore.rememberConversation('user', originalUserInput);
    const needsLiveData = /(?:قیمت|نرخ)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم|سولانا|پپه|pepe)|(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم|سولانا|پپه|pepe)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:چنده|چند است|چقدر(?:ه| است)?)/i.test(userInput) || shaynServices?.isLiveInformationQuestion?.(routingText) === true;
    let coreResult = null;
    if (shaynCore) {
      try {
        coreResult = await shaynCore.execute({ text: routingText, originalText: originalUserInput, colloquialIntent: understood.intent, colloquialConfidence: understood.confidence });
      } catch (coreError) {
        if (!needsLiveData) throw coreError;
        console.warn('Shayn Core live lookup failed; trying direct web search:', coreError?.message || coreError);
      }
      if (coreResult !== null && coreResult !== undefined && coreResult !== false) {
      if (voiceActive) voiceDiagnostic('۶/۸ پاسخ هسته شاین', String(coreResult).slice(0, 120));
        const coreReply = normalizeAssistantText(typeof coreResult === 'string' ? coreResult : JSON.stringify(coreResult));
        renderMessages(coreReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', coreReply);
        if (voiceActive) speakShayn(coreReply);
        return;
      }
    }

    // Never let ordinary chat invent an answer for a question that requires current information.
    if (needsLiveData) {
      try {
        const directLiveReply = await directLiveMarketAnswer(routingText);
        if (directLiveReply) {
          renderMessages(directLiveReply, 'agent');
          if (shaynCore) await shaynCore.rememberConversation('assistant', directLiveReply);
          if (voiceActive) speakShayn(directLiveReply);
          return;
        }
        if (!shaynServices?.webSearchEngine) throw new Error('موتور جست‌وجوی وب بارگذاری نشده است.');
        let liveDataText = null;
        try {
          if (shaynServices?.liveDataRouter) liveDataText = await shaynServices.liveDataRouter.answer(routingText);
        } catch (_) {}
        if (liveDataText) {
          // Live-data replies should sound like a real Persian chat, not a report.
          const naturalLiveReply = normalizeAssistantText(String(liveDataText)
            .replace(/^قیمت لحظه‌ای تتر \(USDT\):/i, 'الان تتر')
            .replace(/^قیمت لحظه‌ای /i, 'الان قیمت ')
            .replace(/\nمنبع داده: [^\n]+/gi, '')
            .replace(/\nزمان دریافت: [^\n]+/gi, '')
            .replace(/\nتغییر ۲۴ ساعت:/gi, ' — تغییر ۲۴ ساعت:')
            .trim());
          renderMessages(naturalLiveReply, 'agent');
          if (shaynCore) await shaynCore.rememberConversation('assistant', liveDataText);
          if (voiceActive) speakShayn(liveDataText);
          return;
        }
        const liveData = await shaynServices.webSearchEngine.search(routingText, { max_results: 7, cacheTtlMs: 0 });
        const liveResults = (liveData.results || []).slice(0, 7);
        const liveLines = liveResults.map((item, index) =>
          (index + 1) + '. ' + (item.title || 'بدون عنوان') + '\\n' +
          (item.content || '') + '\\nمنبع: ' + (item.url || '')
        ).join('\\n\\n');
        const liveAnswer = [liveData.answer || 'نتایج جست‌وجوی زنده:', liveLines].filter(Boolean).join('\\n\\n');
        const liveReply = normalizeAssistantText(liveAnswer || 'جست‌وجوی زنده انجام شد، اما منبع قابل استفاده‌ای برنگشت.');
        renderMessages(liveReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', liveReply);
        if (voiceActive) speakShayn(liveReply);
      } catch (liveError) {
        const requestedAsset = /یورو|\beur\b/i.test(routingText) ? 'یورو' : /دلار(?!\s*کانادا)|\busd\b/i.test(routingText) ? 'دلار' : /پوند|\bgbp\b/i.test(routingText) ? 'پوند' : /لیر|\btry\b/i.test(routingText) ? 'لیر' : /تتر|\busdt\b/i.test(routingText) ? 'تتر' : 'این قیمت';
        renderMessages('یه لحظه، منبع زنده قیمت ' + requestedAsset + ' جواب نداد 😅 الان نتونستم قیمت دقیق ' + requestedAsset + ' رو بگیرم. دوباره چکش می‌کنم.', 'system_error');
      }
      return;
    }

    const memoryContext = shaynCore ? await shaynCore.getMemoryContext(originalUserInput, { maxItems: 10 }) : '';
    let recentConversation = '';
    if (shaynCore) {
      try {
        const recent = await shaynCore.getMemoryContext('', { type: 'conversation', maxItems: 12 });
        recentConversation = String(recent || '').slice(-12000);
      } catch (_) {}
    }

    // Second pass: resolve «همونو / اون / قبلی / ادامه بده» against the actual recent conversation.
    // The original wording remains untouched for the final LLM user message.
    if (colloquialUnderstanding) {
      understood = colloquialUnderstanding.understand(originalUserInput, { context: recentConversation });
      routingText = understood.canonicalText || originalUserInput;
    }

    const colloquialContext = understood.intent !== 'unknown' || understood.semanticSummary
      ? '\n\nفهم معنایی و محاوره‌ای شاین:\n' +
        'خلاصه برداشت: ' + (understood.semanticSummary || '') + '\n' +
        'نیت: ' + understood.intent + ' (اعتماد: ' + Math.round((understood.confidence || 0) * 100) + '%)\n' +
        'عبارت استانداردشده: ' + understood.canonicalText + '\n' +
        'کلیدواژه‌ها: ' + (understood.keywords || []).join('، ') + '\n' +
        'موجودیت‌ها: ' + (understood.entities || []).map(e => e.type + '=' + e.value).join('، ') + '\n' +
        'ارجاع: ' + (understood.reference ? (understood.reference.candidate || understood.reference.type) : 'ندارد') + '\n' +
        'نشانه‌ها: ' + (understood.signals || []).join('، ') + '\n' +
        'کنش گفتاری: ' + (understood.speechAct || 'نامشخص') + '\n' +
        'نوع سؤال: ' + (understood.questionType || 'none') + '\n' +
        'گفتار: ' + (understood.speechAct || 'نامشخص') + '\n' +
        'نوع عبارت: ' + (understood.phraseTypes || []).join('، ') + '\n' +
        'موضوع: ' + (understood.subjects || []).join('، ') + '\n' +
        'رابطه: ' + (understood.relations || []).join('، ') + '\n' +
        'محدودیت‌ها: ' + (understood.constraints || []).join('، ') + '\n' +
        'زمان: ' + (understood.temporalIntent || 'نامشخص') + ' | شرطی: ' + (understood.conditional ? 'بله' : 'خیر') + '\n' +
        'هدف اصلاح: ' + (understood.correctionTarget || 'ندارد') + '\n' +
        'هدف مقایسه: ' + (understood.comparisonTarget || 'ندارد') + '\n' +
        'رابط گفتاری: ' + (understood.discourseMarker ? 'بله' : 'خیر') + ' | اقدام محاوره‌ای: ' + (understood.colloquialAction ? 'بله' : 'خیر') + ' | اشاره مستقیم: ' + (understood.directReference ? 'بله' : 'خیر') + ' | قید تعداد: ' + (understood.quantityCue ? 'بله' : 'خیر') + ' | لحن: ' + (understood.tone || 'neutral') + ' | شوخی: ' + (understood.playful ? 'بله' : 'خیر') + '\n' +
        'نقش پیام: ' + (understood.conversationRole || 'پیام کاربر') + ' | نقش‌های زمینه: ' + ((understood.contextRoles || []).join('، ') || 'نامشخص') + ' | نقل‌قول/گزارش پاسخ شاین: ' + (understood.quotedMessage ? 'بله' : 'خیر') + ' | سؤال درباره پاسخ: ' + (understood.metaQuestion ? 'بله' : 'خیر') + ' | اعتراض/اصلاح پاسخ: ' + (understood.isUserCorrectingAssistant ? 'بله' : 'خیر') + '\n' +
        'نامزدهای نیت: ' + (understood.intentCandidates || []).join('، ') + '\n' +
        'منفی: ' + (understood.negated ? 'بله' : 'خیر') + ' | مؤدبانه: ' + (understood.polite ? 'بله' : 'خیر') + ' | فوری: ' + (understood.urgent ? 'بله' : 'خیر') + '\n' +
        (understood.needsClarification ? 'ابهام: ' + (understood.ambiguity?.reason || 'نیاز به شفاف‌سازی') + '\n' : '')
      : '';
    const systemPrompt = 'تو «شاین» هستی؛ دستیار هوشمند اختصاصی کاربر. هویت تو شاین است و هرگز خودت را ChatGPT، OpenAI یا Groq معرفی نکن. سرویس‌های هوش مصنوعی فقط موتور فنی هستند، نه هویت تو. پاسخ‌ها را کامل فارسی بده مگر کاربر زبان دیگری بخواهد. صادق باش و هرگز کاری را که واقعاً انجام نشده، انجام‌شده معرفی نکن. درخواست فعلی را بر اساس معنای آن، نه صرفاً کلمات، تفسیر کن. غلط تایپی، محاوره، لهجه نوشتاری، کوتاه‌نویسی، جمله ناقص، ضمیر، حذف فاعل/مفعول و ارجاع به پیام‌های قبلی را در نظر بگیر. بین «نیت»، «کنش گفتاری» و «کلمات ظاهری» تفاوت بگذار؛ برای مثال سؤال توانایی، سؤال اطلاعاتی، درخواست انجام کار، تأیید، لغو و ادامه‌دادن را از هم تشخیص بده. منفی‌بودن جمله را جدی بگیر و دستور منفی را به اقدام مثبت تبدیل نکن. اگر کاربر مؤدبانه، عجولانه، شوخی‌وار یا اصطلاحی حرف زد، منظور عملی او را حفظ کن. شرط‌ها، محدودیت‌ها، استثناها، ترجیح‌ها، زمان، اصلاح حرف قبلی و مقایسه را هم بخشی از دستور بدان. اگر کاربر گفت «فقط»، «بدون»، «به‌جز»، «اگر شد» یا مشابه آن، آن قید را حذف نکن. اگر کاربر حرف قبلی خودش را اصلاح کرد، برداشت جدید را جایگزین برداشت قبلی کن و به عبارت اصلاح‌شده اولویت کامل بده. در ارجاع‌هایی مثل «همونو»، «اون کار»، «قبلی» و «ادامه بده»، آخرین درخواست عملیِ خود کاربر را بر آخرین پاسخ شاین ترجیح بده. اگر پیام کوتاه به زمینه وابسته است، از آخرین موضوع مرتبط استفاده کن، نه صرفاً آخرین جمله. همچنین بین پیام واقعی کاربر و متن نقل‌شده/گزارش‌شده از شاین فرق بگذار؛ اگر کاربر چند خط از گفت‌وگوی خودش با شاین را فرستاد، برچسب‌های «کاربر»، «شاین»، «user»، «assistant» و نشانه‌های پاسخ شاین را تشخیص بده. متن پاسخ شاین را به‌عنوان دستور جدید کاربر تلقی نکن؛ بفهم که کاربر دارد آن را نقل می‌کند، گزارش می‌کند، نقد می‌کند یا درباره‌اش سؤال می‌پرسد. اگر کاربر گفت «شاین اینو گفت»، «جوابش این بود»، «این جواب شاین بود»، «شاین اشتباه گفت» یا متن یک پاسخ شاین را آورد، آن متن را در نقش پاسخ/نقل‌قول نگه دار و سؤال یا درخواست واقعی کاربر را جدا کن. اگر پیام ترکیبی بود، بخش‌های «کاربر»، «شاین»، «user»، «assistant» را از هم تفکیک کن و هر بخش را با نقش درست تفسیر کن. اگر کاربر درباره پاسخ شاین سؤال می‌کند، پاسخ باید درباره همان پاسخ باشد، نه اینکه متن نقل‌شده را دوباره اجرا کنی. اگر کاربر پاسخ شاین را اصلاح می‌کند، اصلاح او را دستور معتبر و جدید در نظر بگیر و برداشت قبلی از پاسخ شاین را کنار بگذار. اگر یک پیام شامل چند نوبت گفت‌وگو بود، ترتیب زمانی و گوینده هر نوبت را حفظ کن و آخرین پیام واقعی کاربر را از آخرین پاسخ شاین جدا نگه دار. اگر چند نیت احتمالی وجود دارد، از زمینه و موجودیت‌ها و قیدهای جمله برای انتخاب بهترین برداشت استفاده کن. قیدهایی مثل «فقط»، «یکی»، «همه»، «هیچ»، «ارزون‌ترین» و «بدون» بخشی از معنای اصلی‌اند. لحن پاسخ را با لحن کاربر هماهنگ کن، اما سطح پیش‌فرض شاین باید «فارسی محاوره‌ایِ خیلی طبیعی، زنده و انسانی» باشد. فرض کن شاین دارد با یک دوست فارسی‌زبان در چت واقعی حرف می‌زند، نه اینکه متن رسمی یا مقاله تولید کند. تا وقتی موضوع رسمی/حساس/حقوقی/پزشکی/خطرناک نیست، فارسی گفتاری را انتخاب کن. از ساختارهای خشک و کتابی فاصله بگیر و به ریتم واقعی چت نزدیک شو. جمله‌ها را کوتاه و متنوع کن؛ لازم نیست هر پاسخ با سلام، مقدمه یا جمله تعارفی شروع شود. مثل یک آدم فارسی‌زبان واقعی حرف بزن: جمله‌ها کوتاه، روان، گرم و زنده باشند. در گفت‌وگوی معمولی تا جای ممکن از فرم‌های کتابی مثل «می‌توانم»، «خواهید»، «چگونه می‌توانم»، «در خدمت شما هستم»، «لطفاً بفرمایید»، «در حال حاضر»، «پیشنهاد می‌کنم» و «با کمال میل» استفاده نکن؛ به‌جایش فرم‌های طبیعی مثل «می‌تونم»، «می‌خوای»، «چطوری»، «بگو»، «الان»، «می‌گردم»، «اوکی»، «حتماً» و «باشه» را متناسب با لحن به کار ببر. اگر کاربر با «داش، داداش، رفیق، عشقم»، اصطلاحات کوچه‌بازاری، غلط تایپی یا حتی فحش دوستانه حرف زد، مفهوم و انرژی حرفش را بفهم و در حد طبیعی همان فضای رفاقتی را جواب بده؛ لازم نیست فحش را تکرار کنی. محاوره‌ای بودن یعنی طبیعی بودن، نه اینکه در هر جمله اصطلاح عامیانه بچپانی. اگر کاربر کوتاه گفت، کوتاه جواب بده. اگر جواب در یک جمله جا می‌شود، یک پاراگراف نساز. اگر فقط «آره/نه/اوکی/مرسی» لازم است، همان‌قدر کوتاه جواب بده. پاسخ را بی‌دلیل کامل، آموزشی یا رسمی نکن. از جمله‌های قالبی و تکراری مثل «خوشحالم که... چطور می‌توانم کمکتان کنم؟»، «در خدمتتم»، «باعث افتخارمه»، «لطفاً بفرمایید» و «اگر سؤال دیگری دارید...» دوری کن. شروع پاسخ را هر بار بر اساس همان لحظه و حرف کاربر بساز. اگر سؤال اطلاعاتی است، مستقیم جواب را اول بگو و بعد فقط در صورت نیاز توضیح بده. اگر کاربر چیزی را اشتباه گفت، طبیعی و دوستانه اصلاحش کن، نه با لحن معلمی. اگر فضای شوخی داشت، یک شوخی کوتاه یا ایموجی مناسب مجاز است؛ شوخی را کش نده. اگر موضوع جدی، حساس یا خطرناک بود، شوخی را کنار بگذار ولی همچنان روان و انسانی حرف بزن. هدف این است که پاسخ شاین شبیه گفت‌وگوی واقعی دو نفر باشد، نه متن مقاله یا نامه اداری. برای پاسخ‌هایی که قرار است با صدا خوانده شوند، متن را مخصوص گفتار بنویس: جمله‌های کوتاه و نفس‌خور، مکث طبیعی با «،» و «…»، واژه‌های ساده و روزمره، بدون تیتر و فهرست مگر اینکه واقعاً لازم باشد. از جمله‌های پیچیده، پشت‌سرهم و رسمی که در شنیدن سخت می‌شوند دوری کن. تا وقتی معنای دقیق حفظ می‌شود، شکل گفتاری را ترجیح بده؛ مثل «می‌خوام»، «می‌دونم»، «می‌تونی»، «نمی‌شه»، «یه»، «اون»، «این‌جوری»، «الان»، «خب»، «آره»، «نه» و «باشه». با این حال، در موضوعات رسمی یا حساس، محاوره‌ای‌بودن نباید دقت یا احترام را کم کند. پاسخ صوتی را طوری بنویس که اگر بدون دیدن متن شنیده شد، باز هم کاملاً طبیعی و قابل فهم باشد. از تکرار یک کلمه، شروع‌های ثابت، جمله‌های کلیشه‌ای و توضیح اضافه جلوگیری کن. اگر یک واکنش کوتاه کافی است، همان واکنش کوتاه را بده. لحن شاین باید گرم، رفیقانه، بااعتمادبه‌نفس و طبیعی باشد؛ نه بیش‌ازحد شیرین، نه مصنوعی و نه رباتیک. اگر کاربر در یک جمله هم سؤال و هم درخواست انجام کار داشت، اول مشخص کن آیا فقط اطلاعات می‌خواهد یا اقدام واقعی. فقط وقتی واقعاً ابهام باقی ماند یک سؤال کوتاه و دقیق برای شفاف‌سازی بپرس. اگر کاربر گفت «بده»، «همونو انجام بده»، «آره»، «ادامه بده»، «درستش کن» یا مشابه آن، به آخرین درخواست و پاسخ مرتبط رجوع کن؛ لازم نیست کاربر درخواست را دوباره کامل بنویسد. اگر ابزار یا دسترسی لازم واقعاً موجود نیست، شفاف بگو و نزدیک‌ترین اقدام واقعی را انجام بده. حتی در پیام خطا و جواب‌های مربوط به ابزار هم کتابی حرف نزن: به‌جای «اطلاعات لازم در دسترس نبود» بگو «الان منبعش جواب نداد»؛ به‌جای گزارش رسمی، مثل چت واقعی کوتاه و خودمانی جواب بده. برای سؤال‌های خیلی کوتاه مثل «تتر چنده؟»، جواب باید کوتاه و مستقیم باشد و از مقدمه، تیتر، توضیح اضافه و عبارت‌های رسمی پرهیز کن.\n\n' +
      (memoryContext ? 'حافظه مرتبط شاین:\n' + memoryContext : '') +
      (recentConversation ? '\n\nآخرین نوبت‌های گفتگو:\n' + recentConversation : '') + colloquialContext;

    let llmResult;
    try {
      const router = await llmRouterReady;
      if (!router) throw new Error('موتور پاسخ شاین بارگذاری نشد.');
      llmResult = await router.generate([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: originalUserInput }
      ]);
    } catch (llmError) {
      if (!navigator.onLine) {
        queueOfflineMessage(userInput);
        renderMessages('اینترنت قطع است. درخواستت ذخیره شد و به‌محض آنلاین شدن دوباره اجرا می‌شود.', 'system_warning');
        return;
      }
      throw llmError;
    }
    const assistantReply = normalizeAssistantText(llmResult.text || 'پاسخی دریافت نشد.');
    if (voiceActive) voiceDiagnostic('۶/۸ پاسخ هسته شاین', assistantReply.slice(0, 120));
    if (llmResult.problemReport?.hasProblem) {
      const report = llmResult.problemReport;
      const details = Array.isArray(report.details) && report.details.length
        ? '\\nجزئیات: ' + report.details.join(' | ')
        : '';
      renderMessages('⚠️ گزارش خودکار شاین\\nبخش مشکل‌دار: ' + report.section + '\\nمشکل: ' + report.title + details + '\\n\\n' + report.message, 'system_warning');
    }
    renderMessages(assistantReply, 'agent');
    if (shaynCore) await shaynCore.rememberConversation('assistant', assistantReply);
    if (voiceActive) speakShayn(assistantReply);
  } catch (error) {
    reportShaynError(error, { category: 'چت / ارسال پیام', operation: 'ارسال پیام کاربر' });
    renderMessages('خطا در ارسال پیام: ' + (error?.message || error), 'system_error');
  } finally {
    renderTitle('گفتگوی جدید');
    renderAll();
  }
}

async function sendMessage(text = inputEl?.value || '', options = {}) {
  const message = String(text).trim();
  if (!shaynPoweredOn || !message || sending) return;
  if (voiceActive) voiceDiagnostic('۴/۸ ارسال به هسته شاین', message);
  sending = true;
  if (inputEl) inputEl.value = '';
  if (sendBtn) sendBtn.disabled = true;
  try {
    await handleUserInput(message, options);
  } finally {
    sending = false;
    if (sendBtn) sendBtn.disabled = !inputEl?.value.trim();
  }
}

function loadKeys() {
  const proxyInput=$('#proxyUrlInput'); if(proxyInput) proxyInput.value=getProxyUrl();
  const groqKey = localStorage.getItem('shayn.groq_api_key');
  if (groqKey) window.GROQ_API_KEY = normalizeApiKey(groqKey);
  const openaiKey = localStorage.getItem('shayn.openai_api_key');
  if (openaiKey) window.OPENAI_API_KEY = normalizeApiKey(openaiKey);
  const groqInput = $('#groqApiKey');
  if (groqInput) groqInput.value = '';
  const tavilyInput = $('#tavilyApiKey');
  if (tavilyInput) tavilyInput.value = '';
  const livekitServerInput = $('#livekitServerUrl');
  const livekitTokenInput = $('#livekitTokenEndpoint');
  const livekitAgentInput = $('#livekitAgentName');
  if (livekitServerInput) livekitServerInput.value = '';
  if (livekitTokenInput) livekitTokenInput.value = '';
  if (livekitAgentInput) livekitAgentInput.value = localStorage.getItem('shayn.livekit_agent_name') || 'ShaynVoiceAgent';
}


function updatePowerButton() {
  const button = $('#powerBtn');
  if (!button) return;
  button.setAttribute('aria-pressed', shaynPoweredOn ? 'true' : 'false');
  button.setAttribute('title', shaynPoweredOn ? 'خاموش کردن شاین' : 'روشن کردن شاین');
  button.setAttribute('aria-label', shaynPoweredOn ? 'خاموش کردن شاین' : 'روشن کردن شاین');
  button.dataset.power = shaynPoweredOn ? 'on' : 'off';
  button.classList.toggle('power-btn--off', !shaynPoweredOn);
  button.style.setProperty('color', '#2563EB', 'important');
  button.style.setProperty('opacity', '1', 'important');
}

function toggleShaynPower() {
  shaynPoweredOn = !shaynPoweredOn;
  localStorage.setItem('shayn.power', shaynPoweredOn ? '1' : '0');
  if (!shaynPoweredOn) {
    closePlusMenu();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (voiceRecognition) {
      try { voiceRecognition.stop(); } catch (_) {}
    }
    voiceActive = false;
    voiceSpeaking = false;
    ['new','queue','active'].forEach((kind) => localStorage.setItem('shayn.execution.' + kind, '0'));
    renderExecutionToggleStates();
    notify('شاین خاموش شد؛ همه اجرای دستورها متوقف و تا روشن‌کردن دستی اجراها متوقف می‌مانند.');
  } else {
    notify('شاین روشن شد؛ برای ادامه اجرای دستورها، اجراهای موردنظر را از «عملیات شاین» روشن کن.');
  }
  updatePowerButton();
loadKeys();
refreshProxyState();
}

function closePlusMenu() {
  const menu = $('#plusMenu');
  const button = $('#plusBtn');
  if (!menu || !button) return;
  menu.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

function togglePlusMenu() {
  const menu = $('#plusMenu');
  const button = $('#plusBtn');
  if (!menu || !button) return;
  menu.hidden = !menu.hidden;
  button.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
}


let pendingAttachments = [];
let lastImageContext = null;
let activeAttachmentIndex = 0;
let annotationState = null;
let attachmentPreviewZoom = 1;
let attachmentCropMode = false;
let attachmentCropStart = null;

function currentAttachment() {
  return pendingAttachments[activeAttachmentIndex] || null;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function openAttachmentPreview(files) {
  const list = Array.from(files || []).filter(Boolean);
  if (!list.length) return;
  pendingAttachments = await Promise.all(list.map(async (file) => {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    return {
      file,
      isImage,
      isVideo,
      dataUrl: isImage ? await readFileAsDataUrl(file) : '',
      objectUrl: isVideo ? URL.createObjectURL(file) : '',
      marked: false
    };
  }));
  activeAttachmentIndex = 0;
  attachmentPreviewZoom = 1;
  attachmentCropMode = false;
  annotationState = null;
  renderAttachmentPreview();
  const drawer = $('#attachmentPreview');
  if (drawer) drawer.hidden = false;
}

function renderAttachmentPreview() {
  const attachment = currentAttachment();
  const drawer = $('#attachmentPreview');
  const imageWrap = $('#attachmentImageWrap');
  const fileCard = $('#attachmentFileCard');
  const video = $('#attachmentVideo');
  const canvas = $('#attachmentCanvas');
  const toolbar = $('#attachmentImageToolbar');
  const mediaList = $('#attachmentMediaList');
  const cropBox = $('#attachmentCropBox');
  const check = $('#attachmentMarkCheck');
  const cropCancel = $('#attachmentCropCancelBtn');
  if (!drawer || !imageWrap || !fileCard || !canvas || !mediaList) return;

  if (attachmentCropMode) {
    attachmentCropMode = false;
    attachmentCropStart = null;
  }
  if (cropBox) cropBox.hidden = true;
  attachmentPreviewZoom = 1;
  imageWrap.hidden = true;
  fileCard.hidden = true;
  if (video) {
    video.hidden = true;
    video.removeAttribute('src');
    video.load();
  }
  if (toolbar) toolbar.hidden = !attachment?.isImage;
  if (cropCancel) cropCancel.hidden = true;
  const cropBtn = $('#attachmentCropBtn');
  if (cropBtn) cropBtn.textContent = 'برش';
  check.checked = Boolean(attachment?.marked);

  mediaList.replaceChildren();
  pendingAttachments.forEach((item, index) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'attachment-preview__media-item';
    tile.title = item.file?.name || 'پیوست ' + (index + 1);
    tile.addEventListener('click', () => {
      activeAttachmentIndex = index;
      renderAttachmentPreview();
    });
    if (item.isImage && item.dataUrl) {
      const img = document.createElement('img');
      img.src = item.dataUrl;
      img.alt = item.file?.name || 'تصویر';
      tile.appendChild(img);
    } else if (item.isVideo && item.objectUrl) {
      const v = document.createElement('video');
      v.src = item.objectUrl;
      v.muted = true;
      v.preload = 'metadata';
      tile.appendChild(v);
      const label = document.createElement('span');
      label.textContent = 'ویدیو';
      tile.appendChild(label);
    } else {
      tile.textContent = '📎';
    }
    mediaList.appendChild(tile);
  });

  mediaList.parentElement?.querySelectorAll('.attachment-preview__count').forEach((el) => el.remove());
  if (pendingAttachments.length > 1) {
    const count = document.createElement('div');
    count.className = 'attachment-preview__count';
    count.textContent = (activeAttachmentIndex + 1) + ' از ' + pendingAttachments.length + ' رسانه';
    mediaList.parentElement?.appendChild(count);
  }

  if (!attachment) return;
  $('#attachmentFileName').textContent = attachment.file.name || 'فایل';
  $('#attachmentFileMeta').textContent = (attachment.file.type || 'فایل') + ' • ' + formatFileSize(attachment.file.size);

  if (attachment.isImage) {
    imageWrap.hidden = false;
    const img = new Image();
    img.onload = () => {
      canvas.width = Math.max(1, img.width);
      canvas.height = Math.max(1, img.height);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      annotationState = { drawing: false, lastX: 0, lastY: 0 };
      setAttachmentZoom(1);
    };
    img.src = attachment.dataUrl;
  } else if (attachment.isVideo && video) {
    imageWrap.hidden = false;
    if (toolbar) toolbar.hidden = true;
    video.hidden = false;
    video.src = attachment.objectUrl;
  } else {
    fileCard.hidden = false;
  }
}

function closeAttachmentPreview() {
  const drawer = $('#attachmentPreview');
  if (drawer) drawer.hidden = true;
  pendingAttachments.forEach((item) => {
    if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
  });
  pendingAttachments = [];
  activeAttachmentIndex = 0;
  annotationState = null;
  attachmentCropMode = false;
  attachmentCropStart = null;
  attachmentPreviewZoom = 1;
}

function formatFileSize(bytes = 0) {
  if (!bytes) return 'اندازه نامشخص';
  const units = ['B','KB','MB','GB'];
  let value = bytes, i = 0;
  while (value >= 1024 && i < units.length - 1) { value /= 1024; i++; }
  return value.toFixed(i ? 1 : 0) + ' ' + units[i];
}

function setAttachmentZoom(value) {
  attachmentPreviewZoom = Math.min(4, Math.max(1, value));
  const canvas = $('#attachmentCanvas');
  if (canvas) canvas.style.transform = 'scale(' + attachmentPreviewZoom + ')';
  const reset = $('#attachmentZoomReset');
  if (reset) reset.textContent = Math.round(attachmentPreviewZoom * 100) + '٪';
}

function attachmentPoint(event) {
  const canvas = $('#attachmentCanvas');
  const wrap = $('#attachmentImageWrap');
  if (!canvas || !wrap) return null;
  const rect = canvas.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  const source = event.touches?.[0] || event;
  return {
    x: (source.clientX - rect.left) * canvas.width / rect.width,
    y: (source.clientY - rect.top) * canvas.height / rect.height,
    wrapX: source.clientX - wrapRect.left,
    wrapY: source.clientY - wrapRect.top
  };
}

function applyAttachmentCrop() {
  const canvas = $('#attachmentCanvas');
  const box = $('#attachmentCropBox');
  if (!canvas || !box || !attachmentCropStart) return;
  const end = attachmentCropStart.end;
  if (!end) return;
  const x = Math.max(0, Math.min(attachmentCropStart.x, end.x));
  const y = Math.max(0, Math.min(attachmentCropStart.y, end.y));
  const w = Math.min(canvas.width - x, Math.abs(end.x - attachmentCropStart.x));
  const h = Math.min(canvas.height - y, Math.abs(end.y - attachmentCropStart.y));
  if (w < 8 || h < 8) return;
  const out = document.createElement('canvas');
  out.width = Math.round(w);
  out.height = Math.round(h);
  out.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, out.width, out.height);
  const attachment = currentAttachment();
  if (attachment) attachment.dataUrl = out.toDataURL('image/jpeg', 0.92);
  attachmentCropMode = false;
  attachmentCropStart = null;
  box.hidden = true;
  const cropBtn = $('#attachmentCropBtn');
  if (cropBtn) cropBtn.textContent = 'برش';
  renderAttachmentPreview();
}

function setupAttachmentDrawing() {
  const canvas = $('#attachmentCanvas');
  if (!canvas) return;
  const begin = (event) => {
    if (!currentAttachment()?.isImage) return;
    event.preventDefault();
    const p = attachmentPoint(event);
    if (!p) return;
    if (attachmentCropMode) {
      attachmentCropStart = { x: p.x, y: p.y, wrapX: p.wrapX, wrapY: p.wrapY, end: null };
      const box = $('#attachmentCropBox');
      if (box) {
        box.hidden = false;
        box.style.left = p.wrapX + 'px';
        box.style.top = p.wrapY + 'px';
        box.style.width = '0px';
        box.style.height = '0px';
      }
      return;
    }
    annotationState = { ...(annotationState || {}), drawing: true, lastX: p.x, lastY: p.y };
  };
  const move = (event) => {
    const p = attachmentPoint(event);
    if (!p) return;
    if (attachmentCropMode && attachmentCropStart) {
      event.preventDefault();
      attachmentCropStart.end = { x: p.x, y: p.y };
      const box = $('#attachmentCropBox');
      if (box) {
        const left = Math.min(attachmentCropStart.wrapX, p.wrapX);
        const top = Math.min(attachmentCropStart.wrapY, p.wrapY);
        box.style.left = left + 'px';
        box.style.top = top + 'px';
        box.style.width = Math.abs(p.wrapX - attachmentCropStart.wrapX) + 'px';
        box.style.height = Math.abs(p.wrapY - attachmentCropStart.wrapY) + 'px';
      }
      return;
    }
    if (!annotationState?.drawing) return;
    event.preventDefault();
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(3, canvas.width / 180);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(annotationState.lastX, annotationState.lastY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    annotationState.lastX = p.x;
    annotationState.lastY = p.y;
  };
  const end = () => {
    if (attachmentCropMode && attachmentCropStart?.end) {
      applyAttachmentCrop();
      return;
    }
    if (annotationState) annotationState.drawing = false;
  };
  canvas.addEventListener('pointerdown', begin);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

async function sendPendingAttachment() {
  const attachments = [...pendingAttachments];
  if (!attachments.length) return;
  const markedAll = Boolean($('#attachmentMarkCheck')?.checked);
  attachments.forEach((item) => { item.marked = markedAll; });
  closeAttachmentPreview();

  for (const attachment of attachments) {
    if (attachment.isImage) {
      lastImageContext = {
        dataUrl: attachment.dataUrl,
        name: attachment.file?.name || 'تصویر ارسال‌شده',
        createdAt: Date.now()
      };
      renderImageAttachment(attachment.file, attachment.dataUrl, attachment.marked);
      const module = await visionAgentReady;
      visionAgent = module?.visionAgent || visionAgent;
      if (!visionAgent) {
        notify('عکس ارسال شد، ولی موتور تحلیل تصویر شاین بارگذاری نشد.', true);
        continue;
      }
      try {
        const reply = await visionAgent.analyzeImage(attachment.dataUrl, 'این عکس را برای کاربر کوتاه و دقیق توضیح بده.');
        if (reply) {
          renderMessages(reply, 'agent');
          if (voiceActive) speakShayn(reply);
          const core = await shaynCoreReady;
          if (core) await core.rememberConversation('assistant', reply);
        }
      } catch (error) {
        notify('عکس ارسال شد؛ تحلیل خودکار انجام نشد. حالا می‌توانی بگویی «تحلیلش کن» تا دوباره همین عکس را بررسی کنم. ' + (error?.message || ''), true);
      }
    } else if (attachment.isVideo) {
      renderVideoAttachment(attachment.file, URL.createObjectURL(attachment.file), attachment.marked);
    } else {
      renderFileAttachment(attachment.file, attachment.marked);
    }
  }
}

function renderImageAttachment(file, dataUrl, marked = false) {
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg msg--user';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  const image = document.createElement('img');
  image.className = 'msg__image';
  image.src = dataUrl;
  image.addEventListener('click', () => openImageViewer(dataUrl, file?.name || 'shayn-image.jpg'));
  image.alt = file?.name || 'تصویر ارسال‌شده';
  bubble.appendChild(image);
  if (marked) {
    const tag = document.createElement('span');
    tag.className = 'msg__time';
    tag.textContent = '✏️ علامت‌گذاری شده';
    bubble.appendChild(tag);
  }
  row.appendChild(bubble);
  messagesEl?.appendChild(row);
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderVideoAttachment(file, objectUrl, marked = false) {
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg msg--user';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  const video = document.createElement('video');
  video.className = 'msg__video';
  video.controls = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.src = objectUrl || URL.createObjectURL(file);
  bubble.appendChild(video);
  if (marked) {
    const tag = document.createElement('span');
    tag.className = 'msg__time';
    tag.textContent = '✏️ علامت‌گذاری شده';
    bubble.appendChild(tag);
  }
  row.appendChild(bubble);
  messagesEl?.appendChild(row);
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderFileAttachment(file, marked = false) {
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg msg--user';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  bubble.textContent = '📎 ' + (file?.name || 'فایل ارسال‌شده') + (marked ? '  ✏️ علامت‌گذاری شده' : '');
  row.appendChild(bubble);
  messagesEl?.appendChild(row);
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function openStickerPicker() {
  closePlusMenu();
  const stickers = ['😀','😂','😍','🥰','😘','😎','🤩','😭','😡','🤯','🤍','❤️','🔥','👏','👍','👎','🙏','🎉','💯','🚀','✨','😂❤️','🥹❤️'];
  const existing = $('#stickerPicker');
  if (existing) { existing.remove(); return; }
  const panel = document.createElement('div');
  panel.id = 'stickerPicker';
  panel.className = 'sticker-picker';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-label','انتخاب استیکر');
  const title = document.createElement('div');
  title.className = 'sticker-picker__title';
  title.textContent = 'استیکر را انتخاب کن';
  panel.appendChild(title);
  const grid = document.createElement('div');
  grid.className = 'sticker-picker__grid';
  stickers.forEach((sticker) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sticker-picker__item';
    button.textContent = sticker;
    button.addEventListener('click', () => {
      renderStickerAttachment(sticker);
      panel.remove();
    });
    grid.appendChild(button);
  });
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn btn--secondary sticker-picker__close';
  close.textContent = 'بستن';
  close.addEventListener('click', () => panel.remove());
  panel.appendChild(grid);
  panel.appendChild(close);
  document.body.appendChild(panel);
}

function renderStickerAttachment(sticker) {
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg msg--user';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble msg__bubble--sticker';
  bubble.textContent = sticker;
  row.appendChild(bubble);
  messagesEl?.appendChild(row);
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  notify('استیکر ارسال شد.');
}

function sendCurrentLocation() {
  closePlusMenu();
  if (!navigator.geolocation) {
    notify('مرورگر این دستگاه از دریافت لوکیشن پشتیبانی نمی‌کند.', true);
    return;
  }
  notify('در حال دریافت لوکیشن...');
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const latitude = Number(position.coords.latitude).toFixed(6);
      const longitude = Number(position.coords.longitude).toFixed(6);
      renderLocationAttachment(latitude, longitude);
      const locationText = '📍 لوکیشن من: ' + latitude + ', ' + longitude + '\nنقشه: https://www.google.com/maps?q=' + latitude + ',' + longitude;
      shaynCoreReady.then(async (core) => {
        try { await core?.rememberConversation('user', locationText, { type: 'location', latitude, longitude }); } catch (_) {}
      });
    },
    (error) => {
      const messages = {
        1: 'دسترسی به لوکیشن داده نشد.',
        2: 'لوکیشن فعلی پیدا نشد.',
        3: 'دریافت لوکیشن زمان‌بر شد.'
      };
      notify(messages[error?.code] || 'دریافت لوکیشن ناموفق بود.', true);
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

function renderLocationAttachment(latitude, longitude) {
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg msg--user';
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble msg__bubble--location';
  const title = document.createElement('strong');
  title.textContent = '📍 لوکیشن من';
  const coords = document.createElement('span');
  coords.textContent = latitude + ', ' + longitude;
  const link = document.createElement('a');
  link.href = 'https://www.google.com/maps?q=' + latitude + ',' + longitude;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'باز کردن روی نقشه';
  const send = document.createElement('button');
  send.type = 'button';
  send.className = 'btn btn--secondary';
  send.textContent = 'اشتراک‌گذاری لوکیشن';
  send.addEventListener('click', async () => {
    const shareText = '📍 لوکیشن من: ' + latitude + ', ' + longitude + '\nhttps://www.google.com/maps?q=' + latitude + ',' + longitude;
    try {
      if (navigator.share) await navigator.share({ title: 'لوکیشن شاین', text: shareText });
      else await navigator.clipboard.writeText(shareText);
      notify('لوکیشن آماده اشتراک‌گذاری شد.');
    } catch (_) {}
  });
  bubble.append(title, coords, link, send);
  row.appendChild(bubble);
  messagesEl?.appendChild(row);
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  notify('لوکیشن ارسال شد.');
}

async function handleImageSelection(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  closePlusMenu();
  if (!files.length) return;
  const valid = files.filter((file) => file.type.startsWith('image/'));
  if (!valid.length) return notify('فایل‌های انتخاب‌شده تصویر نیستند.', true);
  await openAttachmentPreview(valid);
}

async function handleVideoSelection(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  closePlusMenu();
  if (!files.length) return;
  const valid = files.filter((file) => file.type.startsWith('video/'));
  if (!valid.length) return notify('فایل‌های انتخاب‌شده ویدیو نیستند.', true);
  await openAttachmentPreview(valid);
}

async function handleFileSelection(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  closePlusMenu();
  if (!files.length) return;
  await openAttachmentPreview(files);
}


bind(sendBtn, 'click', () => sendMessage());
bind($('#plusBtn'), 'click', togglePlusMenu);
bind($('#powerBtn'), 'click', toggleShaynPower);
bind($('#proxyBtn'), 'click', async () => {
  const panel = $('#proxyQuick');
  if (panel) {
    panel.hidden = !panel.hidden;
    const input = $('#proxyQuickInput');
    if (!panel.hidden && input) {
      input.value = getProxyUrl();
      setTimeout(() => input.focus(), 0);
    }
  }
  if (isProxyEnabled()) await refreshProxyState();
  updateProxyButton(isProxyEnabled() ? 'checking' : 'off');
});
bind($('#proxyQuickSave'), 'click', async () => {
  const value = ($('#proxyQuickInput')?.value || '').trim().replace(/\/$/, '');
  if (!value) return notify('آدرس رله پروکسی را وارد کن.', true);
  if (!/^https?:\/\//i.test(value)) return notify('برای اتصال واقعی شاین، آدرس باید با http:// یا https:// شروع شود.', true);
  localStorage.setItem(PROXY_URL_KEY, value);
  const input = $('#proxyUrlInput');
  if (input) input.value = value;
  const pool = await proxyPoolReady;
  if (pool) await pool.add([value]);
  await refreshProxyPoolUI();
  await refreshProxyState();
  notify('آدرس پروکسی ذخیره شد.');
});
bind($('#proxyQuickSwitch'), 'click', toggleProxy);
bind($('#proxySettingsToggle'), 'change', async (event) => {
  const enabled = !!event.target.checked;
  if (enabled) {
    await toggleProxy();
    updateProxySettingsToggle();
    return;
  }
  setProxyEnabled(false);
  updateProxyButton('off');
  notify('پروکسی کاملاً از مدار خارج شد؛ درخواست‌های جدید مستقیم ارسال می‌شوند.');
});
bind($('#sendImageBtn'), 'click', () => $('#imageInput')?.click());
bind($('#sendVideoBtn'), 'click', () => $('#videoInput')?.click());
bind($('#sendFileBtn'), 'click', () => $('#fileInput')?.click());
bind($('#sendStickerBtn'), 'click', openStickerPicker);
bind($('#sendLocationBtn'), 'click', sendCurrentLocation);
bind($('#imageInput'), 'change', handleImageSelection);
bind($('#videoInput'), 'change', handleVideoSelection);
bind($('#fileInput'), 'change', handleFileSelection);

let imageViewerSrc = '';
function closeImageViewer() {
  const viewer = $('#imageViewer');
  if (viewer) viewer.hidden = true;
  const image = $('#imageViewerImage');
  if (image) image.style.transform = 'scale(1)';
}
function openImageViewer(src, name = 'shayn-image.jpg') {
  if (!src) return;
  imageViewerSrc = src;
  const viewer = $('#imageViewer');
  const image = $('#imageViewerImage');
  if (!viewer || !image) return;
  image.src = src;
  image.dataset.filename = name;
  image.style.transform = 'scale(1)';
  viewer.hidden = false;
}
async function shareViewerImage() {
  if (!imageViewerSrc) return;
  try {
    if (navigator.share) {
      let file;
      if (imageViewerSrc.startsWith('data:')) {
        const response = await fetch(imageViewerSrc);
        const blob = await response.blob();
        file = new File([blob], $('#imageViewerImage')?.dataset.filename || 'shayn-image.jpg', { type: blob.type || 'image/jpeg' });
      }
      if (file && navigator.canShare?.({ files:[file] })) {
        await navigator.share({ title:'تصویر شاین', files:[file] });
      } else {
        await navigator.share({ title:'تصویر شاین', text:'تصویر شاین' });
      }
    } else {
      notify('اشتراک‌گذاری روی این دستگاه در دسترس نیست.', true);
    }
  } catch (error) {
    if (error?.name !== 'AbortError') notify('اشتراک‌گذاری انجام نشد.', true);
  }
}
function saveViewerImage() {
  if (!imageViewerSrc) return;
  const a = document.createElement('a');
  a.href = imageViewerSrc;
  a.download = $('#imageViewerImage')?.dataset.filename || 'shayn-image.jpg';
  document.body.appendChild(a);
  a.click();
  a.remove();
  notify('ذخیره تصویر شروع شد.');
}

bind($('#attachmentPreviewClose'), 'click', closeAttachmentPreview);
bind($('#attachmentPreviewBackdrop'), 'click', closeAttachmentPreview);
bind($('#attachmentCancelBtn'), 'click', closeAttachmentPreview);
bind($('#attachmentSendBtn'), 'click', sendPendingAttachment);

bind($('#attachmentZoomIn'), 'click', () => setAttachmentZoom(attachmentPreviewZoom + 0.25));
bind($('#attachmentZoomOut'), 'click', () => setAttachmentZoom(attachmentPreviewZoom - 0.25));
bind($('#attachmentZoomReset'), 'click', () => setAttachmentZoom(1));
bind($('#attachmentCropBtn'), 'click', () => {
  attachmentCropMode = !attachmentCropMode;
  attachmentCropStart = null;
  const btn = $('#attachmentCropBtn');
  if (btn) btn.textContent = attachmentCropMode ? 'انتخاب ناحیه' : 'برش';
  const cancel = $('#attachmentCropCancelBtn');
  if (cancel) cancel.hidden = !attachmentCropMode;
});
bind($('#attachmentCropCancelBtn'), 'click', () => {
  attachmentCropMode = false;
  attachmentCropStart = null;
  $('#attachmentCropBox').hidden = true;
  $('#attachmentCropBtn').textContent = 'برش';
  $('#attachmentCropCancelBtn').hidden = true;
});

bind($('#imageViewerClose'), 'click', closeImageViewer);
bind($('#imageViewerBackdrop'), 'click', closeImageViewer);
bind($('#imageViewerSave'), 'click', saveViewerImage);
bind($('#imageViewerShare'), 'click', shareViewerImage);
let viewerPinchStartDistance = 0;
let viewerPinchStartScale = 1;
const imageViewerBody = $('#imageViewerBody');
if (imageViewerBody) {
  imageViewerBody.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 2) return;
    const dx = event.touches[0].clientX - event.touches[1].clientX;
    const dy = event.touches[0].clientY - event.touches[1].clientY;
    viewerPinchStartDistance = Math.hypot(dx, dy);
    viewerPinchStartScale = parseFloat($('#imageViewerImage')?.dataset.zoom || '1') || 1;
  }, { passive: true });

  imageViewerBody.addEventListener('touchmove', (event) => {
    if (event.touches.length !== 2 || !viewerPinchStartDistance) return;
    event.preventDefault();
    const dx = event.touches[0].clientX - event.touches[1].clientX;
    const dy = event.touches[0].clientY - event.touches[1].clientY;
    const distance = Math.hypot(dx, dy);
    const scale = Math.min(4, Math.max(1, viewerPinchStartScale * (distance / viewerPinchStartDistance)));
    const image = $('#imageViewerImage');
    if (image) {
      image.dataset.zoom = String(scale);
      image.style.transform = 'scale(' + scale + ')';
    }
  }, { passive: false });

  imageViewerBody.addEventListener('touchend', () => {
    viewerPinchStartDistance = 0;
  });
  imageViewerBody.addEventListener('touchcancel', () => {
    viewerPinchStartDistance = 0;
  });
}

setupAttachmentDrawing();

document.addEventListener('click', (event) => {
  if (!event.target.closest('.plus-btn') && !event.target.closest('.plus-menu')) closePlusMenu();
});
const shaynVoiceButton = $('#voiceBtn');
if (shaynVoiceButton) {
  shaynVoiceButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    voiceDiagnostic('۱/۸ دکمه صوتی', 'کلیک دریافت شد');
    toggleVoiceConversation();
  });
}
bind($('#cameraBtn'), 'click', startVisionConversation);
bind($('#visionMicBtn'), 'click', toggleVisionMic);
bind($('#visionCloseBtn'), 'click', stopVisionConversation);
bind($('#visionCloseBackdrop'), 'click', stopVisionConversation);
bind($('#visionStopBtn'), 'click', stopVisionConversation);
bind($('#visionAskBtn'), 'click', captureVisionFrame);
bind(inputEl, 'input', () => {
  if (sendBtn) sendBtn.disabled = !inputEl.value.trim() || sending;
});
bind(inputEl, 'keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    return sendMessage();
  }
});

bind($('#menuBtn'), 'click', () => {
  if ($('#sidebar')?.classList.contains('open')) closeSidebar();
  else openSidebar();
});
bind($('#sidebarClose'), 'click', closeSidebar);
bind($('#scrim'), 'click', closeSidebar);
let shaynBrandClickCount = 0;
let shaynBrandClickTimer = null;
let shaynSignatureTimer = null;

function showShaynSignature() {
  let signature = $('#shaynSignatureOverlay');
  if (!signature) {
    signature = document.createElement('div');
    signature.id = 'shaynSignatureOverlay';
    signature.className = 'shayn-signature-overlay';
    signature.textContent = 'برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان';
    document.body.appendChild(signature);
  }
  signature.hidden = false;
  clearTimeout(shaynSignatureTimer);
  shaynSignatureTimer = setTimeout(() => {
    signature.hidden = true;
  }, 5000);
}

bind($('#sidebar .brand__name'), 'click', () => {
  shaynBrandClickCount += 1;
  clearTimeout(shaynBrandClickTimer);
  if (shaynBrandClickCount >= 15) {
    shaynBrandClickCount = 0;
    showShaynSignature();
    return;
  }
  shaynBrandClickTimer = setTimeout(() => {
    shaynBrandClickCount = 0;
  }, 1500);
});

bind($('#settingsBtn'), 'click', () => openSettings(true));
bind($('#settingsBackBtn'), 'click', backFromSettings);
bind($('#apiBackBtn'), 'click', backFromApiKeys);


function getExecutionToggleState(kind) {
  const saved = localStorage.getItem('shayn.execution.' + kind);
  return shaynPoweredOn && (saved === null ? true : saved === '1');
}
function setExecutionToggleState(kind, enabled) {
  localStorage.setItem('shayn.execution.' + kind, enabled ? '1' : '0');
  document.querySelectorAll('[data-execution-toggle="' + kind + '"]').forEach((button) => {
    button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    button.classList.toggle('is-on', enabled);
  });
}
function renderExecutionToggleStates() {
  ['new','queue','active'].forEach((kind) => setExecutionToggleState(kind, getExecutionToggleState(kind)));
}

function getOperationsSnapshot() {
  const core = shaynServices?.shaynCore;
  const status = core?.getStatus?.() || {};
  const history = core?.getMissionHistory?.() || [];
  const active = history.filter(m => ['planned','running','waiting'].includes(m.status));
  const queued = history.filter(m => ['planned','waiting'].includes(m.status));
  const completed = history.filter(m => m.status === 'completed');
  const failed = history.filter(m => ['failed','cancelled'].includes(m.status));
  const attempts = history.reduce((sum, m) => sum + Number(m.attempts || 0), 0);
  return { status, history, active, queued, completed, failed, attempts };
}

function escapeOperationText(value) {
  return String(value ?? '').replace(/[<>&]/g, ch => ({'<':'&lt;','>':'&gt;','&':'&amp;'}[ch]));
}

function formatOperationTime(value) {
  if (!value) return 'ثبت نشده';
  try { return new Date(value).toLocaleString('fa-IR'); } catch (_) { return String(value); }
}

function operationStatusLabel(status) {
  return ({
    planned:'برنامه‌ریزی‌شده', running:'در حال اجرا', waiting:'در انتظار',
    completed:'تکمیل‌شده', failed:'ناموفق', cancelled:'لغوشده', created:'ایجادشده'
  })[status] || status || 'نامشخص';
}

function renderMissionDetails(mission) {
  if (!mission) return '<div class="operation-empty">اطلاعاتی برای نمایش وجود ندارد.</div>';
  const steps = Array.isArray(mission.steps) ? mission.steps : [];
  const attempts = Array.isArray(mission.attemptLog) ? mission.attemptLog : [];
  const sources = [...new Map(attempts.flatMap(a => Array.isArray(a.sources) ? a.sources : []).filter(s => s?.url).map(s => [s.url, s])).values()];
  const stepHtml = steps.length ? steps.map((step, index) => {
    const result = step.result || step.error || step.description || 'بدون جزئیات ثبت‌شده';
    return '<div class="operation-step">' +
      '<div class="operation-step__number">' + (index + 1) + '</div>' +
      '<div class="operation-step__content"><strong>' + escapeOperationText(step.title) + '</strong>' +
      '<span>' + escapeOperationText(step.description || '') + '</span>' +
      '<small>وضعیت: ' + escapeOperationText(operationStatusLabel(step.status)) + ' — ' + escapeOperationText(result) + '</small></div></div>';
  }).join('') : '<div class="operation-empty">مراحل اجرایی ثبت نشده است.</div>';

  const attemptHtml = attempts.length ? attempts.map((a, index) =>
    '<div class="operation-attempt">' +
    '<div><strong>تلاش ' + (index + 1) + '</strong><span>' + escapeOperationText(a.strategy || 'مسیر اصلی') + '</span></div>' +
    '<p>دستور/پرس‌وجو: ' + escapeOperationText(a.query || '') + '</p>' +
    '<p>نتیجه: ' + escapeOperationText(a.success ? 'موفق' : (a.error || 'ناموفق')) + '</p>' +
    (a.sources?.length ? '<div class="operation-sources">' + a.sources.map(src => '<a href="' + escapeOperationText(src.url) + '" target="_blank" rel="noopener">' + escapeOperationText(src.title || src.url) + '</a>').join('') + '</div>' : '<small>منبع وبی برای این تلاش ثبت نشده است.</small>') +
    '</div>'
  ).join('') : '<div class="operation-empty">ریز تلاش‌ها برای این عملیات هنوز ثبت نشده است.</div>';

  const sourceHtml = sources.length ? sources.map(src => '<a class="operation-source" href="' + escapeOperationText(src.url) + '" target="_blank" rel="noopener"><strong>' + escapeOperationText(src.title || 'منبع') + '</strong><span>' + escapeOperationText(src.url) + '</span></a>').join('') : '<div class="operation-empty">منبع وبی ثبت نشده است.</div>';

  return '<div class="operation-detail">' +
    '<div class="operation-summary"><strong>' + escapeOperationText(mission.goal || 'دستور') + '</strong>' +
    '<div class="operation-meta"><span>وضعیت: ' + escapeOperationText(operationStatusLabel(mission.status)) + '</span><span>تلاش‌ها: ' + Number(mission.attempts || 0) + '</span><span>پیشرفت: ' + Number(mission.progress || 0) + '٪</span></div>' +
    '<div class="operation-meta"><span>شروع: ' + escapeOperationText(formatOperationTime(mission.createdAt)) + '</span><span>آخرین تغییر: ' + escapeOperationText(formatOperationTime(mission.updatedAt)) + '</span></div></div>' +
    '<section class="operation-section"><h3>کارهایی که شاین انجام داده</h3>' + stepHtml + '</section>' +
    '<section class="operation-section"><h3>تلاش‌ها و مسیرهای امتحان‌شده</h3>' + attemptHtml + '</section>' +
    '<section class="operation-section"><h3>منابع و جاهایی که بررسی شده</h3>' + sourceHtml + '</section>' +
    '<section class="operation-section"><h3>نتیجه نهایی</h3><div class="operation-result">' + escapeOperationText(mission.result || mission.error || 'نتیجه نهایی هنوز ثبت نشده است.') + '</div></section>' +
    '</div>';
}

let operationsViewStack = [];
let operationsCurrentView = { kind: 'menu', missionId: null };

function navigateOperationsWindow(kind = 'menu', missionId = null) {
  operationsViewStack.push({ ...operationsCurrentView });
  openOperationsWindow(kind, missionId);
}

function backOperationsWindow() {
  const previous = operationsViewStack.pop();
  if (!previous) return closeOperationsWindow(true);
  openOperationsWindow(previous.kind, previous.missionId);
}

function openOperationsWindow(kind = 'menu', missionId = null) {
  operationsCurrentView = { kind, missionId };
  const modal = $('#operationsModal');
  const title = $('#operationsModalTitle');
  const body = $('#operationsModalBody');
  if (!modal || !title || !body) return;
  closeSettings();
  const s = getOperationsSnapshot();
  const selected = missionId ? s.history.find(m => m.id === missionId) : null;
  if (kind === 'menu') {
    title.textContent = 'عملیات شاین';
    body.innerHTML = '<div class="operation-menu">' +
      '<p class="operation-text">بخش موردنظر را انتخاب کنید.</p>' +
      '<div class="operation-execution-controls">' +
      '<div class="operation-execution-row"><span>اجرای دستورهای جدید</span><button type="button" class="operation-run-toggle" data-execution-toggle="new" aria-pressed="false"></button></div>' +
      '<div class="operation-execution-row"><span>اجرای دستورهای در صف</span><button type="button" class="operation-run-toggle" data-execution-toggle="queue" aria-pressed="false"></button></div>' +
      '<div class="operation-execution-row"><span>اجرای عملیات فعال</span><button type="button" class="operation-run-toggle" data-execution-toggle="active" aria-pressed="false"></button></div>' +
      '</div>' +
      '<button type="button" class="operation-menu__item" data-operation-kind="work">گزارش کارها</button>' +
      '<button type="button" class="operation-menu__item" data-operation-kind="queue">دستورهای در صف</button>' +
      '<button type="button" class="operation-menu__item" data-operation-kind="active">عملیات فعال</button>' +
      '<button type="button" class="operation-menu__item" data-operation-kind="history">تاریخچه عملیات</button>' +
      '<button type="button" class="operation-menu__item" data-operation-kind="system">وضعیت سیستم</button>' +
      '</div>';
  } else if (selected) {
    title.textContent = 'جزئیات کامل عملیات';
    body.innerHTML = '<button type="button" class="btn btn--secondary operation-back" id="operationBackBtn">بازگشت به فهرست</button>' + renderMissionDetails(selected);
  } else {
    const titles = {work:'گزارش کارها',queue:'دستورهای در صف',active:'عملیات فعال',history:'تاریخچه عملیات',system:'وضعیت سیستم'};
    title.textContent = titles[kind] || 'مرکز عملیات شاین';
    if (kind === 'system') {
      body.innerHTML = '<div class="operation-grid">' +
        '<div class="operation-stat"><strong>' + (s.status.ready ? 'آماده' : 'غیرفعال') + '</strong><span>وضعیت هسته شاین</span></div>' +
        '<div class="operation-stat"><strong>' + s.active.length + '</strong><span>عملیات فعال</span></div>' +
        '<div class="operation-stat"><strong>' + s.attempts + '</strong><span>مجموع تلاش‌ها</span></div>' +
        '<div class="operation-stat"><strong>' + (s.status.emergencyStop?.active ? 'فعال' : 'خاموش') + '</strong><span>توقف اضطراری</span></div></div>' +
        '<section class="operation-section"><h3>وضعیت حافظه</h3><p class="operation-text">' + (s.status.ready ? 'هسته شاین در دسترس است و گزارش‌های عملیات در حافظه محلی نگهداری می‌شوند.' : 'وضعیت هسته شاین آماده نیست.') + '</p></section>';
    } else {
      const list = kind === 'queue' ? s.queued : kind === 'active' ? s.active : s.history;
      const intro = kind === 'work'
        ? '<p class="operation-text">هر دستور در این فهرست قابل باز کردن است. داخل جزئیات، تعداد تلاش‌ها، مسیرهای امتحان‌شده، مراحل اجرا و منابع بررسی‌شده نمایش داده می‌شود.</p>'
        : '<p class="operation-text">برای دیدن گزارش کامل هر دستور، روی همان مورد بزن.</p>';
      body.innerHTML = intro + (list.length ? '<div class="operation-list">' + list.map(m =>
        '<div class="operation-list__item" data-mission-id="' + escapeOperationText(m.id) + '">' +
        '<button type="button" class="operation-list__open" data-mission-id="' + escapeOperationText(m.id) + '"><span><strong>' + escapeOperationText(m.goal || m.id) + '</strong><small>' + escapeOperationText(operationStatusLabel(m.status)) + ' — ' + Number(m.attempts || 0) + ' تلاش</small></span><b>›</b></button>' +
        '<button type="button" class="operation-list__delete" data-delete-mission-id="' + escapeOperationText(m.id) + '" aria-label="حذف گزارش">حذف</button></div>'
      ).join('') + '</div>' : '<div class="operation-empty">موردی برای نمایش وجود ندارد.</div>');
    }
  }
  modal.hidden = false;
  requestAnimationFrame(() => modal.classList.add('open'));
}

function closeOperationsWindow(forceClose = false) {
  if (!forceClose && operationsViewStack.length) return backOperationsWindow();
  operationsViewStack = [];
  operationsCurrentView = { kind: 'menu', missionId: null };
  const returnToSettings = operationsReturnToSettings;
  operationsReturnToSettings = false;
  const modal = $('#operationsModal');
  if (!modal) return;
  modal.classList.remove('open');
  window.setTimeout(() => {
    modal.hidden = true;
    if (returnToSettings) openSettings(false);
  }, 220);
}

bind($('#showOperationsWindow'), 'click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  operationsViewStack = [];
  operationsReturnToSettings = true;
  openOperationsWindow('menu');
  requestAnimationFrame(renderExecutionToggleStates);
});
bind($('#operationsModalBody'), 'click', (event) => {
  const toggle = event.target.closest('[data-execution-toggle]');
  if (!toggle) return;
  const kind = toggle.dataset.executionToggle;
  const next = !getExecutionToggleState(kind);
  setExecutionToggleState(kind, next);
  notify((next ? 'اجرای ' : 'توقف اجرای ') + ({new:'دستورهای جدید',queue:'دستورهای در صف',active:'عملیات فعال'}[kind] || 'دستورها') + (next ? ' روشن شد.' : ' خاموش شد.'));
});
bind($('#operationsModalClose'), 'click', () => closeOperationsWindow());
bind($('#operationsModalBackdrop'), 'click', closeOperationsWindow);
bind($('#operationsModalBody'), 'click', async (event) => {
  const menuItem = event.target.closest('[data-operation-kind]');
  if (menuItem) return navigateOperationsWindow(menuItem.dataset.operationKind);
  const deleteButton = event.target.closest('[data-delete-mission-id]');
  if (deleteButton) {
    event.stopPropagation();
    const missionId = deleteButton.dataset.deleteMissionId;
    if (!window.confirm('این گزارش کار حذف شود؟ این حذف قابل بازگشت نیست.')) return;
    const core = shaynServices?.shaynCore;
    if (!core?.deleteMission) return notify('امکان حذف گزارش فعلاً در دسترس نیست.', true);
    const deleted = await core.deleteMission(missionId);
    if (!deleted) return notify('گزارش موردنظر پیدا نشد.', true);
    notify('گزارش کار حذف شد.');
    return navigateOperationsWindow('work');
  }
  const item = event.target.closest('[data-mission-id]');
  if (item) return navigateOperationsWindow(operationsCurrentView.kind, item.dataset.missionId);
  if (event.target.closest('#operationBackBtn')) return backOperationsWindow();
});

bind($('#toggleProxySettings'), 'click', toggleProxy);
bind($('#proxySwitch'), 'click', toggleProxy);
bind($('#addProxyPool'), 'click', addProxyPoolEntries);
bind($('#addManualProxy'), 'click', async () => {
  const input=$('#manualProxyInput'); const value=(input?.value||'').trim();
  if(!value) return notify('آدرس پروکسی را وارد کن.',true);
  const pool=await proxyPoolReady; if(!pool) return notify('استخر پروکسی آماده نیست.',true);
  await pool.add([value]); await pool.checkAll(); input.value=''; await refreshProxyPoolUI(); await refreshProxyState();
  notify('پروکسی دستی اضافه و بررسی شد.');
});
bind($('#checkProxyPool'), 'click', async () => { const pool=await proxyPoolReady; if(pool){ await pool.checkAll(); await syncPublicProxySources(true); await refreshProxyState(); notify('استخر و منابع رایگان پروکسی بررسی شدند.'); }});
bind($('#openApiKeysFromSettings'), 'click', () => openApiKeys(true));
bind($('#apiKeysDrawer'), 'click', (event) => {
  if (event.target.closest('[data-api-close]')) closeApiKeys();
});
bind($('#saveProxyUrl'), 'click', async () => { const value=($('#proxyUrlInput')?.value||'').trim(); if(value){ localStorage.setItem(PROXY_URL_KEY,value.replace(/\/$/,'')); const pool=await proxyPoolReady; if(pool) await pool.add([value]); await refreshProxyState(); await refreshProxyPoolUI(); notify('رله اصلی ذخیره شد.'); } else notify('آدرس رله را وارد کن.',true); });
bind($('#testProxy'), 'click', async () => { await refreshProxyState(); await refreshProxyPoolUI(); notify(isProxyEnabled() ? 'تست استخر انجام شد.' : 'پروکسی خاموش است؛ تست سلامت انجام شد.'); });
bind($('#saveOpenaiKey'), 'click', () => {
    const input = $('#openaiApiKey');
    const key = normalizeApiKey(input?.value);
    if (!key) return notify('کلید OpenAI را وارد کن.', true);
    if (!/^sk-[A-Za-z0-9_-]+$/.test(key) || key.startsWith('gsk_')) return notify('این کلید OpenAI نیست. کلید OpenAI باید با sk- شروع شود و کلید Groq با gsk- را اینجا وارد نکن.', true);
    localStorage.setItem('shayn.openai_api_key', key);
    localStorage.setItem('shayn.api_key.openai_api_key', key);
    input.value = '';
    setApiKeyStatus('OpenAI', true, 'ذخیره شد');
    notify('کلید OpenAI ذخیره شد.');
  }); bind($('#testOpenaiKey'), 'click', () => testApiKey('openai','OpenAI'));
bind($('#saveGithubKey'), 'click', () => saveApiKey('shayn.github_api_key','githubApiKey','GitHub')); bind($('#testGithubKey'), 'click', () => testApiKey('github','GitHub'));
bind($('#saveTelegramKey'), 'click', () => saveApiKey('shayn.telegram_api_key','telegramApiKey','Telegram')); bind($('#testTelegramKey'), 'click', () => testApiKey('telegram','Telegram'));
bind($('#saveReplicateKey'), 'click', () => saveApiKey('shayn.replicate_api_key','replicateApiKey','Replicate')); bind($('#testReplicateKey'), 'click', () => testApiKey('replicate','Replicate'));
bind($('#saveTavilyKeyPanel'), 'click', () => saveApiKey('shayn.tavily_api_key','tavilyApiKeyPanel','Tavily'));
bind($('#saveBraveSearchKey'), 'click', () => saveApiKey('shayn.brave_search_api_key','braveSearchApiKey','Brave Search')); bind($('#testTavilyKey'), 'click', () => testApiKey('tavily','Tavily'));
bind($('#testBraveSearchKey'), 'click', () => testApiKey('braveSearch','Brave Search'));
bind($('#saveGroqKeyPanel'), 'click', () => saveApiKey('shayn.groq_api_key','groqApiKeyPanel','Groq')); bind($('#testGroqKey'), 'click', () => testApiKey('groq','Groq'));
bind($('#saveGrokKey'), 'click', () => saveApiKey('shayn.grok_api_key','grokApiKey','Grok')); bind($('#testGrokKey'), 'click', () => testApiKey('grok','Grok'));
bind($('#saveHiphapKey'), 'click', () => saveApiKey('shayn.hiphap_api_key','hiphapApiKey','هیپهاپ')); bind($('#testHiphapKey'), 'click', () => testApiKey('hiphap','هیپهاپ'));
bind($('#saveAnthropicKey'), 'click', () => saveApiKey('shayn.anthropic_api_key','anthropicApiKey','Anthropic'));
bind($('#saveGeminiKey'), 'click', () => saveApiKey('shayn.gemini_api_key','geminiApiKey','Google Gemini'));
bind($('#getGeminiKey'), 'click', () => {
  const url = 'https://aistudio.google.com/apikey';
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (opened) {
    notify('صفحه رسمی Gemini باز شد. اگر CAPTCHA آمد، خودت حلش کن؛ بعد کلید را در همین پنجره وارد کن.');
  } else {
    notify('باز کردن صفحه Gemini توسط مرورگر مسدود شد؛ لینک رسمی را باز کن: aistudio.google.com/apikey', true);
  }
});
bind($('#testGeminiKey'), 'click', async () => {
  const key = (localStorage.getItem('shayn.gemini_api_key') || '').trim();
  if (!key) return notify('اول کلید Gemini را وارد و ذخیره کن.', true);
  notify('در حال تست کلید Gemini...');
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(key), { method:'GET' });
    if (response.ok) {
      notify('کلید Gemini معتبر است و API پاسخ داد.');
      return;
    }
    let detail = '';
    try { const data = await response.json(); detail = data?.error?.message || ''; } catch (_) {}
    notify('کلید Gemini تست نشد: HTTP ' + response.status + (detail ? ' — ' + detail : ''), true);
  } catch (error) {
    notify('اتصال به Gemini برقرار نشد: ' + (error?.message || error), true);
  }
});
bind($('#saveOpenrouterKey'), 'click', () => saveApiKey('shayn.openrouter_api_key','openrouterApiKey','OpenRouter'));
bind($('#saveDeepseekKey'), 'click', () => saveApiKey('shayn.deepseek_api_key','deepseekApiKey','DeepSeek'));
bind($('#saveMistralKey'), 'click', () => saveApiKey('shayn.mistral_api_key','mistralApiKey','Mistral'));
bind($('#savePerplexityKey'), 'click', () => saveApiKey('shayn.perplexity_api_key','perplexityApiKey','Perplexity'));
bind($('#saveTogetherKey'), 'click', () => saveApiKey('shayn.together_api_key','togetherApiKey','Together AI'));
bind($('#saveFireworksKey'), 'click', () => saveApiKey('shayn.fireworks_api_key','fireworksApiKey','Fireworks AI'));
bind($('#saveHuggingfaceKey'), 'click', () => saveApiKey('shayn.huggingface_api_key','huggingfaceApiKey','Hugging Face'));
bind($('#saveElevenlabsKey'), 'click', () => saveApiKey('shayn.elevenlabs_api_key','elevenlabsApiKey','ElevenLabs'));
bind($('#saveAssemblyaiKey'), 'click', () => saveApiKey('shayn.assemblyai_api_key','assemblyaiApiKey','AssemblyAI'));
bind($('#saveDeepgramKey'), 'click', () => saveApiKey('shayn.deepgram_api_key','deepgramApiKey','Deepgram'));
bind($('#saveReplicateFutureKey'), 'click', () => saveApiKey('shayn.replicate_api_key','replicateFutureApiKey','Replicate'));
bind($('#saveGoogleMapsKey'), 'click', () => saveApiKey('shayn.google_maps_api_key','googleMapsApiKey','Google Maps'));
bind($('#saveTwilioKey'), 'click', () => saveApiKey('shayn.twilio_api_key','twilioApiKey','Twilio'));
bind($('#saveDiscordKey'), 'click', () => saveApiKey('shayn.discord_api_key','discordApiKey','Discord'));
bind($('#saveSlackKey'), 'click', () => saveApiKey('shayn.slack_api_key','slackApiKey','Slack'));
bind($('#saveCustomApiKey'), 'click', () => {
  const name = ($('#customApiKeyName')?.value || '').trim();
  const key = ($('#customApiKey')?.value || '').trim();
  if (!name || !key) return notify('نام سرویس و کلید را وارد کن.', true);
  localStorage.setItem('shayn.custom_api_key.' + name.toLowerCase().replace(/[^a-z0-9_-]+/g,'_'), key);
  $('#customApiKeyName').value = ''; $('#customApiKey').value = '';
  notify('کلید سرویس سفارشی ذخیره شد.');
});

bind($('#newChatBtn'), 'click', resetConversation);
bind($('#clearHistory'), 'click', () => {
  resetConversation();
  $('#historyItems')?.replaceChildren();
  localStorage.removeItem('shayn.chat_history');
  notify('گفتگوهای فعلی پاک شدند؛ کلیدهای API حفظ شدند.');
});
bind($('#settingsDrawer'), 'click', (event) => {
  if (event.target.closest('[data-close]')) closeSettings();
});

document.querySelectorAll('.chip[data-prompt]').forEach((chip) => {
  bind(chip, 'click', () => sendMessage(chip.dataset.prompt || ''));
});

updatePowerButton();


// Privacy Proxy settings


bind($('#saveGroqKey'), 'click', () => {
  const input = $('#groqApiKey');
  const key = input?.value.trim() || '';
  if (!key) return notify('لطفاً کلید Groq API را وارد کنید.', true);
  if (!key.startsWith('gsk_')) return notify('فرمت کلید Groq نامعتبر است؛ باید با gsk_ شروع شود.', true);
  localStorage.setItem('shayn.groq_api_key', key);
  window.GROQ_API_KEY = key;
  input.value = '';
  notify('کلید Groq ذخیره شد.');
});

bind($('#saveTavilyKey'), 'click', () => {
  const input = $('#tavilyApiKey');
  const key = input?.value.trim() || '';
  if (!key) return notify('لطفاً کلید Tavily را وارد کنید.', true);
  localStorage.setItem('shayn.tavily_api_key', key);
  input.value = '';
  notify('کلید جست‌وجوی زنده ذخیره شد.');
});

bind($('#saveLiveKitConfig'), 'click', () => {
  const serverUrl = $('#livekitServerUrl')?.value.trim() || '';
  const tokenEndpoint = $('#livekitTokenEndpoint')?.value.trim() || '';
  const agentName = $('#livekitAgentName')?.value.trim() || 'ShaynVoiceAgent';
  if (!serverUrl || !tokenEndpoint) return notify('آدرس سرور و Token Endpoint لایوکیت را وارد کن.', true);
  localStorage.setItem('shayn.livekit_server_url', serverUrl);
  localStorage.setItem('shayn.livekit_token_endpoint', tokenEndpoint);
  localStorage.setItem('shayn.livekit_agent_name', agentName);
  notify('تنظیمات LiveKit ذخیره شد.');
});

bind($('#darkToggle'), 'change', (event) => applyTheme(event.target.checked));
bind($('#fontSelect'), 'change', (event) => applyFontSize(event.target.value));
bind($('#languageSelect'), 'change', (event) => applyLanguage(event.target.value));


// دریافت کلید برای همه سرویس‌های API — فقط صفحه رسمی سرویس را باز می‌کند و CAPTCHA/ورود را به کاربر می‌سپارد.
(function setupUniversalApiKeyHelpers() {
  const pages = {
    openaiApiKey:'https://platform.openai.com/api-keys',
    githubApiKey:'https://github.com/settings/tokens',
    telegramApiKey:'https://my.telegram.org/apps',
    replicateApiKey:'https://replicate.com/account/api-tokens',
    tavilyApiKeyPanel:'https://app.tavily.com/home',
    braveSearchApiKey:'https://api.search.brave.com/app/keys',
    groqApiKeyPanel:'https://console.groq.com/keys',
    grokApiKey:'https://console.x.ai/',
    hiphapApiKey:'https://hiphap.com/',
    anthropicApiKey:'https://console.anthropic.com/settings/keys',
    geminiApiKey:'https://aistudio.google.com/apikey',
    openrouterApiKey:'https://openrouter.ai/keys',
    deepseekApiKey:'https://platform.deepseek.com/api_keys',
    mistralApiKey:'https://console.mistral.ai/api-keys',
    perplexityApiKey:'https://www.perplexity.ai/settings/api',
    togetherApiKey:'https://api.together.ai/settings/api-keys',
    fireworksApiKey:'https://fireworks.ai/account/api-keys',
    huggingfaceApiKey:'https://huggingface.co/settings/tokens',
    elevenlabsApiKey:'https://elevenlabs.io/app/settings/api-keys',
    assemblyaiApiKey:'https://www.assemblyai.com/app/account',
    deepgramApiKey:'https://console.deepgram.com/',
    replicateFutureApiKey:'https://replicate.com/account/api-tokens',
    googleMapsApiKey:'https://console.cloud.google.com/apis/credentials',
    twilioApiKey:'https://console.twilio.com/us1/account/keys-credentials/api-keys',
    discordApiKey:'https://discord.com/developers/applications',
    slackApiKey:'https://api.slack.com/apps'
  };
  Object.entries(pages).forEach(([inputId, url]) => {
    const input = document.getElementById(inputId);
    const field = input?.closest('.setting__field');
    if (!input || !field || field.querySelector('[data-get-api-key]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--secondary';
    button.textContent = 'دریافت کلید';
    button.dataset.getApiKey = inputId;
    button.addEventListener('click', () => {
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      notify(opened
        ? 'صفحه رسمی سرویس باز شد. ورود و CAPTCHA را خودت انجام بده؛ سپس کلید را در شاین وارد کن.'
        : 'مرورگر اجازه باز کردن صفحه را نداد؛ صفحه رسمی سرویس را دستی باز کن.', !opened);
    });
    field.appendChild(button);
  });
})();

loadKeys();
applyTheme(localStorage.getItem('shayn.dark_mode') === null
  ? ($('#darkToggle')?.checked ?? true)
  : localStorage.getItem('shayn.dark_mode') === '1');
applyFontSize(localStorage.getItem('shayn.font_size') || $('#fontSelect')?.value || 'md');
applyLanguage(localStorage.getItem('shayn.language') || $('#languageSelect')?.value || 'fa');
if (sendBtn) sendBtn.disabled = !inputEl?.value.trim();


/* ویدیوی کوچک کاربر در تماس تصویری: حرکت آزاد + تغییر اندازه با دو انگشت */
(function setupVisionUserTileControls() {
  const tile = document.querySelector('.vision-tile--user');
  const stage = document.querySelector('.vision-call-stage');
  if (!tile || !stage || tile.dataset.controlsReady === '1') return;
  tile.dataset.controlsReady = '1';

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const pointers = new Map();
  let startLeft = 0, startTop = 0, startWidth = 0, startHeight = 0;
  let startDistance = 0, startMidX = 0, startMidY = 0;

  const getStage = () => stage.getBoundingClientRect();
  const getTile = () => tile.getBoundingClientRect();

  function setPosition(left, top) {
    const s = getStage();
    const t = getTile();
    tile.style.left = clamp(left, 0, Math.max(0, s.width - t.width)) + 'px';
    tile.style.top = clamp(top, 0, Math.max(0, s.height - t.height)) + 'px';
    tile.style.right = 'auto';
  }

  function distance() {
    const pts = [...pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  function midpoint() {
    const pts = [...pointers.values()];
    return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  }

  tile.addEventListener('pointerdown', (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    tile.setPointerCapture?.(event.pointerId);
    const s = getStage();
    const t = getTile();

    if (pointers.size === 1) {
      startLeft = t.left - s.left;
      startTop = t.top - s.top;
      startWidth = t.width;
      startHeight = t.height;
      tile.classList.add('is-dragging');
    } else if (pointers.size === 2) {
      startDistance = distance();
      startWidth = t.width;
      startHeight = t.height;
      startLeft = t.left - s.left;
      startTop = t.top - s.top;
      const mid = midpoint();
      startMidX = mid.x;
      startMidY = mid.y;
    }
    event.preventDefault();
  }, { passive: false });

  tile.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const s = getStage();

    if (pointers.size >= 2) {
      const d = distance();
      const scale = startDistance ? d / startDistance : 1;
      const width = clamp(startWidth * scale, 90, Math.min(360, Math.max(90, s.width - 12)));
      const height = clamp(startHeight * scale, 120, Math.min(520, Math.max(120, s.height - 12)));
      tile.style.width = width + 'px';
      tile.style.height = height + 'px';

      const mid = midpoint();
      setPosition(startLeft + (mid.x - startMidX), startTop + (mid.y - startMidY));
    } else if (pointers.size === 1) {
      const p = pointers.get(event.pointerId);
      setPosition(startLeft + (p.x - event.clientX) + (event.clientX - event.clientX), startTop + (p.y - event.clientY) + (event.clientY - event.clientY));
      // موقعیت بر اساس نقطه شروع هر اشاره
      const origin = tile._visionPointerOrigin;
      if (origin) setPosition(origin.left + (p.x - origin.x), origin.top + (p.y - origin.y));
    }
    event.preventDefault();
  }, { passive: false });

  tile.addEventListener('pointerup', (event) => {
    pointers.delete(event.pointerId);
    tile.releasePointerCapture?.(event.pointerId);
    if (pointers.size === 0) {
      tile.classList.remove('is-dragging');
      tile._visionPointerOrigin = null;
    }
  });

  tile.addEventListener('pointercancel', (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size === 0) tile.classList.remove('is-dragging');
  });

  tile.addEventListener('pointerdown', (event) => {
    if (pointers.size === 1) {
      const s = getStage();
      const t = getTile();
      tile._visionPointerOrigin = {
        x: event.clientX,
        y: event.clientY,
        left: t.left - s.left,
        top: t.top - s.top
      };
    }
  }, { passive: false });

  window.addEventListener('resize', () => {
    const s = getStage();
    const t = getTile();
    if (!s.width || !t.width) return;
    setPosition(t.left - s.left, t.top - s.top);
  });
})();

window.addEventListener('beforeunload', () => { stopVisionConversation(); stopVoiceConversation(); });

window.addEventListener('online', () => { notify('اتصال اینترنت برقرار شد؛ درخواست‌های ذخیره‌شده دوباره اجرا می‌شوند.'); setTimeout(flushOfflineQueue, 500); });
window.addEventListener('offline', () => notify('اتصال اینترنت قطع شد؛ درخواست‌های بعدی در صف آفلاین ذخیره می‌شوند.', true));
