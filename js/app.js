
// Shayn fast-update bootstrap: always check for a newer service worker immediately.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    (async () => {
      try {
        const SHAYN_PERF_FASTPATH={cacheTtlMs:120000,maxParallelSources:6,skipHeavySearchForSimple:true};
 registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          const url = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
          if (url.includes('/shayn/sw.js')) {
            await reg.update().catch(() => {});
            if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        }
        const registration = await navigator.serviceWorker.register('/shayn/sw.js?v=420', { updateViaCache: 'none' });
        await registration.update().catch(() => {});
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch (_) {}
    })();
  });
}
let shaynChartRendererReady = import('./shaynChartRenderer.js?v=260').then(m=>m).catch(()=>null);
let llmRouter = null;
let shaynLocalChatCore = null;
let shaynCognitiveOrchestrator = null;
let shaynKnowledgeRetrievalCore = null;
let shaynAIKnowledgeIngestionCore = null;
let shayn98ReasoningCore = null;
let shaynHumanConceptualCore = null;
let shayn98KnowledgeCore = null;
let shaynUniversalKnowledgeCore = null;
const shaynUniversalKnowledgeReady = import('./shaynUniversalKnowledgeCore.js?v=300').then(m=>{ shaynUniversalKnowledgeCore=m.shaynUniversalKnowledgeCore; window.shaynUniversalKnowledgeCore=shaynUniversalKnowledgeCore; return shaynUniversalKnowledgeCore; }).catch(()=>null);
let shaynSpiderArchitecture = null;
let shaynFrontierCapabilityLayer = null;
let shaynIndependentSearchCore = null;
let shaynFiveStarCapabilityCore = null;
const shaynFiveStarCapabilityReady = import('./shaynFiveStarCapabilityCore.js?v=1').then(m=>{ shaynFiveStarCapabilityCore=m.shaynFiveStarCapabilityCore; return shaynFiveStarCapabilityCore; }).catch(()=>null);
const shaynIndependentSearchReady = import('./shaynIndependentSearchCore.js?v=422').then(m=>{ shaynIndependentSearchCore=m.shaynIndependentSearchCore; window.shaynIndependentSearchCore=shaynIndependentSearchCore; return shaynIndependentSearchCore; }).catch(err=>{ window.shaynIndependentSearchLoadError=err; window.shaynIndependentSearchLoadDiagnostics={name:err?.name||'Error',message:String(err?.message||err),stack:String(err?.stack||''),file:'js/shaynIndependentSearchCore.js',stage:'ES module import / JavaScript parser'}; throw err; });

// Keep the center test marker synchronized with the active independent-search version.
async function syncBuildMarkerToIndependentSearchVersion(){
  try {
    const core=shaynIndependentSearchCore || await shaynIndependentSearchReady;
    const status=core?.status ? await core.status() : null;
    const marker=document.getElementById('shaynBuildMarker');
    if(marker && Number.isFinite(Number(status?.version))){
      const version=String((String(document.querySelector('script[type="module"][src*="app.js"]')?.src||'').match(/[?&]v=(\d+)/)||[])[1] || status.version);
      marker.textContent=version;
      marker.setAttribute('aria-label','نسخه تست شاین '+version);
      marker.setAttribute('title','نسخه موتور جست‌وجوی مستقل شاین '+version);
    }
  } catch (_) {}
}
window.addEventListener('DOMContentLoaded', syncBuildMarkerToIndependentSearchVersion);



const shaynFrontierCapabilityReady = import('./shaynFrontierCapabilityLayer.js?v=287').then(m=>{ shaynFrontierCapabilityLayer=m.shaynFrontierCapabilityLayer; return shaynFrontierCapabilityLayer; }).catch(()=>null);
const shaynSpiderArchitectureReady = import('./shaynSpiderArchitecture.js?v=3').then(m=>{ shaynSpiderArchitecture=m.shaynSpiderArchitecture; return shaynSpiderArchitecture; }).catch(()=>null);
const shayn98KnowledgeReady = import('./shayn98KnowledgeCore.js?v=285').then(m=>{ shayn98KnowledgeCore=m.shayn98KnowledgeCore; return shayn98KnowledgeCore; }).catch(()=>null);
const shaynHumanConceptualReady = import('./shaynHumanConceptualCore.js?v=2').then(m=>{ shaynHumanConceptualCore=m.shaynHumanConceptualCore; window.shaynHumanConceptualCore=shaynHumanConceptualCore; return shaynHumanConceptualCore; }).catch(()=>null);
const shayn98ReasoningReady = import('./shayn98ReasoningCore.js?v=291').then(m=>{ shayn98ReasoningCore=m.shayn98ReasoningCore; return shayn98ReasoningCore; }).catch(()=>null);
const shaynAIKnowledgeReady = import('./shaynAIKnowledgeIngestionCore.js?v=284').then(m=>{ shaynAIKnowledgeIngestionCore=m.shaynAIKnowledgeIngestionCore; return shaynAIKnowledgeIngestionCore; }).catch(()=>null);
const shaynKnowledgeRetrievalReady = import('./shaynKnowledgeRetrievalCore.js?v=360').then(m=>{ shaynKnowledgeRetrievalCore=m.shaynKnowledgeRetrievalCore; return shaynKnowledgeRetrievalCore; }).catch(()=>null);
const shaynCognitiveOrchestratorReady = import('./shaynCognitiveOrchestrator.js?v=285').then(m=>{ shaynCognitiveOrchestrator=m.shaynCognitiveOrchestrator; return shaynCognitiveOrchestrator; }).catch(()=>null);
const localChatCoreReady = import('./shaynLocalChatCore.js?v=481')
  .then((module) => { shaynLocalChatCore = module.shaynLocalChatCore; return shaynLocalChatCore; })
  .catch((error) => { console.error('Internal generative model failed to load:', error); return null; });
let shaynProxyPool = null;
// Agent routing is temporarily isolated from the user/Shayn path.
let multiAgentOrchestrator = null;
const voicePipelineReady = import('./voicePipeline.js?v=280').then(m => m.shaynVoicePipeline || null).catch(() => null);
const llmRouterReady = import('./llmRouter.js?v=279')
  .then((module) => { llmRouter = module.llmRouter; return llmRouter; })
  .catch((error) => { console.error('LLM Router failed to load:', error); return null; });
const proxyPoolReady = import('./proxyPool.js?v=279').then(module => { shaynProxyPool = module.shaynProxyPool; return shaynProxyPool; }).catch(() => null);
const multiAgentOrchestratorReady = Promise.resolve(null);
let shaynLocalIntelligence = null;
const localIntelligenceReady = import('./localIntelligenceCore.js?v=279')
  .then((module) => { shaynLocalIntelligence = module.localIntelligenceCore; return shaynLocalIntelligence; })
  .catch((error) => { console.warn('Local intelligence unavailable; chat continues:', error); return null; });
let semanticIntentRouter = null;
let interfaceInputCore = null;
const shaynMemoryLearningReady = import('./shaynMemoryLearningCores.js?v=279').then(m => m).catch(() => null);
const shaynArchiveMemoryReady = import('./shaynArchiveMemoryCore.js?v=279').then(m => m.shaynArchiveMemoryCore || null).catch(() => null);
const interfaceInputCoreReady = import('./interfaceInputCore.js?v=472').then(m => { interfaceInputCore = m.interfaceInputCore; return interfaceInputCore; }).catch(() => null);
const semanticIntentRouterReady = import('./intentRouter.js?v=279').then(m => { semanticIntentRouter = m.semanticIntentRouter; return semanticIntentRouter; }).catch(() => null);
let shaynServices = null;
let colloquialUnderstandingReady = import('./colloquialUnderstanding.js?v=472').then(m=>m.colloquialUnderstanding||null).catch(()=>null);
let memoryManagerReady = import('./memoryManager.js?v=279')
  .then((module) => module.memoryManager || null)
  .catch((error) => { console.error('Direct memory manager failed to load:', error); return null; });
// Agent transports are temporarily disabled; local Shayn paths remain available.
let liveKitReady = Promise.resolve(null);
let voiceAgentReady = Promise.resolve(null);
let visionAgentReady = import('./visionAgent.js?v=433').then(module => module?.visionAgent ? module : null).catch((error) => { console.error('Vision core failed to load:', error); return null; });
let shaynCoreLoadError = null;
const loadShaynCore = async (version = 481, retry = false) => {
  try {
    const module = await import('./shaynCoreServices.js?v=' + version + (retry ? '&retry=' + Date.now() : ''));
    shaynServices = module.shaynCore || null;
    if (!shaynServices?.execute) throw new Error('Shayn Core module loaded but shaynCore.execute is unavailable.');
    shaynCoreLoadError = null;
    window.shaynCoreLoadError = null;
    return shaynServices;
  } catch (error) {
    shaynCoreLoadError = {
      name: error?.name || 'Error',
      message: String(error?.message || error),
      stack: String(error?.stack || ''),
      file: 'js/shaynCoreServices.js',
      stage: 'ES module import / dependency graph',
      at: new Date().toISOString()
    };
    window.shaynCoreLoadError = shaynCoreLoadError;
    console.error('Shayn Core failed to load:', shaynCoreLoadError);
    if (!retry) return loadShaynCore(version, true);
    return null;
  }
};
let shaynCoreReady = loadShaynCore();

const $ = (selector) => document.querySelector(selector);

window.shaynAndroid = {
  available: () => typeof window.ShaynAndroid !== 'undefined',
  openAccessibilitySettings: () => window.ShaynAndroid?.openAccessibilitySettings?.() ?? false,
  isAccessibilityEnabled: () => window.ShaynAndroid?.isAccessibilityEnabled?.() ?? false,
  isDeviceControlEnabled: () => window.ShaynAndroid?.isDeviceControlEnabled?.() ?? false,
  setDeviceControlEnabled: (value) => window.ShaynAndroid?.setDeviceControlEnabled?.(!!value) ?? false,
  isWakeOnVoiceEnabled: () => window.ShaynAndroid?.isWakeOnVoiceEnabled?.() ?? false,
  setWakeOnVoiceEnabled: (value) => window.ShaynAndroid?.setWakeOnVoiceEnabled?.(!!value) ?? false,
  requestWakeOnVoicePermission: () => window.ShaynAndroid?.requestWakeOnVoicePermission?.() ?? false,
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
// --- Android device-control master switch ---
function isDeviceControlEnabled() {
  try {
    if (window.shaynAndroid?.available?.()) return !!window.shaynAndroid.isDeviceControlEnabled();
    return localStorage.getItem('shayn.device_control_enabled') === '1';
  } catch (_) { return false; }
}
function setDeviceControlEnabled(enabled) {
  const value = !!enabled;
  try { localStorage.setItem('shayn.device_control_enabled', value ? '1' : '0'); } catch (_) {}
  if (window.shaynAndroid?.available?.()) {
    window.shaynAndroid.setDeviceControlEnabled(value);
  }
  const toggle = $('#deviceControlToggle');
  if (toggle) toggle.checked = value;
  return value;
}
function updateDeviceControlToggle() {
  const toggle = $('#deviceControlToggle');
  if (toggle) toggle.checked = isDeviceControlEnabled();
}
function isWakeOnVoiceEnabled() {
  try {
    if (window.shaynAndroid?.available?.()) return !!window.shaynAndroid.isWakeOnVoiceEnabled();
    return localStorage.getItem('shayn.wake_on_voice') === '1';
  } catch (_) { return false; }
}
function setWakeOnVoiceEnabled(enabled) {
  const value = !!enabled;
  try { localStorage.setItem('shayn.wake_on_voice', value ? '1' : '0'); } catch (_) {}
  if (window.shaynAndroid?.available?.()) window.shaynAndroid.setWakeOnVoiceEnabled(value);
  const toggle = $('#wakeOnVoiceToggle');
  if (toggle) toggle.checked = value;
  return value;
}
function updateWakeOnVoiceToggle() {
  const toggle = $('#wakeOnVoiceToggle');
  if (toggle) toggle.checked = isWakeOnVoiceEnabled();
}
// --- Privacy Proxy control ---
const PROXY_URL_KEY = 'shayn.proxy_url';
const PROXY_ENABLED_KEY = 'shayn.proxy_enabled';
function getProxyUrl() { try { return String(localStorage.getItem(PROXY_URL_KEY) || '').trim().replace(/\/$/, ''); } catch (_) { return ''; } }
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
localStorage.setItem('shayn.voice.livekitPriority', '3');
let voiceReplyMode = false;

function getSpeechRecognition() {
  if (voiceRecognition) return voiceRecognition;

  // در نسخه ۲۲۰۵ مدل محلی STT ممکن است هنوز asset نداشته باشد.
  // برای اینکه کلید تماس صوتی بی‌عمل نماند، ابتدا SpeechRecognition خود دستگاه را امتحان می‌کنیم.
  const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (BrowserRecognition) {
    try {
      voiceRecognition = new BrowserRecognition();
      voiceRecognition.lang = 'fa-IR';
      voiceRecognition.continuous = true;
      voiceRecognition.interimResults = true;
      voiceRecognition.maxAlternatives = 1;
    } catch (_) {
      voiceRecognition = null;
    }
  }

  // اگر مرورگر موتور گفتار نداشت، فقط آن‌وقت موتور محلی هسته یک را امتحان کن.
  if (!voiceRecognition) {
    const engine = window.ShaynVoiceEngineCore;
    if (engine?.createRecognition) {
      try {
        voiceRecognition = engine.createRecognition({ lang:'fa-IR', continuous:true, interimResults:true, maxAlternatives:1 });
      } catch (_) {
        voiceRecognition = null;
      }
    }
  }

  if (!voiceRecognition) return null;

  voiceRecognition.onstart = () => {
    voiceActive=true;
    voiceBtnState(true);
    notify('تماس صوتی شاین فعال شد؛ صحبت کن.');
  };
  voiceRecognition.onresult = async (event) => {
    let finalText='';
    const results=event.results||[];
    for(let i=event.resultIndex||0;i<results.length;i++){
      if(results[i]?.isFinal) finalText += results[i]?.[0]?.transcript||results[i]?.[0]?.text||'';
    }
    if(voiceSpeaking||!finalText.trim()||sending)return;
    const pipeline=await voicePipelineReady;
    if(pipeline) await pipeline.runTurn({transcript:finalText.trim(),speak:true,processText:(text,options)=>sendMessage(text,{...(options||{}),sourceType:'audio'})});
    else await sendMessage(finalText.trim(),{speakReply:true,voicePipeline:true,sourceType:'audio'});
  };
  voiceRecognition.onerror=(event)=>{
    if (event?.error === 'aborted' || event?.error === 'no-speech') return;
    voiceActive=false;
    voiceBtnState(false);
    notify('خطای میکروفون/تشخیص گفتار: '+(event?.error||'unknown'),true);
  };
  voiceRecognition.onend=()=>{
    if(voiceActive&&!voiceSpeaking){
      try{voiceRecognition.start();}catch(_){}
    } else {
      voiceBtnState(false);
    }
  };
  return voiceRecognition;
}

function primeSpeechSynthesis() {
  try {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return false;
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume?.();
    const unlock = new SpeechSynthesisUtterance('.');
    unlock.lang = 'fa-IR';
    unlock.volume = 0;
    unlock.rate = 10;
    unlock.pitch = 0.1;
    unlock.onend = () => { try { synth.resume?.(); } catch (_) {} };
    unlock.onerror = () => {};
    synth.speak(unlock);
    shaynTtsUnlocked = true;
    return true;
  } catch (_) {
    return false;
  }
}

function openVoiceCallOverlay(status = 'در حال اتصال...') {
  const overlay = $('#voiceCallOverlay');
  if (!overlay) return;
  const statusEl = $('#voiceCallStatus');
  const hintEl = $('#voiceCallHint');
  if (statusEl) statusEl.textContent = status;
  if (hintEl) hintEl.textContent = 'گوش می‌دم...';
  overlay.hidden = false;
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('voice-call-open');
  requestAnimationFrame(() => overlay.classList.add('is-open'));
  const mute = $('#voiceCallMute');
  if (mute) {
    mute.setAttribute('aria-pressed', 'false');
    mute.textContent = '🎙️';
  }
}

function updateVoiceCallOverlay(active, status = null) {
  const overlay = $('#voiceCallOverlay');
  if (!overlay) return;
  const orb = $('#voiceCallOrb');
  const statusEl = $('#voiceCallStatus');
  const hintEl = $('#voiceCallHint');
  if (status) {
    if (statusEl) statusEl.textContent = status;
    if (hintEl) hintEl.textContent = status;
  }
  if (orb) orb.classList.toggle('is-active', !!active);
  overlay.classList.toggle('is-speaking', !!voiceSpeaking);
}

function closeVoiceCallOverlay() {
  const overlay = $('#voiceCallOverlay');
  if (!overlay) return;
  overlay.classList.remove('is-open');
  overlay.classList.remove('is-speaking');
  document.body.classList.remove('voice-call-open');
  overlay.setAttribute('aria-hidden', 'true');
  window.setTimeout(() => { if (!voiceActive && !liveKitSession) overlay.hidden = true; }, 180);
}

function setVoiceCallMute(muted) {
  const recognition = voiceRecognition;
  const mute = $('#voiceCallMute');
  if (muted) {
    try { liveKitSession?.room?.localParticipant?.setMicrophoneEnabled?.(false); } catch (_) {}
    try { recognition?.stop(); } catch (_) {}
    if (mute) { mute.setAttribute('aria-pressed', 'true'); mute.textContent = '🔇'; }
    updateVoiceCallOverlay(true, 'میکروفون خاموش است');
  } else {
    try { liveKitSession?.room?.localParticipant?.setMicrophoneEnabled?.(true); } catch (_) {}
    if (mute) { mute.setAttribute('aria-pressed', 'false'); mute.textContent = '🎙️'; }
    try { if (recognition && voiceActive) recognition.start(); } catch (_) {}
    updateVoiceCallOverlay(true, 'گوش می‌دم...');
  }
}

async function toggleVoiceConversation() {
  unlockShaynAudio();
  if (voiceActive) {
    await stopVoiceConversation();
    return;
  }
  const recognition = getSpeechRecognition();
  if (!recognition) {
    notify('موتور تشخیص گفتار محلی شاین آماده نیست.', true);
    return;
  }
  voiceActive = true;
  voiceReplyMode = true;
  openVoiceCallOverlay('در حال فعال‌سازی میکروفون...');
  try {
    await recognition.start();
    updateVoiceCallOverlay(true, 'گوش می‌دم...');
  } catch (error) {
    voiceActive = false;
    voiceReplyMode = false;
    voiceBtnState(false);
    notify('شروع تماس صوتی ناموفق بود: ' + (error?.message || error), true);
  }
}

function voiceBtnState(active) {
  const button = $('#voiceBtn');
  if (!button) return;
  button.dataset.active = active ? '1' : '0';
  button.setAttribute('aria-label', active ? 'توقف مکالمه صوتی' : 'شروع مکالمه صوتی');
  button.title = active ? 'توقف مکالمه صوتی' : 'مکالمه صوتی';
  if (active) updateVoiceCallOverlay(true);
  else closeVoiceCallOverlay();
}

let shaynTtsAudio = null;
const SHAYN_TTS_SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let shaynTtsUnlocked = false;

function unlockShaynAudio() {
  try {
    primeSpeechSynthesis();
    if (!shaynTtsAudio) {
      shaynTtsAudio = new Audio();
      shaynTtsAudio.preload = 'auto';
      shaynTtsAudio.playsInline = true;
    }
    shaynTtsAudio.src = SHAYN_TTS_SILENCE;
    shaynTtsAudio.volume = 0.001;
    const p = shaynTtsAudio.play();
    if (p?.then) p.then(() => {
      shaynTtsAudio.pause();
      shaynTtsAudio.currentTime = 0;
      shaynTtsUnlocked = true;
    }).catch(() => {});
    return p;
  } catch (_) {
    return Promise.resolve();
  }
}

let shaynTtsQueue = Promise.resolve();

function splitTtsText(text, maxLength = 180) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const sentences = normalized.split(/(?<=[.!?؟،؛:])\s+/);
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (!sentence) continue;
    if ((current + ' ' + sentence).trim().length <= maxLength) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxLength) current = sentence;
      else {
        for (let i = 0; i < sentence.length; i += maxLength) chunks.push(sentence.slice(i, i + maxLength));
        current = '';
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function speakWithIndependentTts(text) {
  const value=String(text||'').replace(/\\s+/g,' ').trim();
  if(!value) return false;

  // در اندروید، اگر پل بومی صدا در دسترس باشد، مستقیماً از خروجی صوتی دستگاه استفاده کن.
  const nativeTts=window.ShaynAndroid;
  if(nativeTts?.speakText && nativeTts?.isTtsAvailable) {
    try {
      if(nativeTts.isTtsAvailable()) {
        const gender=localStorage.getItem('shayn.voice_gender') || 'female';
        if(nativeTts.speakText(value,gender)) return true;
      }
    } catch(error) {
      console.warn('Shayn native Android TTS unavailable:',error);
    }
  }

  // سپس TTS مستقل هسته یک شاین.
  const engine=window.ShaynVoiceEngineCore;
  if(engine?.speak) {
    try {
      const result=await engine.speak(value,{lang:'fa-IR',rate:.92,pitch:1,volume:1});
      if(result?.ok) return true;
    } catch(_) {}
  }

  // اگر مدل TTS محلی آماده نیست، صدای مرورگر را با آماده‌سازی صریح اجرا کن.
  if('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
    const synth=window.speechSynthesis;
    if (!shaynTtsUnlocked) primeSpeechSynthesis();
    synth.resume?.();
    const waitForVoices=()=>new Promise(resolve=>{
      const voices=synth.getVoices?.()||[];
      if(voices.length) return resolve(voices);
      let done=false;
      const finish=()=>{if(done)return;done=true;synth.removeEventListener?.('voiceschanged',finish);resolve(synth.getVoices?.()||[]);};
      synth.addEventListener?.('voiceschanged',finish);
      setTimeout(finish,1200);
    });
    const voices=await waitForVoices();
    const faVoice=voices.find(v=>/^fa(?:-|_)/i.test(v.lang)) || voices.find(v=>/persian|فارسی/i.test(v.name||'')) || null;

    await new Promise((resolve,reject)=>{
      let settled=false;
      const finish=(error)=>{
        if(settled)return;
        settled=true;
        clearTimeout(timer);
        error?reject(error):resolve();
      };
      const utterance=new SpeechSynthesisUtterance(value);
      utterance.lang='fa-IR';
      if(faVoice) utterance.voice=faVoice;
      utterance.rate=.92;
      utterance.pitch=1;
      utterance.volume=1;
      utterance.onend=()=>finish();
      utterance.onerror=(event)=>finish(new Error(event?.error||'browser_tts_error'));
      const timer=setTimeout(()=>finish(new Error('browser_tts_timeout')),Math.max(8000,value.length*90));
      synth.cancel();
      synth.resume?.();
      synth.speak(utterance);
      setTimeout(()=>{ if(synth.paused) synth.resume?.(); },250);
    });
    return true;
  }
  throw new Error('voice_output_unavailable');
}

function speakShayn(text) {
  const message=String(text||'').replace(/\\s+/g,' ').trim();
  // پاسخ صوتی ممکن است دقیقاً بعد از پایان یک قطعه STT برسد؛
  // در آن لحظه voiceActive برای چند میلی‌ثانیه false می‌شود اما voiceReplyMode هنوز فعال است.
  if(!message||(!voiceActive&&!voiceReplyMode))return;
  voiceSpeaking=true;updateVoiceCallOverlay(true,'شاین در حال صحبت است...');
  shaynTtsQueue=shaynTtsQueue.catch(()=>{}).then(()=>speakWithIndependentTts(message)).catch(error=>{console.warn('Shayn local TTS unavailable:',error);notify('مدل TTS محلی شاین نصب/آماده نیست.',true);}).finally(()=>{voiceSpeaking=false;if(voiceActive)updateVoiceCallOverlay(true,'گوش می‌دم...');});
}

async function stopVoiceConversation() {
  if (voiceAgent) {
    try { await voiceAgent.stop(); } catch (_) {}
  }
  if (liveKitSession) {
    try { await stopLiveKitVoiceConversation(); } catch (_) {}
  }
  voiceActive = false;
  voiceReplyMode = false;
  voiceSpeaking = false;
  try { voiceRecognition?.stop(); } catch (_) {}
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  voiceBtnState(false);
  notify('مکالمه صوتی متوقف شد.');
}

async function startLiveKitVoiceConversation() {
  // Deprecated for Shayn voice: external LiveKit voice is intentionally disabled.
  return false;
}

function startShaynVideo() {
  const video = $('#shaynVideo');
  const fallback = $('#shaynAvatarFallback');
  const avatarData = window.SHAYN_AVATAR_DATA_URL || '';
  if (fallback && avatarData) fallback.src = avatarData;
  if (!video || !HTMLCanvasElement.prototype.captureStream) {
    if (fallback) fallback.style.display = 'block';
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 720;
  const ctx = canvas.getContext('2d', { alpha: false });
  const avatar = new Image();
  avatar.decoding = 'async';
  avatar.src = window.SHAYN_AVATAR_DATA_URL || '';
  const startedAt = performance.now();

  const draw = (now) => {
    const t = (now - startedAt) / 1000;
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (avatar.complete && avatar.naturalWidth) {
      const iw = avatar.naturalWidth;
      const ih = avatar.naturalHeight;
      const scale = Math.max(canvas.width / iw, canvas.height / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const speaking = !!voiceSpeaking;
      const motion = 1 + Math.sin(t * (speaking ? 5.2 : 1.7)) * (speaking ? 0.006 : 0.003);
      const x = (canvas.width - dw * motion) / 2;
      const y = (canvas.height - dh * motion) / 2;
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.scale(motion, motion);
      ctx.translate(-canvas.width / 2, -canvas.height / 2);
      ctx.drawImage(avatar, x, y, dw, dh);
      ctx.restore();

      if (speaking) {
        const glow = 0.08 + (Math.sin(t * 7) + 1) * 0.025;
        ctx.fillStyle = 'rgba(0,210,255,' + glow.toFixed(3) + ')';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    } else {
      ctx.fillStyle = '#101827';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#58e1ff';
      ctx.font = 'bold 52px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Shayn', canvas.width / 2, canvas.height / 2);
    }

    shaynVideoAnimation = requestAnimationFrame(draw);
  };

  shaynVideoStream?.getTracks().forEach((track) => track.stop());
  shaynVideoStream = canvas.captureStream(24);
  video.srcObject = shaynVideoStream;
  video.style.display = 'block';
  video.playsInline = true;
  video.muted = true;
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


async function startLiveKitVideoConversation() {
  const module = await voiceAgentReady;
  if (!module?.voiceAgent) throw new Error('موتور تماس زنده آماده نیست.');
  voiceAgent = module.voiceAgent;
  voiceAgent.configure({
    agentName: localStorage.getItem('shayn.livekit_agent_name') || 'ShaynVoiceAgent',
    onStatus: (status) => {
      if (status === 'active') notify('تماس تصویری شاین از طریق LiveKit فعال شد.');
    }
  });
  const session = await voiceAgent.start({ roomName: 'shayn-personal', participantName: 'shayn-user', publishMicrophone: true, publishCamera: true });
  liveKitSession = session;
  const { room, livekit } = session;
  room.on(livekit.RoomEvent.TrackSubscribed, (track, publication, participant) => {
    const element = track.attach();
    element.autoplay = true;
    element.setAttribute('playsinline', '');
    element.setAttribute('aria-label', track.kind === livekit.Track.Kind.Video ? 'تصویر پاسخ شاین' : 'صدای پاسخ شاین');
    if (track.kind === livekit.Track.Kind.Video) {
      const shaynVideo = $('#shaynVideo');
      if (shaynVideo) {
        stopShaynVideo();
        shaynVideo.srcObject = element.srcObject || null;
        shaynVideo.play?.().catch(() => {});
        element.style.display = 'none';
      } else {
        document.body.appendChild(element);
      }
    } else {
      document.body.appendChild(element);
      liveKitAudioElements.push(element);
    }
  });
  const localVideo = $('#visionVideo');
  if (localVideo) {
    localVideo.srcObject = room.localParticipant.videoTrackPublications?.values?.().next?.().value?.track?.mediaStreamTrack
      ? new MediaStream([room.localParticipant.videoTrackPublications.values().next().value.track.mediaStreamTrack])
      : null;
    localVideo.muted = true;
    localVideo.play?.().catch(() => {});
  }
  visionActive = true;
  visionMicActive = true;
  $('#visionDrawer')?.classList.add('open');
  $('#visionDrawer')?.removeAttribute('hidden');
  $('#visionAskBtn')?.setAttribute('disabled', '');
  $('#visionStatus') && ($('#visionStatus').textContent = 'تماس تصویری زنده برقرار است.');
  $('#visionMicStatus') && ($('#visionMicStatus').textContent = 'میکروفون فعال است');
  const mic = $('#visionMicBtn');
  if (mic) {
    mic.dataset.active = '1';
    mic.textContent = '🎙️ میکروفون روشن';
  }
  notify('تماس تصویری زنده برقرار شد.');
  return true;
}

async function stopLiveKitVideoConversation() {
  if (!liveKitSession) return;
  try {
    await voiceAgent?.stop?.();
  } catch (_) {}
  liveKitSession = null;
  visionActive = false;
  visionMicActive = false;
  const localVideo = $('#visionVideo');
  if (localVideo) localVideo.srcObject = null;
  stopShaynVideo();
  $('#visionStatus') && ($('#visionStatus').textContent = 'تماس تصویری قطع شد.');
  $('#visionMicStatus') && ($('#visionMicStatus').textContent = 'میکروفون خاموش است');
  $('#visionDrawer')?.classList.remove('open');
  window.setTimeout(() => {
    const drawer = $('#visionDrawer');
    if (drawer && !drawer.classList.contains('open')) drawer.hidden = true;
  }, 250);
}

async function startVisionConversation() {
  if (!navigator.mediaDevices?.getUserMedia) {
    notify('مرورگر این دستگاه از دوربین و میکروفون پشتیبانی نمی‌کند.', true);
    return;
  }
  if (visionActive) return;
  try {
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
    visionTimer = window.setInterval(captureVisionFrame, 7000);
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
      if (voiceActive && !liveKitSession) speakShayn(reply);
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
    composerNote.textContent = 'چت عادی با هسته عصبی محلی شاین انجام می‌شود؛ موتورهای ابری برای این مسیر استفاده نمی‌شوند.';
    delete composerNote.dataset.state;
  }, 4010);
}

const SELF_MOD_CHAT_KEY = 'shayn.self_modify_chat.v1';
function readSelfModChat(){try{const v=JSON.parse(localStorage.getItem(SELF_MOD_CHAT_KEY)||'[]');return Array.isArray(v)?v:[];}catch(_){return[];}}
function writeSelfModChat(items){try{localStorage.setItem(SELF_MOD_CHAT_KEY,JSON.stringify(items.slice(-30)));}catch(_){} }
function renderSelfModChat(){const box=$('#selfModChatLog');if(!box)return;const items=readSelfModChat();if(!items.length){box.innerHTML='<div class="self-mod-chat__empty">مثلاً: «برای خودت یک کلید روشن/خاموش اضافه کن»</div>';return;}box.innerHTML=items.map(x=>'<div class="self-mod-chat__msg self-mod-chat__msg--'+(x.role==='user'?'user':'shayn')+'"><strong>'+(x.role==='user'?'تو':'شاین')+'</strong><div>'+escapeOperationText(x.text).replace(/\n/g,'<br>')+'</div></div>').join('');}
async function planSelfModification(instruction){const repo=window.ShaynCodeRepository;if(!repo?.list)throw new Error('مخزن کد شاین آماده نیست.');if(!llmRouter)await llmRouterReady;if(!llmRouter)throw new Error('موتور پیشنهاد اصلاح آماده نیست.');const files=(await repo.list()).filter(f=>f?.path&&typeof f.content==='string');const relevant=files.filter(f=>/(index\.html|styles\.css|js\/app\.js|js\/selfModifier\.js)/.test(f.path)).map(f=>({path:f.path,content:f.content.slice(0,24010)}));const system='تو برنامه‌ریز اصلاح کد شاین هستی. فقط پیشنهاد بده و هرگز تغییر را اجرا نکن. دستور کاربر را دقیقاً به یک تغییر محدود کن. خروجی فقط JSON معتبر با شکل {"summary":"...","reason":"...","path":"...","content":"...","tests":["..."]}. path باید یکی از فایل‌های داده‌شده باشد. content باید محتوای کامل فایل جدید باشد. اگر درخواست نیازمند چند فایل است، فقط مهم‌ترین فایل را پیشنهاد بده و محدودیت را واضح بگو. هیچ کد مخربی، حذف داده کاربر، استخراج رمز/کلید، یا دور زدن تأیید مالک پیشنهاد نکن. هدف فقط اصلاح همان چیزی است که کاربر خواسته است.\n\nفایل‌های مرتبط:\n'+JSON.stringify(relevant);const result=await llmRouter.generate([{role:'system',content:system},{role:'user',content:instruction}],{});let raw=String(result?.text||'').trim().replace(/^```json\s*/,'').replace(/```$/,'').trim();let proposal;try{proposal=JSON.parse(raw);}catch(_){throw new Error('موتور پیشنهاد، JSON معتبر برنگرداند.');}if(!proposal.path||typeof proposal.content!=='string')throw new Error('پیشنهاد اصلاح ناقص است.');const saved=await window.ShaynSelfModifier.requestChange({path:proposal.path,content:proposal.content,reason:proposal.summary||instruction});return {...proposal,id:saved.id};}
async function submitSelfModChat(){const input=$('#selfModChatInput'),status=$('#selfModChatStatus'),text=String(input?.value||'').trim();if(!text)return;const history=readSelfModChat();history.push({role:'user',text,time:Date.now()});writeSelfModChat(history);renderSelfModChat();if(status)status.textContent='در حال ساخت پیشنهاد… هیچ تغییری هنوز انجام نشده است.';try{const proposal=await planSelfModification(text);const updated=readSelfModChat();updated.push({role:'shayn',text:'پیشنهاد: '+(proposal.summary||'اصلاح آماده است.')+'\nفایل: '+proposal.path+'\nدلیل: '+(proposal.reason||'')+'\nآزمایش‌ها: '+((proposal.tests||[]).join(' | ')||'آزمایش مشخص نشده')+'\nبرای اجرا باید دکمه «تأیید و فعال‌سازی» را بزنی.',time:Date.now()});writeSelfModChat(updated);renderSelfModChat();const path=$('#selfModifyPath'),content=$('#selfModifyContent');if(path)path.value=proposal.path;if(content){content.value='درخواست پیشنهادی شاین:\n'+(proposal.summary||text)+'\n\nدلیل:\n'+(proposal.reason||'')+'\n\nآزمایش‌ها:\n'+((proposal.tests||[]).join(' | ')||'آزمایش مشخص نشده');content.readOnly=true;content.setAttribute('aria-label','درخواست پیشنهادی شاین');}const box=$('#selfModifyProposal');if(box)box.textContent='پیشنهاد آماده است؛ متن بالا فقط درخواست و توضیح پیشنهادی شاین است. کد واقعی تا زمان تأیید مالک به کاربر نمایش داده نمی‌شود.';const approve=$('#selfModifyApproveBtn');if(approve){approve.disabled=false;approve.dataset.proposalId=proposal.id;}if(status)status.textContent='پیشنهاد آماده است؛ تا تأیید تو هیچ تغییری فعال نمی‌شود.';input.value='';}catch(e){if(status)status.textContent='پیشنهاد ساخته نشد: '+(e?.message||e);}}
const DIAGNOSTIC_REPORTS_KEY = 'shayn.diagnostic_reports.v1';
function getDiagnosticReports() { try { const v=JSON.parse(localStorage.getItem(DIAGNOSTIC_REPORTS_KEY)||'[]'); return Array.isArray(v)?v:[]; } catch (_) { return []; } }
function saveDiagnosticReport(report={}) {
  const message=String(report.message||'');
  const rawDetails=Array.isArray(report.details)?report.details.map(String):[];
  const diagnosticLines=message.split(/\\n+/).map(x=>x.trim()).filter(Boolean);
  const item={
    id:'diag_'+Date.now()+'_'+Math.random().toString(36).slice(2,8),
    time:new Date().toISOString(),
    level:report.level||'error',
    title:String(report.title||'خطای شاین'),
    message,
    request:String(report.request||''),
    section:String(report.section||''),
    path:String(report.path||''),
    provider:String(report.provider||''),
    status:report.status??null,
    endpoint:String(report.endpoint||''),
    method:String(report.method||''),
    functionName:String(report.functionName||''),
    file:String(report.file||''),
    cause:String(report.cause||''),
    rawResponse:String(report.rawResponse||''),
    stack:String(report.stack||''),
    attempts:Number(report.attempts||0),
    details:[...rawDetails,...diagnosticLines].filter((x,i,a)=>a.indexOf(x)===i).slice(0,200),
    context:report.context&&typeof report.context==='object'?report.context:{}
  };
  try { localStorage.setItem(DIAGNOSTIC_REPORTS_KEY,JSON.stringify([item,...getDiagnosticReports()].slice(0,100))); } catch (_) {}
  window.dispatchEvent(new CustomEvent('shayn:diagnostic-added',{detail:item})); return item;
}
window.saveDiagnosticReport=saveDiagnosticReport;
function clearDiagnosticReports(){try{localStorage.removeItem(DIAGNOSTIC_REPORTS_KEY);}catch(_){} renderDiagnosticReports();}
function renderDiagnosticReports(){
  const body=$('#diagnosticModalBody'), count=$('#diagnosticCount'); if(!body)return;
  const reports=getDiagnosticReports();
  const voice=window.ShaynVoiceDiagnostic;
  if(count)count.textContent=reports.length+' گزارش';
  const liveVoice=voice?'<section class="diagnostic-code-fault" style="margin-bottom:12px;padding:12px;border:1px solid rgba(255,80,80,.35);border-radius:12px;"><strong>🧩 کد معیوب صوت</strong><div style="margin-top:7px;">فایل: <code>'+escapeOperationText(voice.file)+'</code></div><div>تابع/نماد: <code>'+escapeOperationText(voice.symbol)+'</code></div><div>مرحله: '+escapeOperationText(voice.stage)+'</div><div>خطا: '+escapeOperationText(voice.error)+'</div>'+(voice.details&&Object.keys(voice.details).length?'<details style="margin-top:7px;"><summary>جزئیات فنی</summary><pre style="white-space:pre-wrap">'+escapeOperationText(JSON.stringify(voice.details,null,2))+'</pre></details>':'')+'</section>':'';
  if(!reports.length){body.innerHTML=liveVoice+'<div class="diagnostic-empty">هنوز گزارش عیب‌یابی ثبت نشده است.</div>';return;}
  body.innerHTML=liveVoice+reports.map(r=>{
    const meta=[];
    if(r.provider)meta.push('سرویس: '+r.provider);
    if(r.status)meta.push('کد HTTP: '+r.status);
    if(r.method)meta.push('روش: '+r.method);
    if(r.endpoint)meta.push('مسیر سرویس: '+r.endpoint);
    if(r.file)meta.push('فایل: '+r.file);
    if(r.functionName)meta.push('تابع: '+r.functionName);
    if(r.attempts)meta.push('تعداد تلاش‌ها: '+r.attempts);
    if(r.cause)meta.push('علت داخلی: '+r.cause);
    const raw=r.rawResponse?'<div class="diagnostic-report__row"><b>پاسخ خام سرویس:</b> '+escapeOperationText(r.rawResponse).replace(/\\n/g,'<br>')+'</div>':'';
    const stack=r.stack?'<details class="diagnostic-report__row"><summary>ردیابی فنی</summary><pre style="white-space:pre-wrap">'+escapeOperationText(r.stack)+'</pre></details>':'';
    const context=r.context&&Object.keys(r.context).length?'<details class="diagnostic-report__row"><summary>زمینه فنی</summary><pre style="white-space:pre-wrap">'+escapeOperationText(JSON.stringify(r.context,null,2))+'</pre></details>':'';
    return '<article class="diagnostic-report diagnostic-report--'+escapeOperationText(r.level)+'"><div class="diagnostic-report__head"><strong>'+escapeOperationText(r.title)+'</strong><time>'+escapeOperationText(formatOperationTime(r.time))+'</time></div>'
      +(r.request?'<div class="diagnostic-report__row"><b>درخواست:</b> '+escapeOperationText(r.request)+'</div>':'')
      +(r.section?'<div class="diagnostic-report__row"><b>بخش مشکل‌دار:</b> '+escapeOperationText(r.section)+'</div>':'')
      +(meta.length?'<div class="diagnostic-report__details">'+meta.map(x=>'<div>• '+escapeOperationText(x)+'</div>').join('')+'</div>':'')
      +'<div class="diagnostic-report__message">'+escapeOperationText(r.message).replace(/\\n/g,'<br>')+'</div>'
      +raw+context+stack
      +(r.details.length?'<div class="diagnostic-report__details">'+r.details.map(d=>'<div>• '+escapeOperationText(d)+'</div>').join('')+'</div>':'')
      +'</article>';
  }).join('');
}
function openDiagnosticWindow(){const modal=$('#diagnosticModal');if(!modal)return;closeSettings();renderDiagnosticReports();modal.removeAttribute('hidden');requestAnimationFrame(()=>modal.classList.add('open'));}
function closeDiagnosticWindow(){const modal=$('#diagnosticModal');if(!modal)return;modal.classList.remove('open');setTimeout(()=>modal.setAttribute('hidden',''),180);}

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
    .replace(/\\\\n/g, '\n')
    .replace(/\\\\r/g, '')
    .replace(/\uFFFD/g, '')
    .replace(/[□■◆◇★☆▪▫◼◻◾]/g, '');
  text = text
    .replace(/(?:آواتار\s+شاین|تنها\s+درگاه\s+کاربر|هسته\s+شماره\s+یک|مرکز\s+تصمیم\s+و\s+هماهنگی|هسته\s+مترجم\s*←\s*هسته\s+شماره\s+یک|کاربرهسته\s+مترجم)[\s\S]*$/i, '')
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/^[ \t]*(?:منبع(?: داده)?|source|sources?|url)\s*[:：].*$/gim, '')
    .replace(/(?:^|\n)[ \t]*#{7,}\s*/g, '\n')
    .replace(/\bآواتار\s+شاین\b/gi, '')
    .replace(/\b(?:فارسی|English|Türkçe)\b\s*/gi, '')
    .replace(/\b(?:استاندارد|بزرگ|کوچک)\b\s*/gi, '')
    .replace(/^\s*(?:فارسیEnglishTürkçe|استانداردبزرگکوچک)\s*$/gim, '')
    .replace(/\n[ \t]*\n[ \t]*(?:منبع(?: داده)?|source|sources?|url)\s*[:：].*$/gim, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text;
}

function escapeAssistantHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatAssistantText(message) {
  let text = normalizeAssistantText(message);
  // Protect TeX expressions from Markdown emphasis substitutions.
  const mathParts = [];
  text = text.replace(/\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|\$(?!\s)[^$\n]+?\$/g, match => {
    const token = 'SHAYN_MATH_TOKEN_' + mathParts.length + '_END';
    mathParts.push(match);
    return token;
  });
  const lines = text.split('\n');
  const out = [];
  let list = false, orderedList = false, table = false, code = false;
  const closeList=()=>{if(list){out.push(orderedList?'</ol>':'</ul>');list=false;orderedList=false;}};
  const closeTable=()=>{if(table){out.push('</tbody></table>');table=false;}};
  const closeCode=()=>{if(code){out.push('</code></pre>');code=false;}};
  for (const raw of lines) {
    const line=raw.trim();
    if(/^\x60\x60\x60/.test(line)){closeList();closeTable();if(code)closeCode();else{code=true;out.push('<pre class="msg__code"><code>');}continue;}
    if(code){out.push(escapeAssistantHtml(raw)+'\n');continue;}
    if(!line){closeList();closeTable();out.push('<div class="msg__spacer"></div>');continue;}
    if(/^\|.*\|$/.test(line)){
      closeList();
      const cells=line.slice(1,-1).split('|').map(x=>x.trim());
      if(cells.every(x=>/^:?-{3,}:?$/.test(x))) continue;
      if(!table){table=true;out.push('<table class="msg__table"><tbody>');}
      out.push('<tr>'+cells.map(c=>'<td>'+escapeAssistantHtml(c)+'</td>').join('')+'</tr>');
      continue;
    }
    closeTable();
    const ordered=line.match(/^\d+[.)]\s+(.*)$/), bullet=line.match(/^[-*•]\s+(.*)$/);
    if(ordered){if(!list||!orderedList){closeList();list=true;orderedList=true;out.push('<ol>');}out.push('<li>'+escapeAssistantHtml(ordered[1])+'</li>');continue;}
    if(bullet){if(!list||orderedList){closeList();list=true;orderedList=false;out.push('<ul>');}out.push('<li>'+escapeAssistantHtml(bullet[1])+'</li>');continue;}
    closeList();
    const heading=line.match(/^#{1,6}\s+(.*)$/), quote=line.match(/^>\s?(.*)$/);
    const safe=escapeAssistantHtml(heading?heading[1]:quote?quote[1]:line);
    if(heading) out.push('<h4>'+safe+'</h4>');
    else if(quote) out.push('<blockquote class="msg__quote">'+safe+'</blockquote>');
    else out.push('<div>'+safe+'</div>');
  }
  closeList();closeTable();closeCode();
  let rendered=out.join('')
    .replace(/\*\*(.+?)\*\*/gs,'<strong>$1</strong>')
    .replace(/__(.+?)__/gs,'<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g,'<em>$1</em>')
    .replace(/_([^_\n]+)_/g,'<em>$1</em>')
    .replace(/\x60([^\x60\n]+)\x60/g,'<code>$1</code>');
  mathParts.forEach((part,index)=>{rendered=rendered.replace('SHAYN_MATH_TOKEN_'+index+'_END','<span class="msg__math">'+escapeAssistantHtml(part)+'</span>');});
  return rendered;
}
function localSearchTranslationFallback(input) {
  let text = String(input ?? '');
  const replacements = [
    [/Bybit targets September 2027 for security upgrade against future quantum attacks/gi, 'بای‌بیت سپتامبر ۲۰۲۷ را برای ارتقای امنیت در برابر حملات کوانتومی آینده هدف‌گذاری کرده است'],
    [/Here’s what happened in crypto today/gi, 'این‌ها مهم‌ترین اتفاقات امروز بازار رمزارز هستند'],
    [/Need to know what happened in crypto today\?/gi, 'اگر می‌خواهید بدانید امروز در بازار رمزارز چه اتفاقی افتاده است'],
    [/Bitcoin traders still have their seat belts on/gi, 'معامله‌گران بیت‌کوین همچنان کمربند ایمنی خود را بسته‌اند'],
    [/Your day-ahead look for Dec\. 10, 2026/gi, 'نگاهی به وضعیت بازار برای ۱۰ دسامبر ۲۰۲۶'],
    [/Nasdaq's tokenized stock market gets 2027 launch target with BNY, Kraken parent on board/gi, 'بازار سهام توکنیزه نزدک هدف راه‌اندازی در سال ۲۰۲۷ را تعیین کرد و شرکت مادر کراکن و BNY در کنار آن هستند'],
    [/The exchange said it plans to launch its trading venue Latitude ATS next year, aiming to bring issuer-backed shares onto blockchain rails with faster settlement\./gi, 'این صرافی اعلام کرده است که قصد دارد سال آینده بازار معاملاتی Latitude ATS را راه‌اندازی کند تا سهام دارای پشتوانه ناشر را با تسویه سریع‌تر وارد زیرساخت بلاک‌چین کند.'],
    [/Bybit, a cryptocurrency exchange that lost about \$1\.5 billion in a February 2025 hack, will prioritize reviewing its offline wallets and plans to introduce quantum-resistant protections\./gi, 'بای‌بیت، یک صرافی رمزارزی که در هک فوریه ۲۰۲۵ حدود ۱٫۵ میلیارد دلار زیان دید، بررسی کیف‌پول‌های آفلاین خود را در اولویت قرار می‌دهد و قصد دارد حفاظت‌های مقاوم در برابر حملات کوانتومی را اضافه کند.'],
    [/cryptocurrency exchange/gi, 'صرافی رمزارزی'],
    [/crypto market/gi, 'بازار رمزارز'],
    [/crypto regulation/gi, 'مقررات رمزارز'],
    [/blockchain/gi, 'بلاک‌چین'],
    [/tokenized stock market/gi, 'بازار سهام توکنیزه'],
    [/trading venue/gi, 'بازار معاملاتی'],
    [/faster settlement/gi, 'تسویه سریع‌تر'],
    [/security upgrade/gi, 'ارتقای امنیت'],
    [/future quantum attacks/gi, 'حملات کوانتومی آینده'],
    [/Here is the latest news on daily trends and events impacting Bitcoin price,/gi, 'این‌ها آخرین خبرها و روندهای روزانه اثرگذار بر قیمت بیت‌کوین هستند،'],
    [/DeFi/gi, 'دیفای'],
    [/Web3/gi, 'وب۳'],
    [/The Verge's 2026 holiday gift guide for travelers/gi, 'راهنمای هدیه تعطیلات ۲۰۲۶ ورج برای مسافران'],
    [/Sunflower.?s AI email app is designed to make your inbox a calmer place/gi, 'اپلیکیشن ایمیل هوش مصنوعی سان‌فلاور برای آرام‌تر کردن صندوق ورودی طراحی شده است'],
    [/With \$4\.2 million in seed funding, Sunflower uses AI to personalize your inbox, reduce clutter, and help you respond to emails in your own voice/gi, 'سان‌فلاور با سرمایه اولیه ۴٫۲ میلیون دلاری از هوش مصنوعی برای شخصی‌سازی صندوق ورودی، کاهش شلوغی و کمک به پاسخ‌گویی با لحن خودتان استفاده می‌کند'],
    [/Alta says it.?s ready to scale up e-waste process for rare earths used in magnets for consumer gadgets, weapons/gi, 'آلتا می‌گوید آماده است فرایند بازیافت زباله‌های الکترونیکی برای استخراج عناصر کمیاب مورد استفاده در آهن‌رباهای وسایل مصرفی و تجهیزات نظامی را توسعه دهد'],
    [/Verge.?s 2026 holiday gift guide for travelers/gi, 'راهنمای هدیه تعطیلات ۲۰۲۶ ورج برای مسافران'],
    [/have a gut like a goat/gi, 'معده‌ای مقاوم دارند'],
    [/whether they.?re your kindred spirit/gi, 'چه هم‌روح شما باشند'],
    [/or person you live vicariously thro(?:ugh)?/gi, 'یا کسی که ماجراجویی‌هایش را از دور دنبال می‌کنید'],
    [/Eric Schmidt bought a nearly bankrupt rocket company.?now it has a \$7 billion backlog/gi, 'اریک اشمیت یک شرکت موشکی نزدیک به ورشکستگی را خرید؛ این شرکت اکنون سفارش‌های معوقی به ارزش ۷ میلیارد دلار دارد'],
    [/Launch capacity remains biggest constraint to unlocking global space economy/gi, 'ظرفیت پرتاب همچنان بزرگ‌ترین محدودیت برای شکوفایی اقتصاد فضایی جهان است'],
    [/\bSunflower.?s\b/gi, 'سان‌فلاور'],
    [/\bAlta\b/gi, 'آلتا'],
    [/\bEric Schmidt\b/gi, 'اریک اشمیت'],
    [/\bdesigned\b/gi, 'طراحی‌شده'],
    [/\bto make\b/gi, 'برای تبدیل کردن'],
    [/\bto scale up\b/gi, 'برای توسعه'],
    [/\bused in\b/gi, 'مورد استفاده در'],
    [/\bconsumer gadgets\b/gi, 'وسایل مصرفی'],
    [/\bweapons\b/gi, 'تجهیزات نظامی'],
    [/\bbacklog\b/gi, 'سفارش‌های معوق'],

    [/Sunflower's AI email app is designed to make your inbox a calmer place/gi, 'اپلیکیشن ایمیل هوش مصنوعی سان‌فلاور برای تبدیل صندوق ورودی به محیطی آرام‌تر طراحی شده است'],
    [/The US needs rare earth minerals\. This startup has a cleaner way to get them/gi, 'آمریکا به مواد معدنی کمیاب خاکی نیاز دارد؛ این استارتاپ راه پاک‌تری برای استخراج آن‌ها ارائه می‌کند'],
    [/Eric Schmidt buys near-bankrupt rocket company/gi, 'اریک اشمیت یک شرکت موشکی نزدیک به ورشکستگی را خرید'],
    [/now is \$1 billion 7 behind/gi, 'اکنون حدود ۱ میلیارد دلار سرمایه‌گذاری عقب‌افتاده دارد'],
    [/Everyone has that traveler in their life\./gi, 'همه در زندگی خود یک مسافر این‌چنینی دارند.'],
    [/That person who feels more at home on a 14-hour train ride than a quiet Sunday on the couch\./gi, 'کسی که در سفر ۱۴ ساعته با قطار احساس راحتی بیشتری دارد تا یک یکشنبه آرام روی مبل.'],
    [/They speak multiple languages,/gi, 'آن‌ها به چند زبان صحبت می‌کنند،'],
    [/and make friends wherever they go\./gi, 'و هر جا بروند دوست پیدا می‌کنند.'],
    [/whether they're your kindred spirit/gi, 'چه هم‌فکر و هم‌روح شما باشند'],
    [/\s+Here is the latest news on daily trends and events impacting Bitcoin price,\s*/gi, ' '],
    [/\s+DeFi,\s*/gi, ' دیفای، '],
    [/\s+Web3\s*/gi, ' وب۳ '],
    [/^\s*\+\s*$/gm, ''],

  ];
  for (const [pattern,value] of replacements) text = text.replace(pattern,value);
  // Final cleanup for mixed Persian/English fragments produced by automatic translation.
  const mixedCleanup = [
    [/US needs rare earth minerals\\.?/gi, 'آمریکا به مواد معدنی کمیاب خاکی نیاز دارد.'],
    [/This startup (?:has|دارد) a cleaner way to get them\\.?/gi, 'این استارتاپ راه پاک‌تری برای استخراج آن‌ها ارائه می‌کند.'],
    [/Everyone (?:has|دارد) that traveler in their life\\.?/gi, 'همه در زندگی خود یک مسافر این‌چنینی دارند.'],
    [/make friends wherever they go\\.?/gi, 'و هر جا بروند دوست پیدا می‌کنند.'],
    [/or person you live vicariously thro(?:ugh)?/gi, 'یا کسی که ماجراجویی‌هایش را از دور دنبال می‌کنید'],
    [/whether they.?re your kindred spirit/gi, 'چه هم‌روح شما باشند'],
    [/\bEveryone\b/gi, 'همه'],
    [/\b(?:has|دارد)\b(?= that traveler)/gi, 'دارند'],
  ];
  for (const [pattern,value] of mixedCleanup) text = text.replace(pattern,value);
  // Repair partially translated English fragments that can survive when translation is mixed.
  const residualMixedCleanup = [
    [/همه\\s+دارد\\s+that traveler in their life\\.?/gi, 'همه در زندگی خود یک مسافر این‌چنینی دارند.'],
    [/\\bو\\s+make friends wherever they go\\.?/gi, 'و هر جا بروند دوست پیدا می‌کنند.'],
    [/\\bیا\\s+person you live vicariously thro(?:ugh)?\\b/gi, 'یا کسی که ماجراجویی‌هایش را از دور دنبال می‌کنید'],
    [/\\bهمه\\s+دارد\\s+that traveler\\b/gi, 'همه در زندگی خود یک مسافر این‌چنینی دارند'],
  ];
  for (const [pattern,value] of residualMixedCleanup) text = text.replace(pattern,value);
  text = text
    .replace(/\bBitcoin\b/gi, 'بیت‌کوین')
    .replace(/\bEthereum\b/gi, 'اتریوم')
    .replace(/\bYahoo Finance\b/gi, 'یاهو فایننس')
    .replace(/\bDerive\b/gi, 'دِرایو')
    .replace(/\blong-toKEN\b/gi, 'لونگ‌توکن')
    .replace(/\bOG Bitcoin miner\b/gi, 'ماینر قدیمی بیت‌کوین')
    .replace(/\bBitcoin miner\b/gi, 'ماینر بیت‌کوین')
    .replace(/\bcrypto today\b/gi, 'امروز بازار رمزارز')
    .replace(/\bcrypto\b/gi, 'رمزارز')
    .replace(/\bcryptocurrency\b/gi, 'ارز دیجیتال')
    .replace(/\bmarket\b/gi, 'بازار')
    .replace(/\bprice\b/gi, 'قیمت')
    .replace(/\bminers?\b/gi, 'ماینر')
    .replace(/\bexchange\b/gi, 'صرافی')
    .replace(/\bsecurity\b/gi, 'امنیت')
    .replace(/\bupgrade\b/gi, 'ارتقا')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return text;
}

// Translate ordinary foreign-language text in search replies to the UI-selected language.
// URLs, emails, numbers, code, tickers, acronyms and common product names remain unchanged.
async function translateSearchReply(input) {
  const source = String(input ?? '');
  const target = ['fa','en','tr'].includes(localStorage.getItem('shayn.language')) ? localStorage.getItem('shayn.language') : 'fa';
  if (!source.trim() || target === 'en' || !/[A-Za-z]{2,}/.test(source)) return source;

  async function translateSegment(segment) {
    if (!/[A-Za-z]{2,}/.test(segment)) return segment;
    const protectedItems = [];
    const protect = (value) => {
      const token = 'SHAYNKEEP' + String(protectedItems.length).padStart(4, '0') + 'TOKEN';
      protectedItems.push([token, value]);
      return token;
    };
    const protectedText = segment
      .replace(/https?:\/\/[^\s<>]+/gi, protect)
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, protect)
      .replace(/\x60[^\x60\n]+\x60/g, protect)
      .replace(/\b(?:BTC|ETH|USDT|USDC|API|RCS|HTTP|HTTPS|URL|JSON|HTML|CSS|JS|SQL|USD|EUR|GBP|CPU|GPU|RAM|Wi-Fi|OpenAI|ChatGPT|GitHub|Google|Gemini|Groq|Claude|DeepSeek|Mistral|Shayn)\b/gi, protect);

    const restore = (value) => {
      let result = value;
      for (const [token, original] of protectedItems) result = result.split(token).join(original);
      return result;
    };
    const englishRatio = (value) => {
      const unprotected = String(value || '').replace(/SHAYNKEEP\d{4}TOKEN/g, ' ');
      const latin = (unprotected.match(/\b[A-Za-z]{3,}\b/g) || []).length;
      const words = (unprotected.match(/\b[\p{L}]{2,}\b/gu) || []).length;
      return words ? latin / words : 0;
    };
    const requestTranslation = async (sourceLanguage) => {
      const endpoint = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sourceLanguage + '&tl=' + encodeURIComponent(target) + '&dt=t&q=' + encodeURIComponent(protectedText);
      const response = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
      if (!response.ok) throw new Error('Translation service HTTP ' + response.status);
      const payload = await response.json();
      const translated = Array.isArray(payload?.[0]) ? payload[0].map(part => part?.[0] || '').join('') : '';
      if (!translated) throw new Error('Empty translation response');
      return translated;
    };

    try {
      let best = await requestTranslation('auto');
      if (englishRatio(best) > 0.24 && (best.match(/\b[A-Za-z]{3,}\b/g) || []).length >= 3) {
        try {
          const retry = await requestTranslation('en');
          if (englishRatio(retry) < englishRatio(best)) best = retry;
        } catch (_) {}
      }
      return restore(best);
    } catch (error) {
      console.warn('Shayn translation failed for one segment; preserving that segment.', error);
      return segment;
    }
  }

  const parts = source.split(/(\n+)/);
  const translated = [];
  for (const part of parts) translated.push(/^\n+$/.test(part) ? part : await translateSegment(part));
  return translated.join('');
}
function cleanNewsDigestText(value,maxLength=420){let s=String(value||'').replace(/https?:\/\/\S+/gi,'').replace(/\[[^\]]*\]\([^)]*\)/g,'').replace(/(?:read more|continue reading|subscribe now|sign up now|full story|read the full story|داستان کامل.*?(?:بخوانید|بخوان|ببینید)|مشاهده.*?منبع).*$/i,'');s=s.replace(/^\s*[#>*-]+\s*/gm,'').replace(/[\\*_`]+/g,'').replace(/\s+/g,' ').trim();if(s.length>maxLength){const cut=s.slice(0,maxLength);const end=Math.max(cut.lastIndexOf('،'),cut.lastIndexOf('.'),cut.lastIndexOf('؟'),cut.lastIndexOf('!'),cut.lastIndexOf('؛'));s=(end>180?cut.slice(0,end+1):cut).trim()+'…';}return s;}
async function resolveNewsImage(item){
  const direct=String(item?.imageUrl||'').trim();
  if(/^https?:\/\//i.test(direct)) return direct;
  try{
    const q=encodeURIComponent(String(item?.title||'').replace(/\s+/g,' ').slice(0,180));
    const res=await fetch('https://api.openverse.org/v1/images/?q='+q+'&page_size=8',{cache:'no-store'});
    if(!res.ok) return '';
    const data=await res.json();
    const hit=(data.results||[]).find(x=>/^https?:\/\//i.test(String(x.thumbnail||x.url||'')));
    return hit?.thumbnail||hit?.url||'';
  }catch(_){return '';}
}
function renderNewsDigest(bubble,digest){
  bubble.classList.add('shayn-news-digest'); bubble.dir='rtl';
  const heading=document.createElement('h3'); heading.className='shayn-news-digest__heading'; heading.textContent=digest.heading||'آخرین اخبار تکنولوژی'; bubble.appendChild(heading);
  const date=document.createElement('div'); date.className='shayn-news-digest__date'; date.textContent=cleanNewsDigestText(digest.date||'',80); bubble.appendChild(date);
  const list=document.createElement('div'); list.className='shayn-news-digest__list';
  (digest.items||[]).slice(0,5).forEach((item,i)=>{
    const card=document.createElement('article'); card.className='shayn-news-digest__item';
    if(item.imageUrl&&/^https?:\/\//i.test(item.imageUrl)){const image=document.createElement('img');image.className='shayn-news-digest__image';image.src=item.imageUrl;image.alt=item.title||'تصویر خبر';image.loading='lazy';image.referrerPolicy='no-referrer';image.addEventListener('error',async()=>{if(image.dataset.fallback==='1'){image.remove();return;}image.dataset.fallback='1';const fallback=await resolveNewsImage({...item,imageUrl:''});if(fallback&&fallback!==image.src){image.src=fallback;}else image.remove();},{once:true});card.appendChild(image);}
    const content=document.createElement('div'); content.className='shayn-news-digest__content';
    const title=document.createElement('h4'); title.textContent=(i+1)+'. '+cleanNewsDigestText(item.title||'خبر بدون عنوان',180); content.appendChild(title);
    const summary=document.createElement('p'); summary.textContent=cleanNewsDigestText(item.summary||'',420); content.appendChild(summary);
    const meta=document.createElement('div'); meta.className='shayn-news-digest__meta';
    const source=document.createElement('span'); source.textContent=cleanNewsDigestText(item.source||'منبع خبری',80); meta.appendChild(source);
    if(item.publishedAt){const published=document.createElement('span');const t=Date.parse(item.publishedAt);published.textContent=Number.isFinite(t)?new Date(t).toLocaleDateString('fa-IR'):String(item.publishedAt);meta.appendChild(published);}
    if(item.url&&/^https?:\/\//i.test(item.url)){const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='منبع';meta.appendChild(link);}
    content.appendChild(meta);card.appendChild(content);list.appendChild(card);
  });
  bubble.appendChild(list);
  if(digest.summary){const box=document.createElement('section');box.className='shayn-news-digest__summary';const title=document.createElement('h4');title.textContent='جمع‌بندی';const body=document.createElement('p');body.textContent=cleanNewsDigestText(digest.summary,600);box.append(title,body);bubble.appendChild(box);}
  if(digest.note){const note=document.createElement('p');note.className='shayn-news-digest__note';note.textContent=cleanNewsDigestText(digest.note,260);bubble.appendChild(note);}
}
function renderImageGallery(bubble, gallery) {
  bubble.classList.add('shayn-image-gallery');
  bubble.dir = 'rtl';
  const heading = document.createElement('h3');
  heading.textContent = gallery.heading || 'تصاویر پیدا‌شده';
  bubble.appendChild(heading);
  const grid = document.createElement('div');
  grid.className = 'shayn-image-gallery__grid';
  (gallery.items || []).slice(0, 8).forEach(item => {
    if (!/^https?:\/\//i.test(String(item?.src || ''))) return;
    const card = document.createElement('a');
    card.className = 'shayn-image-gallery__item';
    card.href = item.url || item.src;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    const image = document.createElement('img');
    image.src = item.src;
    image.alt = item.title || 'تصویر';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => card.remove(), { once: true });
    card.appendChild(image);
    grid.appendChild(card);
  });
  bubble.appendChild(grid);
}
function renderMessages(message, type = 'assistant') {
  if (!messagesEl || message === null || message === undefined || message === '') return;
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg ' + (type === 'user' ? 'msg--user' : 'msg--assistant');
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  bubble.dir = 'auto';
  bubble.style.fontSize = getFontSize();

  if (typeof message === 'object' && message.display === true && message.type === 'news_digest' && type !== 'user') { renderNewsDigest(bubble,message); row.appendChild(bubble); messagesEl.appendChild(row); messagesEl.scrollTop=messagesEl.scrollHeight; return; }
  if (typeof message === 'object' && message.display === true && message.type === 'image_gallery' && type !== 'user') { renderImageGallery(bubble,message); row.appendChild(bubble); messagesEl.appendChild(row); messagesEl.scrollTop=messagesEl.scrollHeight; return; }
  const isSpecialAsset = typeof message === 'object' && message.display === true && ['image','video','audio','file','chart'].includes(message.type);
  if (isSpecialAsset && type !== 'user') {
    if (message.type === 'image') {
      const image=document.createElement('img'); image.className='shayn-generated-image'; image.alt='تصویر تولیدشده توسط شاین'; image.src=message.src; bubble.appendChild(image);
    } else if (message.type === 'video') {
      const video=document.createElement('video'); video.className='shayn-generated-video'; video.controls=true; video.playsInline=true; video.src=message.urls?.[0] || message.src || ''; bubble.appendChild(video);
    } else if (message.type === 'audio') {
      const audio=document.createElement('audio'); audio.className='shayn-generated-audio'; audio.controls=true; audio.preload='metadata'; audio.src=message.src; bubble.appendChild(audio);
    } else if (message.type === 'file') {
      const link=document.createElement('a'); link.className='shayn-generated-file'; link.textContent='📎 '+(message.name||'فایل شاین'); link.target='_blank'; link.download=message.name||'shayn-output'; link.href=message.source || (message.blob ? URL.createObjectURL(message.blob) : '#'); bubble.appendChild(link);
    } else if (message.type === 'chart') {
      const chart=document.createElement('div'); chart.className='shayn-generated-chart'; chart.textContent='نمودار آماده است'; bubble.appendChild(chart);
      try {
        const { chartType, meta, xKey, xAxisScale, series, nameKey, valueKey, data } = message;
        if (window.ShaynChartRenderer?.render) window.ShaynChartRenderer.render(chart,{chartType,meta,xKey,xAxisScale,series,nameKey,valueKey,data});
        else {
          const pre=document.createElement('pre'); pre.textContent=JSON.stringify({chartType,meta,data},null,2); chart.replaceChildren(pre);
        }
      } catch(error) {
        chart.textContent='نمودار آماده شد، اما رندر آن در رابط کاربری انجام نشد.';
        try{saveDiagnosticReport({title:'خطای نمایش نمودار',message:error?.message||String(error),section:'Chart Renderer',path:'js/app.js'});}catch(_){}
      }
    }
    row.appendChild(bubble); messagesEl.appendChild(row); messagesEl.scrollTop=messagesEl.scrollHeight; return;
  }

  const isImageAsset = typeof message === 'object' &&
    message.type === 'image' && message.display === true &&
    typeof message.src === 'string' && /^\s*(?:https?:|blob:|data:image\/)/i.test(message.src);

  if (isImageAsset && type !== 'user') {
    const image = document.createElement('img');
    image.className = 'shayn-generated-image';
    image.alt = 'تصویر تولیدشده توسط شاین';
    image.decoding = 'async';
    image.loading = 'eager';
    image.src = message.src;
    if (Number.isFinite(message.width)) image.width = message.width;
    if (Number.isFinite(message.height)) image.height = message.height;
    image.addEventListener('error', () => {
      const error = new Error('تصویر معتبر استخراج شد اما در رابط کاربری قابل نمایش نیست.');
      error.functionName = 'renderMessages:image';
      error.context = { srcKind: message.mime || 'image', provider: message.provider || '' };
      try { saveDiagnosticReport({ title: 'خطای نمایش تصویر', message: error.message, section: 'Chat Image Renderer', path: 'js/app.js', functionName: error.functionName, context: error.context }); } catch (_) {}
      bubble.textContent = 'تصویر تولید شد، اما نمایش آن در چت انجام نشد.';
    });
    bubble.appendChild(image);
  } else {
    const rawText = typeof message === 'string' ? message : JSON.stringify(message);
    if (type === 'user') bubble.textContent = String(rawText ?? ''); else bubble.innerHTML = formatAssistantText(rawText);
  }

  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  // Render TeX/LaTeX expressions after the bubble enters the DOM.
  if (window.MathJax?.typesetPromise) {
    requestAnimationFrame(() => {
      window.MathJax.typesetPromise([bubble]).catch(() => {});
    });
  }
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

  // Keep the slide-out menu above the chat/message stacking context.
  if (sidebar.parentElement !== document.body) document.body.appendChild(sidebar);
  if (scrim.parentElement !== document.body) document.body.appendChild(scrim);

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
  return String(value || '').trim().replace(/^['"`]+|['"`]+$/g, '').trim();
}
const API_KEY_INPUT_MAP = {
  geminiApiKey:'shayn.gemini_api_key', openrouterApiKey:'shayn.openrouter_api_key', cloudflareAiKey:'shayn.cloudflare_ai_api_key',
  nvidiaNimKey:'shayn.nvidia_nim_api_key', openaiApiKey:'shayn.openai_api_key', githubApiKey:'shayn.github_api_key',
  telegramApiKey:'shayn.telegram_api_key', replicateApiKey:'shayn.replicate_api_key', tavilyApiKeyPanel:'shayn.tavily_api_key',
  braveSearchApiKey:'shayn.brave_search_api_key', groqApiKeyPanel:'shayn.groq_api_key', grokApiKey:'shayn.grok_api_key',
  hiphapApiKey:'shayn.hiphap_api_key', anthropicApiKey:'shayn.anthropic_api_key', deepseekApiKey:'shayn.deepseek_api_key',
  mistralApiKey:'shayn.mistral_api_key', perplexityApiKey:'shayn.perplexity_api_key', togetherApiKey:'shayn.together_api_key',
  fireworksApiKey:'shayn.fireworks_ai_api_key', huggingfaceApiKey:'shayn.huggingface_api_key', elevenlabsApiKey:'shayn.elevenlabs_api_key',
  assemblyaiApiKey:'shayn.assemblyai_api_key', deepgramApiKey:'shayn.deepgram_api_key', googleMapsApiKey:'shayn.google_maps_api_key',
  twilioApiKey:'shayn.twilio_api_key', discordApiKey:'shayn.discord_api_key', slackApiKey:'shayn.slack_api_key',
  customApiKey:''
};
const apiKeyConnectionState = new Map();

function getApiKeyLight(inputId) {
  return document.querySelector('[data-api-key-light-for="' + inputId + '"]');
}
function setApiKeyLight(inputId, state) {
  const light = getApiKeyLight(inputId);
  if (!light) return;
  light.dataset.state = state;
  light.title = state === 'connected' ? 'کلید متصل است' : state === 'saved' ? 'کلید ذخیره شده است' : 'کلیدی ذخیره نشده است';
  light.setAttribute('aria-label', light.title);
}
const SHAYN_KEY_VAULT_DB = 'shayn-key-vault-v1';
const SHAYN_KEY_VAULT_STORE = 'keys';

function openShaynKeyVault() {
  return new Promise((resolve, reject) => {
    try {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const request = indexedDB.open(SHAYN_KEY_VAULT_DB, 1);
      request.onupgradeneeded = () => {
        try {
          const db = request.result;
          if (!db.objectStoreNames.contains(SHAYN_KEY_VAULT_STORE)) {
            db.createObjectStore(SHAYN_KEY_VAULT_STORE);
          }
        } catch (error) { reject(error); }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Key vault open failed'));
    } catch (error) { reject(error); }
  });
}
async function setPersistentApiKey(storageKey, value) {
  if (!storageKey) return;
  try {
    const db = await openShaynKeyVault();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(SHAYN_KEY_VAULT_STORE, 'readwrite');
      tx.objectStore(SHAYN_KEY_VAULT_STORE).put(String(value || ''), storageKey);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Key vault write failed'));
      tx.onabort = () => reject(tx.error || new Error('Key vault write aborted'));
    });
    db.close();
  } catch (_) {}
}
async function getPersistentApiKey(storageKey) {
  if (!storageKey) return '';
  try {
    const db = await openShaynKeyVault();
    const value = await new Promise((resolve, reject) => {
      const tx = db.transaction(SHAYN_KEY_VAULT_STORE, 'readonly');
      const request = tx.objectStore(SHAYN_KEY_VAULT_STORE).get(storageKey);
      request.onsuccess = () => resolve(request.result || '');
      request.onerror = () => reject(request.error || new Error('Key vault read failed'));
    });
    db.close();
    return String(value || '').trim();
  } catch (_) { return ''; }
}
async function deletePersistentApiKey(storageKey) {
  if (!storageKey) return;
  try {
    const db = await openShaynKeyVault();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(SHAYN_KEY_VAULT_STORE, 'readwrite');
      tx.objectStore(SHAYN_KEY_VAULT_STORE).delete(storageKey);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Key vault delete failed'));
      tx.onabort = () => reject(tx.error || new Error('Key vault delete aborted'));
    });
    db.close();
  } catch (_) {}
}
function getStoredApiKey(storageKey) {
  if (!storageKey) return '';
  try {
    const direct = localStorage.getItem(storageKey) || '';
    if (direct.trim()) return direct.trim();
    const mirror = localStorage.getItem('shayn.api_key.' + storageKey.replace(/^shayn\./, '')) || '';
    return mirror.trim();
  } catch (_) { return ''; }
}
async function hydrateApiKeyFieldsFromVault() {
  for (const [inputId, storageKey] of Object.entries(API_KEY_INPUT_MAP)) {
    if (!storageKey || inputId === 'customApiKey') continue;
    const input = $('#' + inputId);
    if (!input) continue;
    let saved = getStoredApiKey(storageKey);
    if (!saved) {
      saved = await getPersistentApiKey(storageKey);
      if (saved) {
        try {
          localStorage.setItem(storageKey, saved);
          localStorage.setItem('shayn.api_key.' + storageKey.replace(/^shayn\./, ''), saved);
        } catch (_) {}
      }
    } else {
      setPersistentApiKey(storageKey, saved);
    }
    if (saved) {
      input.value = saved;
      if (storageKey === 'shayn.groq_api_key') window.GROQ_API_KEY = saved;
      setApiKeyLight(inputId, 'saved');
    }
  }
}
function initApiKeyFields() {
  Object.entries(API_KEY_INPUT_MAP).forEach(([inputId, storageKey]) => {
    const input = $('#' + inputId);
    if (!input) return;
    let light = getApiKeyLight(inputId);
    if (!light) {
      light = document.createElement('span');
      light.className = 'api-key-light';
      light.dataset.apiKeyLightFor = inputId;
      input.insertAdjacentElement('afterend', light);
    }
    const saved = getStoredApiKey(storageKey);
    if (saved && inputId !== 'customApiKey') input.value = saved;
    setApiKeyLight(inputId, saved ? 'saved' : 'empty');
  });
}
function saveApiKey(storageKey, inputId, label) {
  const input = $('#' + inputId);
  const entered = normalizeApiKey(input?.value);
  const existing = getStoredApiKey(storageKey);

  // اگر فیلد عمداً خالی شده و «ذخیره» زده شود، کلید قبلی واقعاً حذف می‌شود.
  // هر دو محل ذخیره حذف می‌شوند تا مقدار قدیمی دوباره از mirror برنگردد.
  if (!entered) {
    if (storageKey) {
      localStorage.removeItem(storageKey);
      localStorage.removeItem('shayn.api_key.' + storageKey.replace(/^shayn\./, ''));
      deletePersistentApiKey(storageKey);
    }
    if (storageKey === 'shayn.groq_api_key') window.GROQ_API_KEY = '';
    if (input) input.value = '';
    apiKeyConnectionState.set(inputId, false);
    setApiKeyLight(inputId, 'empty');
    setApiKeyStatus(label, false, existing ? 'کلید حذف شد' : 'کلیدی ذخیره نیست');
    notify(existing ? 'کلید ' + label + ' حذف شد.' : 'کلید ' + label + ' ذخیره نیست.');
    return;
  }

  // هر کلید فقط زیر شناسه مخصوص خودش ذخیره می‌شود؛ ذخیره یک سرویس هیچ کلید سرویس دیگری را لمس نمی‌کند.
  localStorage.setItem(storageKey, entered);
  localStorage.setItem('shayn.api_key.' + storageKey.replace(/^shayn\./, ''), entered);
  setPersistentApiKey(storageKey, entered);
  if (storageKey === 'shayn.groq_api_key') window.GROQ_API_KEY = entered;
  input.value = entered;
  apiKeyConnectionState.set(inputId, false);
  setApiKeyLight(inputId, 'saved');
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
  const key = localStorage.getItem(keyMap[kind]) || '';
  if (!key) {
    const missingId = Object.keys(API_KEY_INPUT_MAP).find(id => API_KEY_INPUT_MAP[id] === keyMap[kind]);
    if (missingId) setApiKeyLight(missingId, 'empty');
    return setApiKeyStatus(label, false, 'کلید ذخیره نشده است');
  }
  const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  try {
    let url = '', init = { method: 'GET', headers };
    if (kind === 'openai') url = 'https://api.openai.com/v1/models';
    if (kind === 'grok') url = 'https://api.x.ai/v1/models';
    if (kind === 'groq') url = 'https://api.groq.com/openai/v1/models';
    if (kind === 'github') url = 'https://api.github.com/user';
    if (kind === 'telegram') { url = 'https://api.telegram.org/bot' + key + '/getMe'; init = { method:'GET' }; }
    if (kind === 'replicate') { const proxy = getProxyUrl(); url = proxy ? proxy + '/v1/replicate/account' : '/api/replicate?path=/v1/account'; }
    if (kind === 'tavily') {
      url = 'https://api.tavily.com/search';
      init = { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({api_key:key,query:'Shayn API key test',max_results:1}) };
    }
    if (kind === 'braveSearch') { url = 'https://api.search.brave.com/res/v1/web/search?q=Shayn&count=1'; init = { method:'GET', headers:{Accept:'application/json','X-Subscription-Token':key} }; }
    if (kind === 'hiphap') return setApiKeyStatus(label, true, 'ذخیره شده؛ API رسمی این سرویس در پروژه مشخص نشده است');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      init = { ...init, cache: 'no-store', credentials: 'omit', mode: 'cors', signal: controller.signal };
      const response = await fetch(url, init);
      let data = null;
      try { data = await response.json(); } catch (_) {}
      if (!response.ok) {
        const apiMessage = data?.message || data?.error?.message || data?.detail || '';
        if (response.status === 401 || response.status === 404) {
          throw new Error('کلید نامعتبر یا بدون دسترسی (HTTP ' + response.status + ')' + (apiMessage ? ' — ' + apiMessage : ''));
        }
        if (response.status === 429) throw new Error('محدودیت درخواست سرویس (HTTP 429)');
        throw new Error('پاسخ سرویس HTTP ' + response.status + (apiMessage ? ' — ' + apiMessage : ''));
      }
      const connectedId = Object.keys(API_KEY_INPUT_MAP).find(id => API_KEY_INPUT_MAP[id] === keyMap[kind]) || '';
      apiKeyConnectionState.set(connectedId, true);
      if (connectedId) setApiKeyLight(connectedId, 'connected');
      setApiKeyStatus(label, true, 'اتصال موفق');
    } catch (error) {
      const failedId = Object.keys(API_KEY_INPUT_MAP).find(id => API_KEY_INPUT_MAP[id] === keyMap[kind]);
      if (failedId) setApiKeyLight(failedId, 'saved');
      const message = error?.name === 'AbortError'
        ? 'عدم پاسخ شبکه در ۱۲ ثانیه؛ VPN/فیلترشکن یا مسیر اتصال را بررسی کن'
        : (error?.message || '');
      const networkFailure = /failed to fetch|networkerror|load failed/i.test(message);
      setApiKeyStatus(label, false, networkFailure
        ? 'اتصال شبکه/CORS برقرار نشد؛ کلید لزوماً خراب نیست'
        : 'اتصال ناموفق: ' + (message || 'خطای شبکه'));
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    const failedId = Object.keys(API_KEY_INPUT_MAP).find(id => API_KEY_INPUT_MAP[id] === keyMap[kind]);
    if (failedId) setApiKeyLight(failedId, 'saved');
    setApiKeyStatus(label, false, 'خطای داخلی تست اتصال: ' + (error?.message || 'نامشخص'));
  }
}

function openSettings(fromSidebar = true) {
  settingsOpenedFromSidebar = !!fromSidebar;
  closeSidebar();
  const drawer = $('#settingsDrawer');
  if (!drawer) return;

  // Keep the settings drawer in the top-level document stacking context.
  // This prevents chat cards/logo/other parent stacking contexts from sitting above
  // the drawer and intercepting clicks on its buttons.
  if (drawer.parentElement !== document.body) document.body.appendChild(drawer);

  drawer.hidden = false;
  drawer.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => {
    drawer.classList.add('open');
    drawer.querySelector('.settings-drawer__panel')?.setAttribute('tabindex', '-1');
  });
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
        if (options.speakReply && voiceActive) speakShayn(reply || String(locationResult.response));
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
      ].join('\n');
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

async function shaynUnifiedBrainAnswer(userText, webData){
  const core=shaynServices || await shaynCoreReady;
  let memoryContext='',shortTerm='',longTerm='',legacyMemory='';
  try{
    if(core?.getMemoryContext) memoryContext=String(await core.getMemoryContext(userText,{maxItems:18})||'');
    if(core?.getShortTermContext) shortTerm=String(await core.getShortTermContext(10)||'');
    if(core?.getLongTermContext) longTerm=String(await core.getLongTermContext(userText,12)||'');
    if(core?.getUnifiedMemoryContext) legacyMemory=String(await core.getUnifiedMemoryContext(userText,{maxItems:40})||'');
  }catch(_){}
  const results=Array.isArray(webData?.results)?webData.results.slice(0,10):[];
  const webContext=results.map((r,i)=>'['+(i+1)+'] '+String(r.title||'')+'\n'+String(r.content||r.description||'').slice(0,1800)+'\nمنبع: '+String(r.source||r.domain||'')+'\n'+String(r.url||'')).join('\n\n');
  const prompt=[
    'تو مغز اصلی شاین هستی. پاسخ نهایی را خودت بساز؛ موتور جست‌وجو فقط منبع اطلاعات اینترنتی است، نه پاسخ‌دهنده.',
    'از سه لایه استفاده کن: ۱) دانش و حافظه داخلی شاین، ۲) حافظه کوتاه‌مدت و بلندمدت مرتبط، ۳) اطلاعات تازه اینترنت.',
    'اگر اطلاعات اینترنتی با حافظه داخلی تعارض دارد، برای واقعیت‌های زمان‌دار و قابل‌تغییر اطلاعات تازه را اولویت بده و تعارض را در صورت مهم بودن روشن کن.',
    'اگر وب نتیجه‌ای ندارد، از دانش داخلی و حافظه مرتبط استفاده کن و صرفاً به‌خاطر نبود وب پاسخ را خالی نکن.',
    'اگر هیچ منبع کافی برای یک ادعای دقیق نداری، صادقانه بگو و حدس نزن.',
    'پاسخ طبیعی، دقیق، منسجم و فارسی بده. لینک خام، فهرست خام نتایج جست‌وجو و عبارت‌های فنی موتور را نمایش نده.',
    '\nحافظه مرتبط شاین:\n'+(memoryContext||'ندارد'),
    '\nحافظه کوتاه‌مدت:\n'+(shortTerm||'ندارد'),
    '\nدانش بلندمدت:\n'+(longTerm||'ندارد'),
    '\nحافظه‌های قبلی و لایه‌های متصل‌شده:\n'+(legacyMemory||'ندارد'),
    '\nاطلاعات اینترنتی تازه:\n'+(webContext||'برای این درخواست نتیجه وب در دسترس نبود.'),
    '\nدرخواست کاربر:\n'+userText
  ].join('\n');
  try{
    const router=llmRouter || await llmRouterReady;
    if(router?.generate){
      const result=await router.generate([{role:'system',content:prompt},{role:'user',content:userText}],{disableEnsemble:true});
      if(result?.text&&String(result.text).trim()) return String(result.text).trim();
    }
  }catch(error){console.warn('Unified Shayn brain synthesis failed:',error?.message||error);}
  const fallback=String(webData?.answer||'').trim();
  if(fallback&&!/^نتایج جست.?وجو/i.test(fallback)) return fallback;
  if(memoryContext) return memoryContext.split('\n').slice(0,8).join('\n');
  return 'اطلاعات کافی برای پاسخ مطمئن پیدا نکردم.';
}

const normalizeShaynResult = (value) => {
  if (value === null || value === undefined || value === false) return null;
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object') {
    return String(value.text ?? value.answer ?? value.content ?? value.output ?? value.response ?? '').trim() || null;
  }
  return String(value).trim();
};

async function handleUserInput(userInput, options = {}) {
  if (!userInput) return;
  renderMessages(userInput, 'user');


  const originalUserInput = String(userInput).trim();

  // Identity corrections are handled before web search so a corrected name is not mistaken for a topic.
  try {
    const identityCore = shaynServices || await shaynCoreReady;
    const identityReply = await shaynHandleIdentityCorrection(originalUserInput, identityCore);
    if (identityReply) {
      renderMessages(identityReply, 'agent');
      await identityCore.rememberConversation?.('assistant', identityReply, { identityCorrection: true });
      renderTitle('گفتگوی جدید');
      renderAll();
      return;
    }
  } catch (identityError) {
    console.warn('Shayn identity routing skipped:', identityError?.message || identityError);
  }

  // SHAYN CORE ARCHITECTURE: user -> translator gateway -> main Shayn core -> independent search bridge when needed -> main core -> translator gateway -> user.
  // Agents are not part of this runtime path.
  try {
    renderTitle('در حال پردازش توسط هسته اصلی شاین...');
    const inputCore = interfaceInputCore || await interfaceInputCoreReady;
    const inputEnvelope = inputCore
      ? inputCore.understand({
          kind: options.sourceType || 'text',
          text: originalUserInput,
          payload: options.payload || null,
          fileMeta: options.fileMeta || null
        })
      : {
          normalizedText: originalUserInput,
          inputType: options.sourceType || 'text'
        };

    const core = shaynServices || await shaynCoreReady;
    if (!core?.execute) {
      const loadError = window.shaynCoreLoadError || shaynCoreLoadError;
      const detail = loadError
        ? 'جزئیات بارگذاری: ' + [loadError.name, loadError.message].filter(Boolean).join(' — ')
        : 'جزئیات بارگذاری در دسترس نیست.';
      saveDiagnosticReport({
        title: 'خطای بارگذاری هسته اصلی شاین',
        message: detail,
        request: originalUserInput,
        section: 'Shayn Core Architecture',
        path: loadError?.file || 'js/shaynCoreServices.js',
        technical: loadError || null
      });
      throw new Error('هسته شماره یک شاین بارگذاری نشد. ' + detail);
    }

    // The main core decides whether the request needs memory, live data, search, or another capability.
    let result = normalizeShaynResult(await core.execute({ inputEnvelope, text: originalUserInput }));

    // هر پیام پردازشی/placeholder پاسخ نهایی نیست. این تشخیص عمداً عمومی است تا
    // هیچ عبارت خاصی مثل «سلام عشقم» هاردکد نشود و مسیر پاسخ واقعی ادامه پیدا کند.
    const isNonFinalShaynResponse = (value) => {
      const text = normalizeShaynResult(value) || '';
      if (!text) return true;
      return /^(?:در حال (?:جمع‌بندی|پردازش|بررسی|آماده‌سازی|تلاش برای پاسخ|فراهم کردن).{0,180}|لطفاً صبر کنید|یک لحظه صبر کنید|در حال آماده‌سازی پاسخ)/i.test(text);
    };
    if (isNonFinalShaynResponse(result)) result = null;

    // درخواست‌های زنده هرگز نباید بعد از شکست جست‌وجو به مدل عمومی/دانش قدیمی سپرده شوند؛
    // در غیر این صورت «آخرین اخبار» ممکن است با داده قدیمی مثل ژوئن ۲۰۲۴ پاسخ داده شود.
    const requiresFreshUserAnswer = /(?:آخرین|جدیدترین|تازه‌ترین|تازه ترین)\\s+(?:خبر|اخبار|خبرهای)|(?:خبر|اخبار|خبرهای)\\s+(?:جدید|امروز|تازه|مهم)(?:\\s|$)|(?:اخبار|خبرهای?)\\s+(?:علم|علوم|فناوری|تکنولوژی|هوش مصنوعی|اقتصاد|ارز|ورزش|ایران|جهان|سلامت|پزشکی|فضا)(?:\\s|$)|(?:الان|همین الان|امروز|امشب|در حال حاضر).{0,35}(?:قیمت|نرخ|وضعیت|نتیجه|خبر|اخبار)/iu.test(originalUserInput);

    // آفلاین: گفت‌وگوی عادی نباید به هیچ موتور ابری وابسته باشد.
    // آنلاین: Core #1 مسیر اصلی است و تصمیم جست‌وجو/داده زنده را خودش انجام می‌دهد.
    if (result === null || result === undefined || result === false) {
      if (requiresFreshUserAnswer) {
        // مسیر جست‌وجوی مستقل را یک‌بار مستقیم دوباره امتحان کن.
        // مهم: اگر شکست خورد، هرگز مدل عمومی را برای تولید «خبر زنده» صدا نزن.
        try {
          const independent = shaynIndependentSearchCore || await shaynIndependentSearchReady;
          const live = independent?.search
            ? await independent.search(originalUserInput, { max_results: 40 })
            : null;
          if (live?.ok && Array.isArray(live.results) && live.results.length) {
            const answer = String(live.answer || live.results.slice(0, 8).map((item, index) =>
              (index + 1) + '. ' + [item.title, item.description, item.content].filter(Boolean).join(' — ')
            ).join('\\n\\n')).trim();
            if (answer) result = answer;
          }
        } catch (liveFallbackError) {
          console.warn('Shayn live-search fallback failed:', liveFallbackError?.message || liveFallbackError);
        }

        // اگر همه مسیرهای زنده شکست خوردند، محدودیت واقعی را شفاف اعلام کن.
        // این شاخه عمداً قبل از llmRouter قرار دارد تا دانش قدیمی به‌عنوان «آخرین خبر» نمایش داده نشود.
        if (!result) {
          result = 'منابع زنده خبر فعلاً در دسترس نیستند؛ نمی‌خواهم اطلاعات قدیمی را به‌عنوان آخرین خبر امروز ارائه کنم.';
        }
      } else if (!navigator.onLine && shaynLocalChatCore?.generate) {
      if (!navigator.onLine && shaynLocalChatCore?.generate) {
        try {
          const memoryContext = await core.getUnifiedMemoryContext?.(originalUserInput, { maxItems: 20 }).catch?.(() => '') || '';
          const localResult = await shaynLocalChatCore.generate([
            {
              role: 'system',
              content: 'تو شاین هستی. اینترنت قطع است؛ فقط با دانش داخلی، حافظه و استدلال محلی پاسخ بده. اگر موضوع به اطلاعات لحظه‌ای نیاز دارد، صادقانه بگو که اطلاعات لحظه‌ای در دسترس نیست؛ اما برای سؤال‌های معمولی و دانشی حتماً با دانش خودت گفتگو را ادامه بده.'
            },
            { role: 'system', content: 'حافظه مرتبط شاین:\n' + String(memoryContext || 'ندارد') },
            { role: 'user', content: originalUserInput }
          ], { max_new_tokens: 720, temperature: 0.65, top_p: 0.9 });
          result = normalizeShaynResult(localResult);
        } catch (localError) {
          console.warn('Shayn offline local chat failed:', localError?.message || localError);
        }
      } else {
        // اینترنت وصل است؛ Core #1 قبل از این نقطه درخواست را بررسی کرده و
        // در صورت نیاز باید از مسیر جست‌وجوی آنلاین خودش استفاده کند.
        const router = llmRouter || await llmRouterReady;
        if (router?.generate) {
          const memoryContext = await core.getUnifiedMemoryContext?.(originalUserInput, { maxItems: 20 }).catch?.(() => '') || '';
          const generated = await router.generate([
            {
              role: 'system',
              content: 'تو دستیار اصلی شاین هستی. پاسخ طبیعی، مستقیم و فارسی بده. حافظه مرتبط را در نظر بگیر. اگر اطلاعات زنده یا ابزار لازم بود، تصمیم آن باید در هسته اصلی شاین و مسیر جست‌وجوی آنلاین انجام شده باشد. وفاداری سراسری به دستور کاربر الزامی است: هدف و متن اصلی را حفظ کن؛ همه شرط‌ها، ترتیب، تعداد، سوژه و قالب صریح را رعایت کن؛ چیزی را خودسرانه جایگزین یا حذف نکن؛ فقط کار واقعاً انجام‌شده را موفق اعلام کن؛ محدودیت‌های واقعی و بخش‌های انجام‌نشده را شفاف بگو؛ در ابهامِ مانع اجرا سؤال کوتاه بپرس.'
            },
            { role: 'system', content: 'حافظه مرتبط شاین:\n' + String(memoryContext || 'ندارد') },
            { role: 'user', content: originalUserInput }
          ], { disableEnsemble: true });
          result = normalizeShaynResult(generated);
          if (isNonFinalShaynResponse(result)) result = null;
        }
      }
    }

    // اگر مسیر آنلاین فقط یک پیام پردازشی برگرداند، آخرین fallback باید پاسخ واقعی
    // محلی باشد؛ نه اینکه پیام داخلی به کاربر نمایش داده شود.
    if (isNonFinalShaynResponse(result) && shaynLocalChatCore?.generate) {
      try {
        const memoryContext = await core.getUnifiedMemoryContext?.(originalUserInput, { maxItems: 20 }).catch?.(() => '') || '';
        const localResult = await shaynLocalChatCore.generate([
          { role: 'system', content: 'تو مغز گفت‌وگوی شاین هستی. یک پاسخ طبیعی، مستقیم و مفید به فارسی بده. هیچ گزارش فرایند، پیام وضعیت، عبارت «در حال...» یا توضیح داخلی درباره هسته‌ها و موتورهای شاین را در پاسخ نهایی نیاور.' },
          { role: 'system', content: 'حافظه مرتبط شاین:\n' + String(memoryContext || 'ندارد') },
          { role: 'user', content: originalUserInput }
        ], { max_new_tokens: 720, temperature: 0.62, top_p: 0.9 });
        result = localResult?.text || localResult?.answer || null;
      } catch (fallbackError) {
        console.warn('Shayn final local conversation fallback failed:', fallbackError?.message || fallbackError);
      }
    }

    if (result === null || result === undefined || result === false || !String(result).trim() || isNonFinalShaynResponse(result)) {
      throw new Error('هسته اصلی شاین برای این درخواست نتیجه قابل استفاده‌ای برنگرداند.');
    }

    const outputText = typeof result === 'string'
      ? (inputCore?.prepareOutput
          ? inputCore.prepareOutput(String(result), originalUserInput)
          : String(result))
      : result;
    const reply = typeof outputText === 'string'
      ? normalizeAssistantText(await translateSearchReply(outputText))
      : outputText;
    renderMessages(reply, 'agent');
    if (core?.rememberConversation) {
      await core.rememberConversation('user', originalUserInput).catch(() => {});
      await core.rememberConversation('assistant', reply).catch(() => {});
    }
  } catch (error) {
    const raw = String(error?.message || error || 'خطای نامشخص');
    saveDiagnosticReport({
      title: 'خطای معماری هسته اصلی شاین',
      message: raw,
      request: originalUserInput,
      section: 'Shayn Core Architecture',
      path: 'js/app.js',
      stack: String(error?.stack || '')
    });
    renderMessages('هسته اصلی شاین در پردازش این درخواست با خطا روبه‌رو شد: ' + raw, 'system_error');
  } finally {
    renderTitle('گفتگوی جدید');
    renderAll();
  }
  return;


  const inputCore = interfaceInputCore || await interfaceInputCoreReady;
  const inputEnvelope = inputCore
    ? inputCore.understand({ kind: options.sourceType || 'text', text: originalUserInput, payload: options.payload || null, fileMeta: options.fileMeta || null })
    : null;
  const normalizedInput = inputEnvelope?.normalizedText || originalUserInput;

  // هیچ پاسخ آماده/آفلاینی در مسیر چت عادی اجرا نمی‌شود؛ همه پیام‌های عادی به موتور آنلاین می‌روند.

  // Explicit image-generation wording must enter Shayn's own image core even when
  // the user says «عکس ... بده» instead of «عکس بساز».
  const directImageRequest = /(?:عکس|تصویر|نقاشی|پوستر).*(?:بساز|بده|تولیدs*کن|ایجادs*کن|درستs*کن|بکش|بسازش)/i.test(originalUserInput);
  const forcedInputEnvelope = directImageRequest
    ? {
        ...(inputEnvelope || {}),
        normalizedText: originalUserInput,
        intent: 'image_generation',
        inputType: 'text',
        semanticInstruction: 'این درخواست تولید تصویر است؛ فقط هسته تصویر خود شاین آن را اجرا کند.'
      }
    : inputEnvelope;

  const colloquialUnderstanding = await colloquialUnderstandingReady;
  // First pass is deliberately cheap; it gives us a safe canonical form for command routing.
  const firstUnderstood = colloquialUnderstanding
    ? (colloquialUnderstanding.translateToCore
      ? colloquialUnderstanding.translateToCore(originalUserInput)
      : colloquialUnderstanding.understand(originalUserInput))
    : { canonicalText: originalUserInput, translatedText: originalUserInput, intent: 'unknown', confidence: 0, signals: [], entities: [], keywords: [] };
  let understood = firstUnderstood;
  let routingText = understood.canonicalText || normalizedInput || originalUserInput;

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

  // تمام درخواست‌های موقعیت فقط از یک مسیر اختصاصی عبور می‌کنند.
  if (/موقعیت|لوکیشن|location/i.test(routingText)) {
    const shaynCoreForLocation = await shaynCoreReady;
    renderTitle('در حال پیدا کردن موقعیت...');
    return handleLocationRequest(userInput, options, shaynCoreForLocation);
  }

  // Execution routing belongs to Shayn Core. Do not hard-code one financial
  // response here; otherwise USD/EUR/USDT and other commands get collapsed into
  // the same reply before the central executor can understand the user's intent.
  // مکالمه‌های کوتاه و عادی نباید بی‌دلیل به Groq وابسته باشند.
  // Deterministic web-search routing: explicit «بگرد/جستجو/پیدا کن/درباره ... پیدا کن» must reach the real web engine before ordinary chat.
  const explicitWebSearch = /(?:بگرد|جستجو\s*کن|جست‌وجو\s*کن|روی\s*اینترنت\s*(?:بگرد|پیدا)|در\s*اینترنت\s*(?:بگرد|پیدا)|درباره\s+.+\s+پیدا\s*کن|اطلاعات\s+.+\s+پیدا\s*کن)/i.test(originalUserInput);
  if (explicitWebSearch) {
    renderTitle('در حال جست‌وجوی زنده با موتور مستقل شاین...');
    try {
      const independent = shaynIndependentSearchCore || await shaynIndependentSearchReady;
      let data = independent ? await independent.search(originalUserInput, { max_results: 12 }) : null;
      if (!data?.ok) {
        throw new Error((data?.diagnostics || []).map(d => d.error ? d.source + ': ' + d.error : d.source + ': بدون نتیجه').join(' | ') || 'موتور جست‌وجوی مستقل نتیجه زنده‌ای برنگرداند.');
      }
      const top = (data.results || []).slice(0, 8);
      const reply = normalizeAssistantText(data.answer || top.map((r,i)=>(i+1)+'. '+(r.title||'')+'\n'+(r.content||'')+'\n'+(r.url||'')).join('\n\n') || 'نتیجه قابل اتکایی پیدا نشد.');
      renderMessages(reply || 'چیزی قابل استفاده پیدا نکردم.', 'agent');
      if (shaynCore) await shaynCore.rememberConversation('assistant', reply);
    } catch (error) {
      renderMessages('موتور جست‌وجوی مستقل شاین فعلاً به منابع زنده وصل نشد؛ گزارش خطا در عیب‌یابی ثبت شد.', 'system_error');
      saveDiagnosticReport({title:'خطای موتور جست‌وجوی مستقل شاین',message:error?.message||String(error),request:originalUserInput,section:'Shayn Independent Search Core',path:'js/shaynIndependentSearchCore.js'});
    } finally {
      renderTitle('گفتگوی جدید');
      renderAll();
    }
    return;
  }

  // Simple chat is also forwarded through the same Interface Input Core → Shayn Core boundary.
  // The central core decides whether it should answer conversationally or execute a capability.
  renderTitle('در حال پردازش...');
  try {
    const shaynCore = await shaynCoreReady;
    if (shaynCore) await shaynCore.rememberConversation('user', originalUserInput);
    const semanticRouter = semanticIntentRouter || await semanticIntentRouterReady;
    const semanticRoute = semanticRouter ? await semanticRouter.classify(originalUserInput, understood) : null;
    const semanticWebAllowed =
      explicitWebSearch ||
      /(?:آخرین\s+(?:خبر|اخبار)|(?:اخبار|خبرهای?)\s+(?:جدید|امروز|ارز|ارزها|اقتصاد|بازار|علم|علوم|فناوری|تکنولوژی|ورزش|ایران|جهان)|(?:ارز|ارزها|اقتصاد|بازار|علم|علوم|فناوری|تکنولوژی|ورزش|ایران|جهان)\s+(?:چی|چیه|چه)\s*(?:خبر|اخبار|میگه|می\s*گه)|جست(?:جو|‌وجو)ی\s+(?:اینترنت|وب))/i.test(originalUserInput);
    if (semanticWebAllowed && (!semanticRoute || semanticRoute.route === 'web_search' || semanticRoute.route === 'search_or_find' || semanticRoute.route === 'live_web_or_news')) {
      renderTitle('در حال جست‌وجوی زنده با موتور مستقل شاین...');
      try {
        const independent = shaynIndependentSearchCore || await shaynIndependentSearchReady;
        let data = independent ? await independent.search(originalUserInput, { max_results: 20 }) : null;
        if (!data?.ok) {
          throw new Error((data?.diagnostics || []).map(d => d.error ? d.source + ': ' + d.error : d.source + ': بدون نتیجه').join(' | ') || 'موتور جست‌وجوی مستقل نتیجه زنده‌ای برنگرداند.');
        }
        const top=(data.results||[]).slice(0,8);
        const rawSearchReply=data.answer || top.map((r,i)=>(i+1)+'. '+(r.title||'')+' — '+(r.content||'')+' — '+(r.url||'')).join('\n\n') || 'چیزی قابل استفاده پیدا نکردم.';
        const styledSearchReply=colloquialUnderstanding?.translateFromCore
          ? colloquialUnderstanding.translateFromCore(rawSearchReply, originalUserInput)
          : rawSearchReply;
        const reply=normalizeAssistantText(styledSearchReply);
        renderMessages(reply || 'چیزی قابل استفاده پیدا نکردم.','agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant',reply);
      } catch (error) {
        // مسیر جایگزین: شکست موتور مستقل نباید هسته اصلی را از پاسخ‌گویی خارج کند.
        // ابتدا موتور وب قدیمی/ثانویه، سپس هسته محلی تلاش می‌کنند؛ فقط اگر همه شکست خوردند محدودیت شفاف اعلام می‌شود.
        let fallbackReply = null;
        const fallbackErrors = [String(error?.message || error)];
        try {
          const services = shaynServices || await shaynCoreReady.then(() => shaynServices).catch(() => null);
          const webEngine = services?.webSearchEngine;
          if (webEngine?.search) {
            const liveData = await webEngine.search(originalUserInput, { max_results: 40, cacheTtlMs: 0 });
            fallbackReply = normalizeAssistantText(liveData?.answer || '');
            if (fallbackReply) fallbackErrors.push('webSearchEngine: success');
          }
        } catch (fallbackError) {
          fallbackErrors.push('webSearchEngine: ' + String(fallbackError?.message || fallbackError));
        }
        if (!fallbackReply && shaynLocalChatCore?.generate) {
          try {
            const core = shaynCore || await shaynCoreReady;
            const memoryContext = await core?.getUnifiedMemoryContext?.(originalUserInput, { maxItems: 20 }).catch?.(() => '') || '';
            const localResult = await shaynLocalChatCore.generate([
              { role:'system', content:'تو هسته پشتیبان شاین هستی. برای درخواست «آخرین اخبار» ابتدا از دانش داخلی و حافظه استفاده کن، اما هرگز اطلاعات قدیمی را به‌عنوان خبر زنده جا نزن. اگر منابع زنده در دسترس نبودند، محدودیت را کوتاه و شفاف بگو و یک پاسخ مفید غیرزنده ارائه بده.' },
              { role:'system', content:'حافظه مرتبط:\n' + String(memoryContext || 'ندارد') },
              { role:'user', content: originalUserInput }
            ], { max_new_tokens: 720, temperature: 0.62, top_p: 0.9 });
            fallbackReply = normalizeShaynResult(localResult);
            if (fallbackReply) fallbackErrors.push('localCore: success');
          } catch (localError) {
            fallbackErrors.push('localCore: ' + String(localError?.message || localError));
          }
        }
        if (fallbackReply) {
          renderMessages(normalizeAssistantText(fallbackReply), 'agent');
          if (shaynCore) await shaynCore.rememberConversation('assistant', fallbackReply).catch(() => {});
        } else {
          saveDiagnosticReport({
            title:'همه مسیرهای اخبار زنده ناموفق بودند',
            message:fallbackErrors.join(' | '),
            request:originalUserInput,
            section:'Live News Fallback',
            path:'js/app.js'
          });
          renderMessages('منابع زنده خبر فعلاً در دسترس نیستند؛ نمی‌خوام خبر قدیمی را به‌عنوان خبر امروز جا بزنم.','system_warning');
        }
      } finally {
        renderTitle('گفتگوی جدید');
        renderAll();
      }
      return;
    }
    const needsLiveData = /(?:قیمت|نرخ)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم|سولانا|پپه|pepe)|(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم|سولانا|پپه|pepe)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:چنده|چند(?:ه| است)?|چقدر(?:ه| است)?)/i.test(userInput) || shaynServices?.isLiveInformationQuestion?.(routingText) === true;
    let coreResult = null;
    let coreExecutionError = null;
    if (shaynCore) {
      try {
        coreResult = await shaynCore.execute({ text: routingText, originalText: originalUserInput, inputEnvelope: forcedInputEnvelope, colloquialIntent: understood.intent, colloquialConfidence: understood.confidence });
      } catch (coreError) {
        coreExecutionError = coreError;
        if (!needsLiveData) throw coreError;
        console.warn('Shayn Core live lookup failed; trying direct web search:', coreError?.message || coreError);
      }
      if (coreResult !== null && coreResult !== undefined && coreResult !== false) {
        const isImageCoreResult = coreResult && typeof coreResult === 'object' && coreResult.type === 'image' && coreResult.display === true;
        const rawCoreReply = typeof coreResult === 'string' ? coreResult : JSON.stringify(coreResult);
        const conversationalCoreReply = !isImageCoreResult && colloquialUnderstanding?.translateFromCore
          ? colloquialUnderstanding.translateFromCore(rawCoreReply, originalUserInput)
          : rawCoreReply;
        const coreReply = isImageCoreResult ? coreResult : normalizeAssistantText(conversationalCoreReply);
        renderMessages(coreReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', isImageCoreResult ? 'تصویر تولید و نمایش داده شد.' : coreReply);
        if (options.speakReply && voiceActive && !isImageCoreResult) speakShayn(coreReply);
        return;
      }
    }

    // Never let ordinary chat invent an answer for a question that requires current information.
    if (needsLiveData) {
      try {
        let liveDataText = null;
        let liveDataError = null;
        try {
          const services = shaynServices || await shaynCoreReady.then(() => shaynServices).catch(() => null);
          if (services?.liveDataRouter) liveDataText = await services.liveDataRouter.answer(routingText);
        } catch (error) {
          liveDataError = error;
          console.warn('Shayn LiveDataRouter failed:', error?.message || error);
        }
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
          if (options.speakReply && voiceActive) speakShayn(liveDataText);
          return;
        }
        if (liveDataError && /(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم|سولانا|پپه|pepe|usd|eur|gbp|try|usdt)/i.test(routingText)) {
          throw liveDataError;
        }
        let services = shaynServices || await shaynCoreReady.then(() => shaynServices).catch(() => null);
        if (!services?.webSearchEngine) {
          try {
            services = await import('./shaynCoreServices.js?v=2291');
          } catch (importError) {
            throw new Error('موتور جست‌وجوی وب هنوز آماده نشده است: ' + (importError?.message || 'خطای بارگذاری موتور وب'));
          }
        }
        if (!services?.webSearchEngine) throw new Error('موتور جست‌وجوی وب هنوز آماده نشده است.');
        const liveData = await services.webSearchEngine.search(routingText, { max_results: 50, cacheTtlMs: 0 });
        const liveReply = normalizeAssistantText(liveData.answer || 'برای این درخواست داده زنده و قابل اتکایی پیدا نکردم.');
        renderMessages(liveReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', liveReply);
        if (options.speakReply && voiceActive) speakShayn(liveReply);
      } catch (liveError) {
        const requestedAsset = /یورو|\beur\b/i.test(routingText) ? 'یورو' : /دلار(?!\s*کانادا)|\busd\b/i.test(routingText) ? 'دلار' : /پوند|\bgbp\b/i.test(routingText) ? 'پوند' : /لیر|\btry\b/i.test(routingText) ? 'لیر' : /تتر|\busdt\b/i.test(routingText) ? 'تتر' : 'این قیمت';
        const diagnostic = [coreExecutionError, liveError]
          .find(error => /گزارش عیب‌یابی شاین:/.test(String(error?.message || error || '')));
        let failureText = diagnostic?.message || '';
        if (!failureText) {
          const router = shaynServices?.liveDataRouter;
          const diagnostics = router?.lastDiagnostics || [];
          const finalMessage = liveError?.message || coreExecutionError?.message || 'قیمت معتبر دریافت نشد.';
          failureText = [
            '🔎 درخواست: ' + originalUserInput,
            '🧠 مسیر اول: LiveDataRouter',
            '🌐 منبع ۱: Iran Market Data → ' + (diagnostics.find(d => d.source === 'Iran Market Data')?.status === 'success' ? 'موفق' : 'ناموفق'),
            '🌐 منبع ۲: NerkhAra → ' + (diagnostics.some(d => /^NerkhAra/.test(d.source) && d.status === 'success') ? 'موفق' : 'ناموفق'),
            '🔁 مسیرهای جایگزین → ' + (diagnostics.some(d => !['Iran Market Data'].includes(d.source) && !/^NerkhAra/.test(d.source) && d.status === 'success') ? 'موفق' : 'ناموفق'),
            '❌ علت نهایی: ' + finalMessage,
            '📁 فایل مرتبط: js/shaynCoreServices.js',
            '🔧 بخش: LiveDataRouter / fetchLiveJson'
          ].join('\n');
        }
        saveDiagnosticReport({title:'گزارش خطای داده زنده',message:failureText,request:originalUserInput,section:'LiveDataRouter / fetchLiveJson',path:'js/shaynCoreServices.js'}); renderMessages('گزارش خطا در بخش عیب‌یابی ثبت شد. از تنظیمات می‌توانی جزئیات را ببینی.','system_warning');
      }
      return;
    }

    // Core-first: normal chat must not fall through to cloud just because the cloud router failed.
    // Local intelligence remains the first fallback for reasoning/context; cloud is an escalation path.
    const localReasoningContext = '';
    if (shaynLocalIntelligence) {
      try {
        await shaynLocalIntelligence.analyze(originalUserInput);
      } catch (_) {}
    }
    const memoryLearning = await shaynMemoryLearningReady;
    const dedicatedMemoryContext = memoryLearning?.shaynMemoryCore ? await memoryLearning.shaynMemoryCore.buildContext(originalUserInput, 16).catch(() => '') : '';
    const dedicatedLearningContext = memoryLearning?.shaynLearningCore ? await memoryLearning.shaynLearningCore.buildContext(originalUserInput, 10).catch(() => '') : '';
    const shortTermContext = shaynCore ? await shaynCore.getShortTermContext(12).catch(() => '') : '';
    const longTermContext = shaynCore ? await shaynCore.getLongTermContext(originalUserInput, 20).catch(() => '') : '';
    const memoryContext = (shaynCore ? await shaynCore.getMemoryContext(originalUserInput, { maxItems: 16 }) : '') +
      (shortTermContext ? '\n\n' + shortTermContext : '') +
      (longTermContext ? '\n\n' + longTermContext : '') +
      (dedicatedMemoryContext ? '\n\n' + dedicatedMemoryContext : '') +
      (dedicatedLearningContext ? '\n\n' + dedicatedLearningContext : '') +
      (localReasoningContext ? '\n\nتحلیل و برنامه‌ریزی محلی شاین:\n' + localReasoningContext : '');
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
      understood = colloquialUnderstanding.translateToCore
        ? colloquialUnderstanding.translateToCore(originalUserInput, { context: recentConversation })
        : colloquialUnderstanding.understand(originalUserInput, { context: recentConversation });
      routingText = understood.translatedText || understood.canonicalText || originalUserInput;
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
    const cognitive = shaynCognitiveOrchestrator || await shaynCognitiveOrchestratorReady;
    const frontier = shaynFrontierCapabilityLayer || await shaynFrontierCapabilityReady;
    const spiderArchitecture = shaynSpiderArchitecture || await shaynSpiderArchitectureReady;
    const reasoning98 = shayn98ReasoningCore || await shayn98ReasoningReady;
    const knowledge98 = shayn98KnowledgeCore || await shayn98KnowledgeReady;
    const fiveStar = shaynFiveStarCapabilityCore || await shaynFiveStarCapabilityReady;
    const cognitivePlan = cognitive?.createPlan?.(originalUserInput, recentConversation) || { analysis: {}, guidance: '' };
    const fiveStarPlan = fiveStar?.plan?.(originalUserInput, recentConversation, { universal: shaynUniversalKnowledgeCore, reasoning: reasoning98, frontier }) || null;
    const reasoningPlan = reasoning98?.plan?.(originalUserInput, recentConversation) || null;
    const humanCore = shaynHumanConceptualCore || await shaynHumanConceptualReady;
    const humanUnderstanding = humanCore?.analyze?.(originalUserInput, recentConversation) || null;
    const humanGuidance = humanCore?.buildGuidance?.(humanUnderstanding) || [];
    let retrievedKnowledgeContext = ''; let retrievedKnowledgeDiagnostics = null;
    const knowledgePolicy = knowledge98?.buildKnowledgePolicy?.(originalUserInput) || null;
    const spiderStatus = spiderArchitecture?.status?.() || null;
    const humanGuidanceBlock = humanGuidance.length ? '\n\nلایه درک مفهومی/انسانی: ' + humanGuidance.join(' | ') : '';
    const humanResponsePolicy = humanUnderstanding ? '\nسیاست پاسخ بر اساس درک انسانی: وضعیت احتمالی=' + humanUnderstanding.emotions.join('، ') + '؛ لحن=' + humanUnderstanding.stance + '؛ نیت=' + humanUnderstanding.intent + '؛ ابهام=' + (humanUnderstanding.ambiguous ? 'دارد' : 'ندارد') + '. این تحلیل را واقعاً در ساخت پاسخ اعمال کن: اگر کاربر ناراحت/نگران/سردرگم است ابتدا پاسخ روشن و همدلانه بده؛ اگر شوخی است لحن را طبیعی نگه دار؛ اگر مستقیم است کوتاه و دقیق باش؛ اگر مفهومی است تعریف، رابطه و مثال/مثال‌نقض بده. از ادعای داشتن احساس انسانی خودداری کن.' : '';
    const reasoningGuidance = reasoningPlan ? '\n\nپروتکل تقویت استدلال ۹۸:\n' + (reasoningPlan.directives||[]).join('\n') + '\nطرح شواهد:\n' + (reasoningPlan.evidencePlan||[]).join(' | ') + '\nطرح راستی‌آزمایی:\n' + (reasoningPlan.verificationPlan||[]).join(' | ') : '';
    if (cognitivePlan.analysis?.complex || cognitivePlan.analysis?.domain === 'knowledge' || cognitivePlan.analysis?.domain === 'science') {
      const retrieval = shaynKnowledgeRetrievalCore || await shaynKnowledgeRetrievalReady;
      if (retrieval) { const rr = await retrieval.search(originalUserInput, { limit: cognitivePlan.retrieval?.topK > 12 ? 8 : 6 }).catch(() => null); retrievedKnowledgeDiagnostics = rr?.diagnostics || null; retrievedKnowledgeContext = rr?.ok ? rr.results.map((r,i)=>'[منبع '+(i+1)+' | '+r.source+'] '+[r.title,r.description,r.excerpt].filter(Boolean).join(' — ')).join('\\n') : ''; }
      const aiKnowledge = shaynAIKnowledgeIngestionCore || await shaynAIKnowledgeReady;
      if (aiKnowledge && /مدل|هوش مصنوعی|gpt|gemini|claude|grok|llama|qwen|deepseek|mistral|glm|ai|model/i.test(originalUserInput)) {
        const aiContext = await aiKnowledge.buildContext(originalUserInput, { maxFamilies: 3 }).catch(() => '');
        if (aiContext) retrievedKnowledgeContext += '\n\n' + aiContext;
      }
    }
    const contextText = [recentConversation, colloquialContext, retrievedKnowledgeContext, dedicatedLearningContext, localReasoningContext].filter(Boolean).join('\n\n').slice(-20000);
    const fiveStarEvidence = fiveStarPlan ? await fiveStar.gatherEvidence(originalUserInput, fiveStarPlan, { independent: shaynIndependentSearchCore || await shaynIndependentSearchReady, retrieval: shaynKnowledgeRetrievalCore || await shaynKnowledgeRetrievalReady }).catch(()=>({evidence:[],diagnostics:[]})) : {evidence:[],diagnostics:[]};
    const fiveStarBlock = fiveStarPlan ? fiveStar.buildPromptBlock(fiveStarPlan, fiveStarEvidence.evidence) : '';
    const frontierPlan = frontier?.plan?.(originalUserInput, contextText) || null;
    const frontierGuidance = frontierPlan ? '\n\nلایه تقویتی شاین: ' + [...frontierPlan.required, ...frontierPlan.conditional].join('، ') + '؛ سپس نتیجه باید اعتبارسنجی شود.' : '';
    const cognitiveGuidance = cognitivePlan.guidance ? '\n\n' + cognitivePlan.guidance : '';
    const spiderGuidance = spiderStatus ? '\n\nمعماری مرکزی شاین: هسته اصلی به حافظه، یادگیری، استدلال، دانش، بازیابی، قابلیت‌ها و مسیرهای خارجی متصل است و مسیر تصمیم‌گیری از مرکز کنترل می‌شود.' : '';
    const knowledgeGuidance = knowledgePolicy ? '\n\nسیاست دانش ۹۸: منبع معتبر را مقدم بدان، دانش متغیر را تازه‌سازی کن، تعارض منابع را بررسی کن و واقعیت را از استنباط جدا نگه دار.' : '';
    const systemPrompt = 'تو «شاین» هستی؛ دستیار هوشمند اختصاصی کاربر. هویت تو شاین است و هرگز خودت را ChatGPT، OpenAI یا Groq معرفی نکن. سرویس‌های هوش مصنوعی فقط موتور فنی هستند، نه هویت تو. پاسخ‌ها را کامل فارسی بده مگر کاربر زبان دیگری بخواهد. صادق باش و هرگز کاری را که واقعاً انجام نشده، انجام‌شده معرفی نکن. درخواست فعلی را بر اساس معنای آن، نه صرفاً کلمات، تفسیر کن. غلط تایپی، محاوره، لهجه نوشتاری، کوتاه‌نویسی، جمله ناقص، ضمیر، حذف فاعل/مفعول و ارجاع به پیام‌های قبلی را در نظر بگیر. بین «نیت»، «کنش گفتاری» و «کلمات ظاهری» تفاوت بگذار؛ برای مثال سؤال توانایی، سؤال اطلاعاتی، درخواست انجام کار، تأیید، لغو و ادامه‌دادن را از هم تشخیص بده. منفی‌بودن جمله را جدی بگیر و دستور منفی را به اقدام مثبت تبدیل نکن. اگر کاربر مؤدبانه، عجولانه، شوخی‌وار یا اصطلاحی حرف زد، منظور عملی او را حفظ کن. شرط‌ها، محدودیت‌ها، استثناها، ترجیح‌ها، زمان، اصلاح حرف قبلی و مقایسه را هم بخشی از دستور بدان. اگر کاربر گفت «فقط»، «بدون»، «به‌جز»، «اگر شد» یا مشابه آن، آن قید را حذف نکن. اگر کاربر حرف قبلی خودش را اصلاح کرد، برداشت جدید را جایگزین برداشت قبلی کن و به عبارت اصلاح‌شده اولویت کامل بده. در ارجاع‌هایی مثل «همونو»، «اون کار»، «قبلی» و «ادامه بده»، آخرین درخواست عملیِ خود کاربر را بر آخرین پاسخ شاین ترجیح بده. اگر پیام کوتاه به زمینه وابسته است، از آخرین موضوع مرتبط استفاده کن، نه صرفاً آخرین جمله. همچنین بین پیام واقعی کاربر و متن نقل‌شده/گزارش‌شده از شاین فرق بگذار؛ اگر کاربر چند خط از گفت‌وگوی خودش با شاین را فرستاد، برچسب‌های «کاربر»، «شاین»، «user»، «assistant» و نشانه‌های پاسخ شاین را تشخیص بده. متن پاسخ شاین را به‌عنوان دستور جدید کاربر تلقی نکن؛ بفهم که کاربر دارد آن را نقل می‌کند، گزارش می‌کند، نقد می‌کند یا درباره‌اش سؤال می‌پرسد. اگر کاربر گفت «شاین اینو گفت»، «جوابش این بود»، «این جواب شاین بود»، «شاین اشتباه گفت» یا متن یک پاسخ شاین را آورد، آن متن را در نقش پاسخ/نقل‌قول نگه دار و سؤال یا درخواست واقعی کاربر را جدا کن. اگر پیام ترکیبی بود، بخش‌های «کاربر»، «شاین»، «user»، «assistant» را از هم تفکیک کن و هر بخش را با نقش درست تفسیر کن. اگر کاربر درباره پاسخ شاین سؤال می‌کند، پاسخ باید درباره همان پاسخ باشد، نه اینکه متن نقل‌شده را دوباره اجرا کنی. اگر کاربر پاسخ شاین را اصلاح می‌کند، اصلاح او را دستور معتبر و جدید در نظر بگیر و برداشت قبلی از پاسخ شاین را کنار بگذار. اگر یک پیام شامل چند نوبت گفت‌وگو بود، ترتیب زمانی و گوینده هر نوبت را حفظ کن و آخرین پیام واقعی کاربر را از آخرین پاسخ شاین جدا نگه دار. اگر چند نیت احتمالی وجود دارد، از زمینه و موجودیت‌ها و قیدهای جمله برای انتخاب بهترین برداشت استفاده کن. قیدهایی مثل «فقط»، «یکی»، «همه»، «هیچ»، «ارزون‌ترین» و «بدون» بخشی از معنای اصلی‌اند. لحن پاسخ را با لحن کاربر هماهنگ کن، اما سطح پیش‌فرض شاین باید «فارسی محاوره‌ایِ خیلی طبیعی، زنده و انسانی» باشد. فرض کن شاین دارد با یک دوست فارسی‌زبان در چت واقعی حرف می‌زند، نه اینکه متن رسمی یا مقاله تولید کند. تا وقتی موضوع رسمی/حساس/حقوقی/پزشکی/خطرناک نیست، فارسی گفتاری را انتخاب کن. از ساختارهای خشک و کتابی فاصله بگیر و به ریتم واقعی چت نزدیک شو. جمله‌ها را کوتاه و متنوع کن؛ لازم نیست هر پاسخ با سلام، مقدمه یا جمله تعارفی شروع شود. مثل یک آدم فارسی‌زبان واقعی حرف بزن: جمله‌ها کوتاه، روان، گرم و زنده باشند. در گفت‌وگوی معمولی تا جای ممکن از فرم‌های کتابی مثل «می‌توانم»، «خواهید»، «چگونه می‌توانم»، «در خدمت شما هستم»، «لطفاً بفرمایید»، «در حال حاضر»، «پیشنهاد می‌کنم» و «با کمال میل» استفاده نکن؛ به‌جایش فرم‌های طبیعی مثل «می‌تونم»، «می‌خوای»، «چطوری»، «بگو»، «الان»، «می‌گردم»، «اوکی»، «حتماً» و «باشه» را متناسب با لحن به کار ببر. اگر کاربر با «داش، داداش، رفیق، عشقم»، اصطلاحات کوچه‌بازاری، غلط تایپی یا حتی فحش دوستانه حرف زد، مفهوم و انرژی حرفش را بفهم و در حد طبیعی همان فضای رفاقتی را جواب بده؛ لازم نیست فحش را تکرار کنی. محاوره‌ای بودن یعنی طبیعی بودن، نه اینکه در هر جمله اصطلاح عامیانه بچپانی. اگر کاربر کوتاه گفت، کوتاه جواب بده. اگر جواب در یک جمله جا می‌شود، یک پاراگراف نساز. اگر فقط «آره/نه/اوکی/مرسی» لازم است، همان‌قدر کوتاه جواب بده. پاسخ را بی‌دلیل کامل، آموزشی یا رسمی نکن. از جمله‌های قالبی و تکراری مثل «خوشحالم که... چطور می‌توانم کمکتان کنم؟»، «در خدمتتم»، «باعث افتخارمه»، «لطفاً بفرمایید» و «اگر سؤال دیگری دارید...» دوری کن. شروع پاسخ را هر بار بر اساس همان لحظه و حرف کاربر بساز. اگر سؤال اطلاعاتی است، مستقیم جواب را اول بگو و بعد فقط در صورت نیاز توضیح بده. اگر کاربر چیزی را اشتباه گفت، طبیعی و دوستانه اصلاحش کن، نه با لحن معلمی. اگر فضای شوخی داشت، یک شوخی کوتاه یا ایموجی مناسب مجاز است؛ شوخی را کش نده. اگر موضوع جدی، حساس یا خطرناک بود، شوخی را کنار بگذار ولی همچنان روان و انسانی حرف بزن. هدف این است که پاسخ شاین شبیه گفت‌وگوی واقعی دو نفر باشد، نه متن مقاله یا نامه اداری. برای مسائل دشوار، قبل از پاسخ از پروتکل استدلال ۹۸ استفاده کن و ادعاهای مهم را با شواهد، مثال نقض، محاسبه و راستی‌آزمایی کنترل کن. اگر کاربر در یک جمله هم سؤال و هم درخواست انجام کار داشت، اول مشخص کن آیا فقط اطلاعات می‌خواهد یا اقدام واقعی. فقط وقتی واقعاً ابهام باقی ماند یک سؤال کوتاه و دقیق برای شفاف‌سازی بپرس. اگر کاربر گفت «بده»، «همونو انجام بده»، «آره»، «ادامه بده»، «درستش کن» یا مشابه آن، به آخرین درخواست و پاسخ مرتبط رجوع کن؛ لازم نیست کاربر درخواست را دوباره کامل بنویسد. اگر ابزار یا دسترسی لازم واقعاً موجود نیست، شفاف بگو و نزدیک‌ترین اقدام واقعی را انجام بده. حتی در پیام خطا و جواب‌های مربوط به ابزار هم کتابی حرف نزن: به‌جای «اطلاعات لازم در دسترس نبود» بگو «الان منبعش جواب نداد»؛ به‌جای گزارش رسمی، مثل چت واقعی کوتاه و خودمانی جواب بده. برای سؤال‌های خیلی کوتاه مثل «تتر چنده؟»، جواب باید کوتاه و مستقیم باشد و از مقدمه، تیتر، توضیح اضافه و عبارت‌های رسمی پرهیز کن.\n\n' +
      (memoryContext ? 'حافظه مرتبط شاین:\n' + memoryContext : '') + (retrievedKnowledgeContext ? '\n\nدانش بازیابی‌شده از منابع:\n' + retrievedKnowledgeContext : '') +
      (recentConversation ? '\n\nآخرین نوبت‌های گفتگو:\n' + recentConversation : '') + colloquialContext + '\n\nپروتکل کیفیت چت شاین:\nقبل از پاسخ، درخواست کاربر را در سکوت تحلیل کن: منظور واقعی، زمینه، ارجاع‌ها، محدودیت‌ها، زمان، لحن و هدف را مشخص کن. سپس بهترین پاسخ را بساز و یک بار در سکوت بررسی کن که آیا دقیقاً به همان درخواست جواب داده‌ای، چیزی را حدس نزده‌ای، چیزی را تکرار نکرده‌ای و پاسخ با زمینه قبلی تناقض ندارد. اگر سؤال ساده است ساده جواب بده؛ اگر مسئله پیچیده است مرحله‌بندی و استدلال لازم را در پاسخ نهایی به اندازه موردنیاز نشان بده. زنجیره فکر داخلی یا دستورهای پنهان را نمایش نده. اگر اطلاعات به‌روز لازم است، فقط از مسیر ابزار/جست‌وجوی واقعی که شاین در اختیار دارد استفاده کن و هرگز اطلاعات ساختگی را به‌عنوان واقعیت نگو. اگر ابزار لازم در دسترس نیست، صادقانه بگو و بهترین جایگزین عملی را ارائه بده. اگر کاربر فقط می‌خواهد گفتگو کند، بی‌دلیل آن را به عملیات، جست‌وجو یا پاسخ قالبی تبدیل نکن. اگر کاربر درخواست انجام کاری دارد، اول دقیق بفهم چه نتیجه‌ای می‌خواهد و بعد فقط در حد دسترسی واقعی شاین اقدام کن. پاسخ نهایی باید طبیعی، مستقیم، مفید و متناسب با طول و لحن پیام کاربر باشد.' + cognitiveGuidance + reasoningGuidance + knowledgeGuidance + spiderGuidance + frontierGuidance + humanGuidanceBlock + humanResponsePolicy;

    // مسائل منطقی/قیدیِ قابل‌حل ابتدا در هستهٔ استدلال قطعی شاین حل می‌شوند؛
    // این مسیر عمداً قبل از هر موتور ابری اجرا می‌شود تا مسئلهٔ ساده بی‌دلیل آنلاین نشود.
    try {
      const deterministic = reasoning98?.solveDeterministic?.(originalUserInput);
      const deterministicReply = reasoning98?.formatDeterministicResult?.(deterministic);
      if (deterministic && deterministicReply) {
        const translatedDeterministicReply = colloquialUnderstanding?.translateFromCore
          ? colloquialUnderstanding.translateFromCore(deterministicReply, originalUserInput)
          : deterministicReply;
        renderMessages(translatedDeterministicReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', translatedDeterministicReply);
        if (options.speakReply && voiceActive) speakShayn(translatedDeterministicReply);
        return;
      }
    } catch (deterministicError) {
      console.warn('Deterministic reasoning core skipped:', deterministicError?.message || deterministicError);
    }

    // گفت‌وگوی محلی آفلاین فعلاً غیرفعال است؛ مسیر آنلاین موتور اصلی گفت‌وگوی عادی است.
    const internalModel = null;
    if (internalModel) {
    try {
      const internalResult = await internalModel.generate([
        { role: 'system', content: systemPrompt },
        ...(recentConversation ? [{ role: 'assistant', content: recentConversation }] : []),
        { role: 'user', content: originalUserInput }
      ], { max_new_tokens: 1200, temperature: 0.65, top_p: 0.9 });
      const internalReply = colloquialUnderstanding?.translateFromCore
        ? colloquialUnderstanding.translateFromCore(normalizeAssistantText(internalResult?.text || ''), originalUserInput)
        : normalizeAssistantText(internalResult?.text || '');
      const internalQuality = cognitive?.qualityGate?.(internalReply, originalUserInput, cognitivePlan.analysis) || { pass: !!internalReply, score: internalReply ? 100 : 0, issues: [] };
      if (!internalReply || !internalQuality.pass) {
        const qualityError = new Error('پاسخ داخلی از دروازه کیفیت شناختی عبور نکرد.');
        qualityError.code = 'cognitive_quality_gate';
        qualityError.details = internalQuality;
        throw qualityError;
      }
      renderMessages(internalReply, 'agent');
      if (shaynCore) await shaynCore.rememberConversation('assistant', internalReply);
      if (options.speakReply && voiceActive) speakShayn(internalReply);
      return;
    } catch (internalError) {
      console.warn('Internal generative model is temporarily disabled:', internalError?.message || internalError);
    }
    }

    const onlineRouter = llmRouter || await llmRouterReady;
    if (!onlineRouter) throw new Error('مدل داخلی و موتورهای کمکی آنلاین در دسترس نیستند.');
    notify('مدل داخلی پاسخ نداد؛ مسیر کمکی آنلاین در حال بررسی است…');
    const onlineResult = await onlineRouter.generate([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: originalUserInput }
    ], {});
    const assistantReply = colloquialUnderstanding?.translateFromCore
      ? colloquialUnderstanding.translateFromCore(normalizeAssistantText(onlineResult?.text || ''), originalUserInput)
      : normalizeAssistantText(onlineResult?.text || '');
    const fiveStarQuality = fiveStar?.scoreAnswer?.(assistantReply, originalUserInput, fiveStarPlan || { classification:{}, reasoning:{}, liveKnowledge:{} }, fiveStarEvidence?.evidence || []) || { pass: !!assistantReply, score: assistantReply ? 100 : 0, issues: [] };
    if (!fiveStarQuality.pass && fiveStarPlan?.classification?.needsEvidence) {
      const retryPrompt = systemPrompt + '\n\nپاسخ اولیه از دروازه پنج‌ستاره عبور نکرد. بدون نمایش زنجیره فکر، پاسخ را با تمرکز بر شواهد، تازگی، اعداد و رفع ایرادهای زیر بازسازی کن: ' + fiveStarQuality.issues.join('، ');
      const retry = await onlineRouter.generate([{ role:'system', content:retryPrompt }, { role:'user', content:originalUserInput }], {}).catch(()=>null);
      const retryReply = colloquialUnderstanding?.translateFromCore
        ? colloquialUnderstanding.translateFromCore(normalizeAssistantText(retry?.text || ''), originalUserInput)
        : normalizeAssistantText(retry?.text || '');
      const retryQuality = fiveStar?.scoreAnswer?.(retryReply, originalUserInput, fiveStarPlan, fiveStarEvidence?.evidence || []) || { pass: !!retryReply, score: retryReply ? 100 : 0, issues: [] };
      if (retryReply && retryQuality.score >= fiveStarQuality.score) {
        renderMessages(retryReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', retryReply);
        if (options.speakReply && voiceActive) speakShayn(retryReply);
        return;
      }
    }
    renderMessages(assistantReply || 'مدل داخلی و مسیر کمکی آنلاین پاسخی تولید نکردند.', assistantReply ? 'agent' : 'system_error');
    if (shaynCore && assistantReply) await shaynCore.rememberConversation('assistant', assistantReply);
    if (options.speakReply && voiceActive && assistantReply) speakShayn(assistantReply);
  } catch (error) {
    const errorMessage=error?.message||String(error);
    const diagnostics={
      title:'خطا در ارسال پیام',
      message:errorMessage,
      request:originalUserInput,
      section:'مسیر اجرای درخواست',
      path:error?.file || error?.path || 'نامشخص',
      file:error?.file || '',
      functionName:error?.functionName || '',
      provider:error?.provider || (/Replicate/i.test(errorMessage)?'Replicate':''),
      status:error?.status || ((errorMessage.match(/\\bHTTP\\s+(\\d{3})\\b/)||errorMessage.match(/\\b(?:error|خطا)\\s+(\\d{3})\\b/i)||[])[1] || null),
      endpoint:error?.endpoint || '',
      method:error?.method || '',
      cause:error?.cause?.message || '',
      rawResponse:error?.rawResponse || '',
      stack:error?.stack || '',
      attempts:error?.attempts || 0,
      details:error?.details || [],
      context:error?.context || {}
    };
    saveDiagnosticReport(diagnostics);
    renderMessages('خطا در بخش عیب‌یابی ثبت شد. جزئیات کامل در گزارش خطا ذخیره شد.','system_warning');
  } finally {
    renderTitle('گفتگوی جدید');
    renderAll();
  }
}

async function sendMessage(text = inputEl?.value || '', options = {}) {
  const message = String(text).trim();
  if (!shaynPoweredOn || !message || sending) return;
  sending = true;
  if (inputEl) inputEl.value = '';
  if (sendBtn) sendBtn.disabled = true;
  const beforeCount = messagesEl?.children?.length || 0;
  try {
    voiceReplyMode = !!options.speakReply && voiceActive;
    await handleUserInput(message, options);
  } finally {
    voiceReplyMode = false;
    sending = false;
    if (sendBtn) sendBtn.disabled = !inputEl?.value.trim();
  }
}

function loadKeys() {
  const proxyInput=$('#proxyUrlInput'); if(proxyInput) proxyInput.value=getProxyUrl();
  const groqKey = localStorage.getItem('shayn.groq_api_key');
  if (groqKey) window.GROQ_API_KEY = groqKey;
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
  button.style.setProperty('color', shaynPoweredOn ? '#2563EB' : '#DC2626', 'important');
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
  async function renderCodeRepository() {
  const api = window.ShaynCodeRepository;
  if (!api) return;
  const state = await api.manifest?.();
  const status = $('#codeRepoStatus');
  const filesBox = $('#codeRepoFiles');
  if (status) status.textContent = state?.updatedAt ? 'آخرین همگام‌سازی: ' + new Date(state.updatedAt).toLocaleString('fa-IR') + ' — ' + (state.count || 0) + ' فایل' : 'مخزن هنوز همگام نشده است.';
  if (filesBox && state?.files?.length) filesBox.textContent = state.files.join('\n');
}
bind($('#codeRepoSyncBtn'), 'click', async () => {
  const btn = $('#codeRepoSyncBtn');
  if (btn) btn.disabled = true;
  try {
    const count = await window.ShaynCodeRepository?.sync?.();
    await renderCodeRepository();
    notify('مخزن کد شاین با ' + count + ' فایل همگام شد.');
  } catch (e) {
    notify('همگام‌سازی مخزن کد انجام نشد.', true);
  } finally { if (btn) btn.disabled = false; }
});
bind($('#codeRepoListBtn'), 'click', async () => {
  const files = await window.ShaynCodeRepository?.list?.() || [];
  const box = $('#codeRepoFiles');
  if (box) box.textContent = files.length ? files.map(f => f.path).join('\n') : 'مخزن هنوز فایل محلی ندارد.';
});
renderCodeRepository().catch(() => {});

let pendingSelfChange = null;
function renderSelfModify() {
  const status = $('#selfModifyStatus');
  const box = $('#selfModifyProposal');
  const approve = $('#selfModifyApproveBtn');
  if (status) status.textContent = pendingSelfChange
    ? 'پیشنهاد آماده تأیید: ' + pendingSelfChange.path
    : 'آماده؛ هیچ تغییری بدون تأیید فعال نمی‌شود.';
  if (box) box.textContent = pendingSelfChange
    ? pendingSelfChange.reason + ' — ' + pendingSelfChange.path + ' — ایجاد شده در ' + new Date(pendingSelfChange.createdAt).toLocaleString('fa-IR')
    : 'هنوز پیشنهادی ثبت نشده است.';
  if (approve) approve.disabled = !pendingSelfChange;
}
bind($('#selfModifyProposeBtn'), 'click', async () => {
  const path = ($('#selfModifyPath')?.value || '').trim();
  const content = $('#selfModifyContent')?.value || '';
  if (!path || !content.trim()) return notify('مسیر فایل و کد پیشنهادی را وارد کن.', true);
  try {
    pendingSelfChange = await window.ShaynSelfModifier?.requestChange({
      path, content, reason: 'تغییر پیشنهادی توسط موتور اصلاح شاین'
    });
    renderSelfModify();
    notify('تغییر فقط پیشنهاد شد؛ برای اعمال، تأیید مالک لازم است.');
  } catch (e) { notify(e?.message || 'ثبت پیشنهاد انجام نشد.', true); }
});
bind($('#selfModifyApproveBtn'), 'click', async () => {
  if (!pendingSelfChange) return;
  if (!window.confirm('این تغییر کد را بعد از پشتیبان‌گیری فعال کنم؟')) return;
  const btn = $('#selfModifyApproveBtn');
  if (btn) btn.disabled = true;
  try {
    await window.ShaynSelfModifier.approveChange(pendingSelfChange.id);
    notify('تغییر کد فعال شد؛ شاین برای بارگذاری نسخه جدید آماده است.');
    pendingSelfChange = null;
    renderSelfModify();
    setTimeout(() => location.reload(), 350);
  } catch (e) {
    notify(e?.message || 'فعال‌سازی تغییر شکست خورد؛ نسخه سالم حفظ شد.', true);
    renderSelfModify();
  } finally { if (btn) btn.disabled = !pendingSelfChange; }
});
bind($('#selfModifyRollbackBtn'), 'click', async () => {
  if (!window.confirm('آخرین تغییر کد را برگردانم؟')) return;
  const ok = await window.ShaynSelfModifier?.rollbackLastCodeChange?.();
  if (!ok) return notify('نسخه قبلی کد پیدا نشد.', true);
  notify('آخرین تغییر کد برگردانده شد؛ شاین دوباره بارگذاری می‌شود.');
  setTimeout(() => location.reload(), 300);
});
window.addEventListener('shayn:self-change-proposed', renderSelfModify);
renderSelfModify();

function renderRecoveryPanel() {
  const api = window.ShaynRecovery;
  if (!api) return;
  const state = api.getState?.() || {};
  const backups = api.listBackups?.() || [];
  const status = $('#recoveryStatus');
  const list = $('#recoveryBackupList');
  const toggle = $('#recoveryAutoToggle');
  if (toggle) toggle.checked = state.autoRecover !== false;
  if (status) {
    status.textContent = backups.length
      ? 'آخرین پشتیبان: ' + new Date(backups[0].createdAt).toLocaleString('fa-IR') + ' — ' + backups.length + ' نسخه ذخیره شده'
      : 'هنوز پشتیبان سالمی ثبت نشده است.';
  }
  if (list) {
    list.textContent = backups.length
      ? backups.map((b, i) => (i + 1) + '. ' + b.label + ' — ' + new Date(b.createdAt).toLocaleString('fa-IR')).join('\n')
      : 'پشتیبان‌ها: هنوز پشتیبانی ثبت نشده است.';
  }
}

bind($('#recoveryBackupBtn'), 'click', () => {
  const backup = window.ShaynRecovery?.createBackup?.('پشتیبان دستی');
  if (!backup) return notify('پشتیبان‌گیری انجام نشد.', true);
  renderRecoveryPanel();
  notify('پشتیبان سالم شاین ذخیره شد.');
});
bind($('#recoveryRollbackBtn'), 'click', async () => {
  if (!window.confirm('به آخرین پشتیبان سالم برگردم؟')) return;
  const ok = await window.ShaynRecovery?.rollback?.('بازگشت دستی توسط مالک');
  if (!ok) return notify('پشتیبان قابل بازیابی پیدا نشد.', true);
  notify('بازیابی انجام شد؛ شاین در حال بارگذاری مجدد است.');
  setTimeout(() => location.reload(), 250);
});
bind($('#recoveryAutoToggle'), 'change', (event) => {
  window.ShaynRecovery?.setAutoRecover?.(event.target.checked);
  notify(event.target.checked ? 'بازیابی خودکار فعال شد.' : 'بازیابی خودکار خاموش شد.');
});
renderRecoveryPanel();

updatePowerButton();
updateDeviceControlToggle();
updateWakeOnVoiceToggle();
loadKeys();
refreshProxyState();
}

function initShaynDateTime() {
  const el = document.getElementById('shaynDateTime');
  if (!el) return;
  const render = () => {
    const now = new Date();
    try {
      const date = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(now);
      const time = new Intl.DateTimeFormat('fa-IR', {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      }).format(now);
      el.textContent = date + ' | ' + time;
      el.title = 'زمان محلی فعلی دستگاه';
    } catch (_) {
      el.textContent = now.toLocaleString('fa-IR');
    }
  };
  render();
  if (window.__shaynDateTimeTimer) clearInterval(window.__shaynDateTimeTimer);
  window.__shaynDateTimeTimer = setInterval(render, 1000);
}
initShaynDateTime();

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
      renderImageAttachment(attachment.file, attachment.dataUrl, attachment.marked);
      const module = await visionAgentReady;
      visionAgent = module?.visionAgent || visionAgent;
      try {
        const core = await shaynCoreReady;
        const inputCore = interfaceInputCore || await interfaceInputCoreReady;
        const envelope = inputCore?.understand({
          kind: 'image',
          text: 'این تصویر را تحلیل کن.',
          payload: { dataUrl: attachment.dataUrl },
          fileMeta: { name: attachment.file?.name || 'image', type: attachment.file?.type || 'image/*', size: attachment.file?.size || 0 }
        });
        const reply = core && envelope ? await core.execute({ inputEnvelope: envelope, text: envelope.normalizedText, originalText: envelope.originalText }) : null;
        if (reply) renderMessages(typeof reply === 'string' ? reply : JSON.stringify(reply), 'agent');
      } catch (error) {
        notify('تصویر دریافت شد؛ ارسال آن به هسته دوم ناموفق بود: ' + (error?.message || error), true);
      }
    } else if (attachment.isVideo) {
      renderVideoAttachment(attachment.file, URL.createObjectURL(attachment.file), attachment.marked);
      try {
        const core = await shaynCoreReady;
        const inputCore = interfaceInputCore || await interfaceInputCoreReady;
        const envelope = inputCore?.understand({
          kind: 'video',
          text: 'این ویدیو را بررسی و تحلیل کن.',
          fileMeta: { name: attachment.file?.name || 'video', type: attachment.file?.type || 'video/*', size: attachment.file?.size || 0 }
        });
        if (core && envelope) await core.execute({ inputEnvelope: envelope, text: envelope.normalizedText, originalText: envelope.originalText });
      } catch (error) { notify('ویدیو دریافت شد؛ ارسال به هسته دوم ناموفق بود: ' + (error?.message || error), true); }
    } else {
      renderFileAttachment(attachment.file, attachment.marked);
      try {
        const core = await shaynCoreReady;
        const inputCore = interfaceInputCore || await interfaceInputCoreReady;
        const envelope = inputCore?.understand({
          kind: 'file',
          text: 'این فایل را برای تحلیل بررسی کن.',
          fileMeta: { name: attachment.file?.name || 'file', type: attachment.file?.type || 'application/octet-stream', size: attachment.file?.size || 0 }
        });
        if (core && envelope) await core.execute({ inputEnvelope: envelope, text: envelope.normalizedText, originalText: envelope.originalText });
      } catch (error) { notify('فایل دریافت شد؛ ارسال به هسته دوم ناموفق بود: ' + (error?.message || error), true); }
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
bind($('#deviceControlToggle'), 'change', (event) => {
  const enabled = !!event.target.checked;
  setDeviceControlEnabled(enabled);
  notify(enabled ? 'کنترل گوشی شاین روشن شد.' : 'کنترل گوشی شاین کاملاً خاموش شد و عملیات دستگاه متوقف است.');
});
bind($('#wakeOnVoiceToggle'), 'change', (event) => {
  const enabled = !!event.target.checked;
  if (enabled && window.shaynAndroid?.available?.()) {
    const ok = setWakeOnVoiceEnabled(true);
    if (!ok) {
      event.target.checked = false;
      setWakeOnVoiceEnabled(false);
      notify('بیدارباش صوتی فعال نشد؛ اجازه میکروفون را بررسی کن.', true);
      return;
    }
    notify('بیدارباش صوتی روشن شد؛ اگر اندروید اجازه میکروفون خواست، تأییدش کن.');
    return;
  }
  setWakeOnVoiceEnabled(enabled);
  notify(enabled ? 'بیدارباش صوتی شاین روشن شد.' : 'بیدارباش صوتی شاین خاموش شد.');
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
bind($('#voiceBtn'), 'click', toggleVoiceConversation);
bind($('#voiceCallEnd'), 'click', stopVoiceConversation);
bind($('#voiceCallClose'), 'click', stopVoiceConversation);
bind($('#voiceCallMute'), 'click', () => {
  const muted = $('#voiceCallMute')?.getAttribute('aria-pressed') === 'true';
  setVoiceCallMute(!muted);
});

bind($('#cameraBtn'), 'click', async () => {
  const liveKit = await liveKitReady;
  if (liveKit?.isConfigured?.()) {
    try { await startLiveKitVideoConversation(); }
    catch (error) { notify('شروع تماس تصویری ناموفق بود: ' + (error?.message || error), true); }
  } else {
    await startVisionConversation();
  }
});
bind($('#visionMicBtn'), 'click', toggleVisionMic);
bind($('#visionCloseBtn'), 'click', () => liveKitSession ? stopLiveKitVideoConversation() : stopVisionConversation());
bind($('#visionCloseBackdrop'), 'click', () => liveKitSession ? stopLiveKitVideoConversation() : stopVisionConversation());
bind($('#visionStopBtn'), 'click', () => liveKitSession ? stopLiveKitVideoConversation() : stopVisionConversation());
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

updateDeviceControlToggle();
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

  const legacyStepIndex = Number.isInteger(mission.currentStep) ? mission.currentStep : -1;
  const currentStepIndex = Number.isInteger(mission.currentStepIndex) ? mission.currentStepIndex : (legacyStepIndex >= 0 ? legacyStepIndex : steps.findIndex(step => !['completed','done','success'].includes(String(step?.status || '').toLowerCase())));
  const currentStep = (mission.currentStep && typeof mission.currentStep === 'object') ? mission.currentStep : (currentStepIndex >= 0 ? steps[currentStepIndex] : null);
  const testedWays = attempts.length ? attempts.map(a => a.strategy || 'مسیر اصلی').filter(Boolean) : [];
  const missionStatus = String(mission.status || '').toLowerCase();
  const stopped = ['paused','stopped','blocked','cancelled','failed'].includes(missionStatus);
  const stopReason = mission.stopReason || mission.reason || mission.pauseReason || mission.blockReason || mission.error || (stopped ? 'دلیل توقف ثبت نشده است.' : 'ماموریت متوقف نیست.');
  const progressStep = currentStepIndex >= 0 ? ('مرحله ' + (currentStepIndex + 1) + ' از ' + Math.max(steps.length, currentStepIndex + 1)) : (mission.progress ? Number(mission.progress) + '٪ پیشرفت' : 'مرحله هنوز ثبت نشده است.');
  const executionStep = currentStep ? (currentStep.title || currentStep.description || ('مرحله ' + (currentStepIndex + 1))) : (mission.status === 'completed' ? 'تکمیل شده' : 'در انتظار تعیین مرحله');
  const statusText = stopped ? ('متوقف شده — ' + operationStatusLabel(mission.status)) : (missionStatus === 'completed' ? 'در حال ادامه نیست — تکمیل شده' : 'در حال ادامه');
  const testedWaysText = testedWays.length ? testedWays.join('، ') : 'هنوز مسیری ثبت نشده است.';
  const missionLiveBox = '<section class="mission-live-box" aria-label="وضعیت لحظه‌ای مأموریت">' +
    '<div class="mission-live-box__head"><strong>وضعیت مأموریت</strong><span class="mission-live-box__state ' + (stopped ? 'is-stopped' : 'is-running') + '">' + escapeOperationText(statusText) + '</span></div>' +
    '<div class="mission-live-box__grid">' +
    '<div><small>هدف دستور</small><strong>' + escapeOperationText(mission.goal || 'ثبت نشده') + '</strong></div>' +
    '<div><small>در کدوم مرحله هست</small><strong>' + escapeOperationText(progressStep) + '</strong></div>' +
    '<div><small>چه راه‌هایی رو تست</small><strong>' + escapeOperationText(testedWaysText) + '</strong></div>' +
    '<div><small>الان تو کدوم مرحله هست</small><strong>' + escapeOperationText(executionStep) + '</strong></div>' +
    '<div><small>ماموریت متوقف شده یا در حال ادامه هست</small><strong>' + escapeOperationText(statusText) + '</strong></div>' +
    '<div><small>اگر متوقف شده دلیلش چیه</small><strong>' + escapeOperationText(stopReason) + '</strong></div>' +
    '</div></section>';

  return '<div class="operation-detail">' + missionLiveBox +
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
        ? '<div class="operation-bulk-actions"><label class="operation-select-all"><input type="checkbox" id="selectAllMissions"> <span>انتخاب همه</span></label><button type="button" class="operation-bulk-delete" id="deleteSelectedMissions" disabled>پاک کردن همه</button></div><p class="operation-text">برای حذف چند گزارش، تیک آن‌ها را بزن و سپس «پاک کردن همه» را انتخاب کن.</p>'
        : '<p class="operation-text">برای دیدن گزارش کامل هر دستور، روی همان مورد بزن.</p>';
      body.innerHTML = intro + (list.length ? '<div class="operation-list">' + list.map(m =>
        '<div class="operation-list__item" data-mission-id="' + escapeOperationText(m.id) + '">' +
        (kind === 'work' ? '<label class="operation-select"><input type="checkbox" data-mission-select="' + escapeOperationText(m.id) + '" aria-label="انتخاب گزارش"></label>' : '') +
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
bind($('#showDiagnosticWindow'),'click',openDiagnosticWindow);
bind($('#openShaynSelfManagement'),'click',()=>{const m=$('#shaynSelfManagementMenu'),b=$('#openShaynSelfManagement');if(!m||!b)return;const open=m.hidden;m.hidden=!open;b.setAttribute('aria-expanded',String(open));const a=b.querySelector('i');if(a)a.textContent=open?'⌃':'⌄';});
bind($('#openWalletSecurityMenu'),'click',()=>{ const m=$('#walletSecurityMenu'); const b=$('#openWalletSecurityMenu'); if(!m||!b)return; const open=m.hidden; m.hidden=!open; b.setAttribute('aria-expanded',String(open)); const arrow=b.querySelector('i'); if(arrow)arrow.textContent=open?'⌃':'⌄'; });
bind($('#shaynSelfManagementBack'),'click',()=>{ const d=$('#shaynSelfManagementDrawer'); if(!d)return; d.classList.remove('open'); window.setTimeout(()=>{d.hidden=true;},620); });
bind($('#shaynSelfManagementBackdrop'),'click',()=>{ const d=$('#shaynSelfManagementDrawer'); if(!d)return; d.classList.remove('open'); window.setTimeout(()=>{d.hidden=true;},620); });

bind($('#selfModChatSendBtn'),'click',submitSelfModChat);
bind($('#selfModChatInput'),'keydown',(event)=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();submitSelfModChat();}});
renderSelfModChat();
bind($('#diagnosticModalBackdrop'),'click',closeDiagnosticWindow);
bind($('#diagnosticModalClose'),'click',closeDiagnosticWindow);
bind($('#diagnosticClearBtn'),'click',()=>{if(!getDiagnosticReports().length)return notify('گزارشی برای پاک کردن وجود ندارد.');if(!window.confirm('همه گزارش‌های عیب‌یابی پاک شوند؟'))return;clearDiagnosticReports();notify('گزارش‌های عیب‌یابی پاک شدند.');});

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
  const selectAll = event.target.closest('#selectAllMissions');
  if (selectAll) {
    event.stopPropagation();
    document.querySelectorAll('[data-mission-select]').forEach((box) => { box.checked = selectAll.checked; });
    const bulkBtn = $('#deleteSelectedMissions');
    if (bulkBtn) bulkBtn.disabled = !selectAll.checked;
    return;
  }
  const missionSelect = event.target.closest('[data-mission-select]');
  if (missionSelect) {
    event.stopPropagation();
    const boxes = [...document.querySelectorAll('[data-mission-select]')];
    const checked = boxes.filter((box) => box.checked);
    const all = $('#selectAllMissions');
    if (all) all.checked = boxes.length > 0 && checked.length === boxes.length;
    const bulkBtn = $('#deleteSelectedMissions');
    if (bulkBtn) bulkBtn.disabled = checked.length === 0;
    return;
  }
  const bulkDelete = event.target.closest('#deleteSelectedMissions');
  if (bulkDelete) {
    event.stopPropagation();
    const ids = [...document.querySelectorAll('[data-mission-select]:checked')].map((box) => box.dataset.missionSelect).filter(Boolean);
    if (!ids.length) return notify('اول گزارش‌ها را انتخاب کن.', true);
    if (!window.confirm('گزارش‌های انتخاب‌شده حذف شوند؟ این حذف قابل بازگشت نیست.')) return;
    const core = shaynServices?.shaynCore;
    if (!core?.deleteMission) return notify('امکان حذف گزارش فعلاً در دسترس نیست.', true);
    let deleted = 0;
    for (const id of ids) {
      if (await core.deleteMission(id)) deleted++;
    }
    notify(deleted + ' گزارش کار حذف شد.');
    return openOperationsWindow('work');
  }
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
initApiKeyFields();
bind($('#saveOpenaiKey'), 'click', () => saveApiKey('shayn.openai_api_key','openaiApiKey','OpenAI')); bind($('#testOpenaiKey'), 'click', () => testApiKey('openai','OpenAI'));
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
  window.location.assign(url);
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
bind($('#getOpenrouterKey'), 'click', () => window.location.assign('https://openrouter.ai/keys'));
bind($('#saveCloudflareAiKey'), 'click', () => saveApiKey('shayn.cloudflare_ai_api_key','cloudflareAiKey','Cloudflare Workers AI'));
bind($('#getCloudflareAiKey'), 'click', () => window.location.assign('https://dash.cloudflare.com/profile/api-tokens'));
bind($('#saveNvidiaNimKey'), 'click', () => saveApiKey('shayn.nvidia_nim_api_key','nvidiaNimKey','NVIDIA NIM'));
bind($('#getNvidiaNimKey'), 'click', () => window.location.assign('https://build.nvidia.com/explore/discover?modal=api-key'));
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
  const customStorageKey = 'shayn.custom_api_key.' + name.toLowerCase().replace(/[^a-z0-9_-]+/g,'_');
  localStorage.setItem(customStorageKey, key);
  setPersistentApiKey(customStorageKey, key);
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
bind($('#settingsDrawer .settings-drawer__backdrop'), 'click', () => {
  closeSettings();
});
bind($('#settingsDrawer .settings-drawer__panel'), 'click', (event) => {
  event.stopPropagation();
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
hydrateApiKeyFieldsFromVault().catch(() => {});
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

window.shaynReceiveWakeCommand = (command) => {
  const text = String(command || '').trim();
  if (!text) return false;
  return sendMessage(text, { speakReply: true });
};

window.addEventListener('beforeunload', () => { stopVisionConversation(); stopVoiceConversation(); });

window.addEventListener('online', () => { notify('اتصال اینترنت برقرار شد؛ درخواست‌های ذخیره‌شده دوباره اجرا می‌شوند.'); setTimeout(flushOfflineQueue, 500); });
window.addEventListener('offline', () => notify('اتصال اینترنت قطع شد؛ درخواست‌های بعدی در صف آفلاین ذخیره می‌شوند.', true));
if ('serviceWorker' in navigator) { window.addEventListener('load', async () => { try { const registration = await navigator.serviceWorker.register('./sw.js?v=411', { updateViaCache: 'none' }); await registration.update(); } catch (_) {} }); }




// منوهای کشویی تنظیمات: هر گروه فقط محتوای مرتبط خودش را باز می‌کند.
(function setupSettingsDropdowns(){
  const defs=[
    ['#openOperationsDropdown','#operationsMenu'],
    ['#openPersonalizationMenu','#personalizationMenu'],
    ['#openConnectionMenu','#connectionMenu'],
    ['#openLiveKitKeys','#liveKitKeysMenu']
  ];
  defs.forEach(([btnSel,menuSel])=>{
    const b=$(btnSel),m=$(menuSel); if(!b||!m)return;
    bind(b,'click',()=>{
      const open=m.hidden;
      m.hidden=!open;
      b.setAttribute('aria-expanded',String(open));
      const i=b.querySelector('i'); if(i)i.textContent=open?'⌃':'⌄';
    });
  });
})();


/* SHAYN_VOICE_SELF_DIAGNOSTIC_2224 */
async function runShaynVoiceSelfDiagnostic({showInChat=true} = {}) {
  const report = [];
  const add = (label, ok, detail) => report.push((ok ? '✅ ' : '❌ ') + label + ': ' + detail);
  const engine = window.ShaynVoiceEngineCore;
  add('هسته ۱', !!engine, engine ? 'متصل است' : 'در صفحه بارگذاری نشده');

  let status = null;
  try { status = engine?.status?.(); } catch (e) {
    add('وضعیت هسته', false, String(e?.message || e));
  }

  if (status) {
    // کد معیوب زنده را برای پنل «عیب‌یابی» ثبت کن؛ منبع اصلی جزئیات خود موتور Kokoro است.
    try {
      const tts = window.ShaynKokoroWebTTS?.status?.();
      const location = tts?.codeLocation || {};
      const diagnostic = {
        file: location.file || 'js/shaynKokoroWebTTS.js',
        symbol: location.symbol || 'ensureWorker',
        stage: location.stage || tts?.diagnosticStage || 'init',
        error: String(tts?.error || tts?.diagnosticDetails?.error || 'local_tts_not_ready'),
        details: tts?.diagnosticDetails || {}
      };
      window.ShaynVoiceDiagnostic = diagnostic;
    } catch (e) {
      window.ShaynVoiceDiagnostic = {
        file:'js/shaynKokoroWebTTS.js', symbol:'ensureWorker', stage:'diagnostic_read',
        error:String(e?.message || e), details:{}
      };
    }
    add('TTS محلی', !!status.localTTSReady, status.localTTSReady ? 'آماده است' : 'مدل/موتور TTS محلی آماده نیست');
    add('STT محلی', !!status.localSTTReady, status.localSTTReady ? 'آماده است' : 'مدل STT محلی آماده نیست');
    add('اتصال به هسته محلی', !!status.core1Connected, status.core1Connected ? 'فعال' : 'قطع');
    add('شبکه برای هسته صوتی', status.networkAllowed === false, status.networkAllowed === false ? 'مسدود است؛ مسیر صوتی باید محلی باشد' : 'مجاز است');
  }

  const AC = window.AudioContext || window.webkitAudioContext;
  add('AudioContext', !!AC, AC ? 'مرورگر پشتیبانی می‌کند' : 'مرورگر Web Audio را پشتیبانی نمی‌کند');

  const manifestUrl = 'https://ismayelgafgaz1370-hub.github.io/shayn-image-lab/manifest.json';
  const workerUrl = 'https://ismayelgafgaz1370-hub.github.io/shayn-image-lab/tts/kokoro-fa/sherpa-onnx-tts.worker.js';
  const probe = async (label,url) => {
    try {
      const response = await fetch(url, {method:'GET', cache:'no-store'});
      const type = response.headers.get('content-type') || 'نامشخص';
      const size = response.headers.get('content-length') || 'نامشخص';
      const detail = response.ok
        ? 'HTTP ' + response.status + ' | نوع: ' + type + ' | حجم: ' + size + ' | آدرس نهایی: ' + response.url
        : 'HTTP ' + response.status + ' | نوع: ' + type + ' | آدرس: ' + url;
      add(label, response.ok, detail);
      return response.ok;
    } catch (e) {
      add(label, false, 'خطای شبکه/CORS: ' + String(e?.message || e) + ' | آدرس: ' + url);
      return false;
    }
  };
  await probe('فهرست فایل‌های صوتی', manifestUrl);
  await probe('موتور TTS محلی', workerUrl);
  if (status?.tts) {
    add('وضعیت Worker TTS', !!status.tts.ready, status.tts.ready
      ? 'Worker آماده؛ مدل: ' + (status.tts.model || 'نامشخص')
      : 'Worker آماده نیست؛ خطای ثبت‌شده: ' + (status.tts.error || 'بدون جزئیات'));
  }

  let diagnosis = 'مسئله مشخصی در بررسی اولیه پیدا نشد.';
  const failed = report.filter(x => x.startsWith('❌'));
  if (failed.length) {
    diagnosis = failed[0].replace(/^❌\s*/, '');
  } else if (status && !status.localTTSReady) {
    diagnosis = 'TTS محلی هنوز آماده نیست؛ بنابراین پاسخ صوتی تولید نمی‌شود.';
  } else if (status && !status.localSTTReady) {
    diagnosis = 'STT محلی هنوز آماده نیست؛ بنابراین شاین صدای شما را دریافت نمی‌کند.';
  }

  const message = '🔎 عیب‌یابی خودکار صوت شاین\n\n' +
    report.join('\n') +
    '\n\n📌 مشکل فعلی: ' + diagnosis;

  if (showInChat) {
    try { renderMessages(message, 'assistant'); } catch (_) { console.log(message); }
  }
  return { report, diagnosis };
}
window.runShaynVoiceSelfDiagnostic = runShaynVoiceSelfDiagnostic;

// اجرای خودکار عیب‌یابی هنگام باز شدن شاین؛ بدون پخش صدا و بدون درخواست میکروفون.
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    runShaynVoiceSelfDiagnostic({showInChat:true}).catch(error => {
      try { renderMessages('❌ عیب‌یابی صوتی شاین اجرا نشد: ' + String(error?.message || error), 'assistant'); } catch (_) {}
    });
  }, 900);
});
