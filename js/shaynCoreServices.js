// Core #1 owns the local persistent memory circuit.
import { memoryManager } from './memoryManager.js?v=279';
import { shaynMemoryCore, shaynLearningCore } from './shaynMemoryLearningCores.js?v=279';
const shaynMemoryCores = shaynMemoryCore;
const ltm = shaynMemoryCore;
import { learningEngine } from './learningEngine.js?v=170';
import { shaynIndependentSearchCore } from './shaynIndependentSearchCore.js??v=496';
import { shaynLocalImageGeneration, shaynLocalImageCapabilities } from './shaynLocalImageCore.js?v=5';
import { shaynGpuPoolManager } from './shaynGpuPoolManager.js?v=8';
import { interfaceInputCore } from './interfaceInputCore.js?v=467';
import { colloquialUnderstanding } from './colloquialUnderstanding.js?v=467';
import { shaynReasoningCore } from './shaynReasoningCore.js?v=2190';
import { shaynHumanConceptualCore } from './shaynHumanConceptualCore.js?v=2';
import { shaynRhetoricWritingCore } from './shaynRhetoricWritingCore.js?v=1';
import { shaynDeviceToolRegistry } from './shaynDeviceToolRegistry.js?v=2';
import { shaynAndroidBridge } from './shaynAndroidBridge.js?v=1';
import { shaynCapabilityHardeningCore } from './shaynCapabilityHardeningCore.js?v=1';
import { shaynMultilingualCore } from './shaynMultilingualCore.js?v=2';
import { shaynCommerceCore } from './shaynCommerceCore.js?v=1';
import { shaynVoiceEngineCore } from './shaynVoiceEngineCore.js?v=1';
// Shayn Core capability services for Shayn.
// Browser-safe implementations; sensitive external actions always require explicit user approval.
//
// Network policy: Shayn's web/live-data requests are browser-originated. When Shayn is
// opened on a device with a VPN enabled, the browser/VPN network path is used naturally.
// Keep this path direct and uncached; do not route search traffic through a Shayn proxy
// unless the user explicitly enables the Privacy Proxy setting.
const browserNetworkFetch = async (url, options = {}) => {
  const requestOptions = {
    ...options,
    cache: 'no-store',
    credentials: options.credentials || 'omit'
  };
  return fetch(url, requestOptions);
};
const getShaynProxyUrl = () => { try { return String(localStorage.getItem('shayn.proxy_url') || '').trim().replace(/\/$/, ''); } catch (_) { return ''; } };
const getKey = (name) => {
  try {
    const direct = localStorage.getItem(name);
    if (direct && direct.trim()) return direct.trim();
    const short = name.replace(/^shayn\./, '');
    const alt = localStorage.getItem('shayn.api_key.' + short);
    return alt && alt.trim() ? alt.trim() : '';
  } catch (_) { return ''; }
};
const read = (name, fallback) => { try { return JSON.parse(localStorage.getItem(name) || 'null') ?? fallback; } catch { return fallback; } };
const write = (name, value) => localStorage.setItem(name, JSON.stringify(value));
const makeId = (p) => p + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
const stamp = () => new Date().toISOString();
const DEVICE_CONTROL_KEY = 'shayn.device_control_enabled';
function isDeviceControlEnabled() {
  try { return localStorage.getItem(DEVICE_CONTROL_KEY) === '1'; } catch (_) { return false; }
}

export class SelfCheckEngine {
  async run(options = {}) {
    const checks = {
      storage: typeof localStorage !== 'undefined',
      indexedDb: typeof indexedDB !== 'undefined',
      fetch: typeof fetch === 'function',
      offlineCache: 'serviceWorker' in navigator,
      groq: !!(getKey('shayn.groq_api_key') || window.GROQ_API_KEY),
      openai: !!getKey('shayn.openai_api_key'),
      grok: !!getKey('shayn.grok_api_key'),
      webSearch: !!(getKey('shayn.tavily_api_key') || getKey('shayn.web_search_api_key')),
      imageGeneration: !!getKey('shayn.replicate_api_key'),
      localVoiceSTT: !!window.ShaynVoiceEngineCore?.status?.().localSTTReady,
      localVoiceTTS: !!window.ShaynVoiceEngineCore?.status?.().localTTSReady,
      browserSpeechDisabled: true,
      vision: !!navigator.mediaDevices?.getUserMedia,
      geolocation: !!navigator.geolocation,
      androidBridge: typeof window.ShaynAndroid !== 'undefined',
      deviceTools: !!window.ShaynDeviceTools,
      capabilityHardening: !!window.ShaynCapabilityHardeningCore,
      share: !!navigator.share,
      clipboard: !!navigator.clipboard,
      notifications: 'Notification' in window
    };

    const cloud = { checked: false, ok: false, results: [] };
    if (options.testCloud !== false && (checks.groq || checks.openai || checks.grok)) {
      try {
        const { llmRouter } = await import('./llmRouter.js?v=170');
        const result = await llmRouter.healthCheck();
        cloud.checked = true;
        cloud.ok = !!result.ok;
        cloud.results = Array.isArray(result.results) ? result.results : [];
      } catch (error) {
        cloud.checked = true;
        cloud.ok = false;
        cloud.results = [{ provider: 'router', ok: false, category: 'تست موتور ابری اجرا نشد.' }];
      }
    }

    const weights = {
      storage: 8, indexedDb: 8, fetch: 8, offlineCache: 8,
      groq: 7, openai: 7, grok: 7, webSearch: 8, imageGeneration: 6,
      localVoiceSTT: 5, localVoiceTTS: 5, vision: 5, geolocation: 3, androidBridge: 5,
      deviceTools: 4, capabilityHardening: 4, share: 2, clipboard: 2, notifications: 2
    };
    const total = Object.values(weights).reduce((a,b) => a+b, 0);
    const earned = Object.entries(weights).reduce((sum, [name, weight]) => sum + (checks[name] ? weight : 0), 0);
    const score = Math.round((earned / total) * 100);
    const required = ['storage', 'indexedDb', 'fetch'];
    const missingOptional = Object.keys(checks).filter(name => !required.includes(name) && !checks[name]);

    return {
      ok: required.every(name => checks[name]),
      ready: required.every(name => checks[name]),
      score,
      checks,
      cloud,
      missingOptional,
      checkedAt: stamp()
    };
  }
}
export const keylessDeviceTools = shaynDeviceToolRegistry;
export const capabilityHardeningCore = shaynCapabilityHardeningCore;
export const androidBridge = shaynAndroidBridge;
export const multilingualCore = shaynMultilingualCore;
export const commerceCore = shaynCommerceCore;
export const voiceEngineCore = shaynVoiceEngineCore;

export const selfCheckEngine = new SelfCheckEngine();

export class SelfRecoveryEngine {
  async recover(error, context = {}) {
    const message = error?.message || String(error);
    const action = /401|403|api.?key/i.test(message) ? 'credentials' : /network|fetch|timeout|429|5\d\d/i.test(message) ? 'retry' : 'fallback';
    return { recovered: false, action, error: message, context, at: stamp() };
  }
}
export const selfRecoveryEngine = new SelfRecoveryEngine();

export class RetryFallbackEngine {
  async executeWithRetry(fn, attempts = 3, delayMs = 350) {
    let last;
    for (let i = 0; i < Math.max(1, attempts); i++) {
      try { return await fn(i); } catch (e) { last = e; if (i < attempts - 1) await new Promise(r => setTimeout(r, delayMs * (i + 1))); }
    }
    throw last;
  }
  async executeFallback(error, capability) {
    return { success: false, error: error?.message || String(error), capability, fallback: true };
  }
}
export const retryFallbackEngine = new RetryFallbackEngine();

export class PriorityResourceManager {
  constructor() { this.queue = []; this.active = 0; this.limit = 2; }
  setPriority(taskId, priority = 1) { const t = this.queue.find(x => x.id === taskId); if (t) t.priority = priority; this.queue.sort((a,b) => b.priority-a.priority); return !!t; }
  enqueue(task, priority = 1) { const item = { id: task.id || makeId('task'), task, priority, queuedAt: stamp() }; this.queue.push(item); this.queue.sort((a,b)=>b.priority-a.priority); return item.id; }
  getNextTask() { return this.queue.shift() || null; }
  acquireResource() { if (this.active >= this.limit) return false; this.active++; return true; }
  releaseResource() { this.active = Math.max(0, this.active - 1); }
  getQueueStatus() { return { active:this.active, limit:this.limit, queued:this.queue.length, queue:this.queue.map(x=>({id:x.id,priority:x.priority})) }; }
}
export const priorityResourceManager = new PriorityResourceManager();

export class ActivityMonitor {
  constructor() { this.activities = new Map(); }
  startActivity(taskId, data = {}) { const a={taskId,...data,status:data.status||'running',startedAt:data.startedAt||stamp(),updatedAt:stamp()}; this.activities.set(taskId,a); return a; }
  updateActivityStatus(taskId,status,data={}) { const a=this.activities.get(taskId)||{taskId}; Object.assign(a,data,{status,updatedAt:stamp()}); this.activities.set(taskId,a); return a; }
  getActiveActivities() { return [...this.activities.values()].filter(a=>!['completed','failed','cancelled','stopped','blocked'].includes(a.status)); }
  getRecentActivities(limit=20) { return [...this.activities.values()].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,limit); }
  getActivityDetails(taskId) { return this.activities.get(taskId)||null; }
}
export const activityMonitor = new ActivityMonitor();

export class AccessManager {
  constructor() { this.permissions = new Set(read('shayn.permissions', [])); }
  async checkPermission(required=[]) { const missing=required.filter(p=>!this.permissions.has(p)); return {granted:missing.length===0,missing}; }
  grantPermission(permission) { this.permissions.add(permission); write('shayn.permissions',[...this.permissions]); return true; }
  revokePermission(permission) { this.permissions.delete(permission); write('shayn.permissions',[...this.permissions]); return true; }
  getPermissions() { return [...this.permissions]; }
}
export const accessManager = new AccessManager();

export class UserApprovalCenter {
  constructor() {
    const saved = read('shayn.pending_approvals', []);
    this.pending = new Map(Array.isArray(saved) ? saved.filter(x => x?.approvalId).map(x => [x.approvalId, x]) : []);
  }
  _persist() { write('shayn.pending_approvals', [...this.pending.values()]); }
  async requestApproval(request={}) {
    const operation = String(request.operation || request.action || '').toLowerCase();
    const sensitive = !!request.sensitive || /purchase|buy|payment|delete|transfer|send|financial|withdraw|trade|order|reservation|booking|book|reserve|sms|email|call/i.test(operation);
    if (!sensitive) return {granted:true,automatic:true};
    const approvalId=makeId('approval');
    this.pending.set(approvalId,{approvalId,...request,status:'pending',createdAt:stamp()});
    this._persist();
    return {granted:false,pending:true,approvalId,message:'تأیید صریح کاربر برای این عملیات لازم است.'};
  }
  approve(id) {
    const x=this.pending.get(id); if(!x || x.status!=='pending') return false;
    x.status='approved'; x.approvedAt=stamp(); this.pending.set(id,x); this._persist(); return true;
  }
  reject(id) {
    const x=this.pending.get(id); if(!x) return false;
    x.status='rejected'; x.rejectedAt=stamp(); this.pending.delete(id); this._persist(); return true;
  }
  cancel(id) { return this.reject(id); }
  getPendingApprovals() { return [...this.pending.values()].filter(x => x.status==='pending'); }
  getApprovalDetails(id) { return this.pending.get(id)||null; }
}
export const userApprovalCenter = new UserApprovalCenter();

export class EmergencyStop {
  constructor() {
    const saved = read('shayn.emergency_stop', {});
    this.active = !!saved?.active;
    this.reason = saved?.reason || null;
    this.at = saved?.at || null;
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', event => {
        if (event.key !== 'shayn.emergency_stop') return;
        const state = (() => { try { return JSON.parse(event.newValue || '{}'); } catch (_) { return {}; } })();
        this.active = !!state.active;
        this.reason = state.reason || null;
        this.at = state.at || null;
      });
    }
  }
  activateEmergencyStop(reason='User requested stop') {
    this.active=true; this.reason=reason; this.at=stamp();
    write('shayn.emergency_stop',{active:true,reason:this.reason,at:this.at});
    return this.getEmergencyStopStatus();
  }
  releaseEmergencyStop() {
    this.active=false; this.reason=null; this.at=stamp();
    write('shayn.emergency_stop',{active:false,reason:null,at:this.at});
    return true;
  }
  isEmergencyStopped() { return this.active; }
  stopActivity(taskId) { return activityMonitor.updateActivityStatus(taskId,'stopped',{reason:this.reason}); }
  getEmergencyStopStatus() { return {active:this.active,reason:this.reason,at:this.at}; }
}
export const emergencyStop = new EmergencyStop();

export class SecurityGuard {
  constructor(){this.windowStart=Date.now();this.calls=0;this.maxCalls=30;}
  async checkSecurity(request={}) {
    if (emergencyStop.isEmergencyStopped()) return {allowed:false,error:'Emergency Stop is active.'};
    return this.checkRateLimit();
  }
  checkRateLimit() { const now=Date.now(); if(now-this.windowStart>60000){this.windowStart=now;this.calls=0;} this.calls++; return this.calls<=this.maxCalls?{allowed:true}:{allowed:false,error:'Rate limit reached. Try again shortly.'}; }
  checkResourceLimit(){return priorityResourceManager.getQueueStatus();}
  checkRisk(request={}){return {allowed:!(/password|private key|secret/i.test(request.request||'')),risk:'normal'};}
  blockOperation(reason){return {allowed:false,error:reason};}
  getSecurityStatus(){return {rate:this.calls+'/'+this.maxCalls,emergencyStop:emergencyStop.getEmergencyStopStatus()};}
}
export const securityGuard = new SecurityGuard();

async function tavily(query, options={}) {
  const apiKey=getKey('shayn.tavily_api_key')||getKey('shayn.web_search_api_key');
  if(!apiKey) throw new Error('Tavily key unavailable');
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(), options.timeoutMs||15000);
  try {
    const response=await browserNetworkFetch('https://api.tavily.com/search',{signal:controller.signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:apiKey,query,max_results:Math.min(20,options.max_results||20),search_depth:options.search_depth||'advanced',include_answer:true,include_raw_content:false})});
    if(!response.ok) throw new Error('Tavily error '+response.status);
    const data=await response.json();
    return {...data, _provider:'Tavily'};
  } finally { window.clearTimeout(timeout); }
}
async function braveSearch(query, options={}) {
  const apiKey=getKey('shayn.brave_search_api_key');
  if(!apiKey) throw new Error('Brave key unavailable');
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(), options.timeoutMs||15000);
  try {
    const offset=Math.max(0,Math.min(9,Number(options.offset)||0));
    const params=new URLSearchParams({q:query,count:'20',offset:String(offset),safesearch:'moderate'});
    if (options.freshness) params.set('freshness', options.freshness);
    const response=await browserNetworkFetch('https://api.search.brave.com/res/v1/web/search?'+params.toString(),{signal:controller.signal,headers:{Accept:'application/json','X-Subscription-Token':apiKey}});
    if(!response.ok) throw new Error('Brave error '+response.status);
    const data=await response.json();
    return {_provider:'Brave',moreResultsAvailable:!!data.query?.more_results_available,results:(data.web?.results||[]).map(r=>({title:r.title,url:r.url,content:[r.description,r.extra_snippets?.join(' ')].filter(Boolean).join('\n'),score:r.score}))};
  } finally { window.clearTimeout(timeout); }
}
function buildDeepSearchQueries(query, target=20000) {
  const base=String(query||'').trim();
  const variants=[
    base, base+' latest', base+' official', base+' documentation', base+' research',
    base+' news', base+' analysis', base+' report', base+' data', base+' statistics',
    base+' review', base+' comparison', base+' forum', base+' community', base+' github',
    base+' reddit', base+' academic', base+' paper', base+' study', base+' database',
    base+' pdf', base+' dataset', base+' 2026', base+' 2025', base+' فارسی',
    base+' english', base+' deutsch', base+' türkçe', base+' العربية', base+' 中文'
  ];
  const needed=Math.ceil(target/200);
  const out=[];
  for(let i=0;i<needed;i++) out.push(variants[i%variants.length] + (i>=variants.length ? ' '+Math.floor(i/variants.length+1) : ''));
  return out;
}
async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs || 15000);
  try {
    const response = await browserNetworkFetch(url, { ...options, signal: controller.signal, headers: { Accept: 'application/json', ...(options.headers || {}) } });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

async function fetchLiveText(url, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs || 15000);
  try {
    const response = await browserNetworkFetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.text();
  } finally {
    window.clearTimeout(timeout);
  }
}

// Iranian destinations are deliberately kept direct: no Shayn relay/proxy.
// Every non-Iranian web destination is also direct from the browser, so when the
// user's device/browser has a VPN enabled, that request follows the user's VPN path.
// This prevents a relay from replacing the user's VPN exit IP.
function isIranianWebUrl(url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase().replace(/^www\./, '');
    return host === 'ir' || host.endsWith('.ir') || /(?:^|\\.)ir(?:$|\\.)/.test(host);
  } catch (_) {
    return false;
  }
}
async function fetchLiveJson(url, options = {}) {
  const sourceUrl = String(url).replace(/([?&])_shayn_ts=\d+/g, '$1');
  const isNerkhAra = /^https:\/\/nerkhara\.com\//i.test(sourceUrl);
  const target = isNerkhAra ? sourceUrl : sourceUrl + (sourceUrl.includes('?') ? '&' : '?') + '_shayn_ts=' + Date.now();

  try {
    return await fetchJson(target, { ...options, cache: 'no-store', timeoutMs: options.timeoutMs || 9000 });
  } catch (error) {
    // Non-Iranian traffic must never fall back to a third-party relay, because
    // that would make the destination see the relay instead of the user's VPN exit.
    if (!isIranianWebUrl(target)) throw error;

    // Iranian sites may use a relay only as a last-resort CORS compatibility path.
    // The relay itself is contacted by the browser, but the Iranian destination
    // remains outside Shayn's VPN-routing policy.
    let lastError = error;
    const relays = [
      'https://api.allorigins.win/raw?url=',
      'https://api.codetabs.com/v1/proxy?quest=',
      'https://corsproxy.io/?url='
    ];
    for (const relay of relays) {
      try {
        return await fetchJson(relay + encodeURIComponent(target), {
          method: 'GET',
          cache: 'no-store',
          timeoutMs: 9000
        });
      } catch (relayError) {
        lastError = relayError;
      }
    }
    throw lastError || new Error('live_source_unavailable');
  }
}

export class LiveDataRouter {
  constructor() {
    this.cache = new Map();
    this.lastDiagnostics = [];
    this.cryptoIds = { btc: 'bitcoin', eth: 'ethereum', usdt: 'tether', sol: 'solana', pepe: 'pepe' };
    this.fxCodes = { usd: 'USD', eur: 'EUR', gbp: 'GBP', try: 'TRY', chf: 'CHF', jpy: 'JPY', cad: 'CAD', aud: 'AUD' };
  }

  normalize(text) {
    return normalizeShaynCommand(text)
      .replace(/کویین/g, 'کوین')
      .replace(/بیت ?کویین/g, 'بیت کوین');
  }

  parse(text) {
    const value = this.normalize(text);
    const crypto = value.match(/(?:بیت ?کوین|btc|اتریوم|eth|تتر|usdt|سولانا|sol|پپه|pepe|pepecoin)/i);
    if (crypto) {
      const key = /اتریوم|eth/i.test(crypto[0]) ? 'eth' : /تتر|usdt/i.test(crypto[0]) ? 'usdt' : /سولانا|sol/i.test(crypto[0]) ? 'sol' : /پپه|pepe/i.test(crypto[0]) ? 'pepe' : 'btc';
      return { kind: 'crypto', asset: key, label: key === 'btc' ? 'بیت‌کوین' : key === 'eth' ? 'اتریوم'  : key === 'sol' ? 'سولانا' : key === 'pepe' ? 'پپه (PEPE)' : 'تتر' };
    }

    const names = [
      ['usd','دلار'], ['eur','یورو'], ['gbp','پوند'], ['try','لیر'], ['chf','فرانک'], ['jpy','ین'], ['cad','دلار کانادا'], ['aud','دلار استرالیا']
    ];
    const found = names.find(([key, name]) => new RegExp(name + '|\\b' + this.fxCodes[key] + '\\b', 'i').test(value));
    const conversion = value.match(/(?:^|\\s)([0-9]+(?:[.,][0-9]+)?)\\s*(دلار|یورو|پوند|لیر|فرانک|ین|usd|eur|gbp|try|chf|jpy|cad|aud)\\s*(?:به|بهِ|to)\\s*(دلار|یورو|پوند|لیر|فرانک|ین|usd|eur|gbp|try|chf|jpy|cad|aud)/i);
    if (conversion) {
      const aliases = { 'دلار':'usd','یورو':'eur','پوند':'gbp','لیر':'try','فرانک':'chf','ین':'jpy','usd':'usd','eur':'eur','gbp':'gbp','try':'try','chf':'chf','jpy':'jpy','cad':'cad','aud':'aud' };
      return { kind:'fx', amount:Number(conversion[1].replace(',','.')), from:aliases[conversion[2].toLowerCase()], to:aliases[conversion[3].toLowerCase()], label:'تبدیل ارز' };
    }
    if (found) return { kind:'fx', amount:1, from:found[0], to:null, label:names.find(x=>x[0]===found[0])?.[1] || found[0] };
    return null;
  }

  async answer(text) {
    this.lastDiagnostics = [];
    const parsed = this.parse(text);
    if (!parsed) return null;
    const cacheKey = JSON.stringify(parsed);
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.at < 30000) return cached.data;

    let result;
    if (parsed.kind === 'crypto') {
      if (parsed.asset === 'usdt') {
        // USDT/IRT must come from a live Iranian-market quote, not the global USD price.
        // Try multiple public exchange feeds so one unavailable endpoint does not break
        // the live-data capability.
        let rialPrice = NaN;
        let bid = NaN;
        let ask = NaN;
        let source = '';

        // NerkhAra provides a browser-safe, no-key USDT/IRT quote.
        // Use it first so GitHub Pages does not depend on exchange CORS/proxy behavior.
        try {
          let item = null;
          try {
            const data = await fetchLiveJson('https://nerkhara.com/api/v1/latest/usdt.json');
            item = data?.item || null;
          } catch (_) {
            const data = await fetchLiveJson('https://nerkhara.com/api/v1/latest.json');
            item = Array.isArray(data?.items) ? data.items.find(x => x?.id === 'usdt') : null;
          }
          const tomanPrice = Number(item?.price);
          if (Number.isFinite(tomanPrice) && tomanPrice > 0) {
            const change = Number(item?.change_pct);
            result = 'قیمت لحظه‌ای تتر (USDT): ' + Math.round(tomanPrice).toLocaleString('fa-IR') + ' تومان' +
              (Number.isFinite(change) ? '\nتغییر ۲۴ ساعت: ' + change.toFixed(2) + '٪' : '') +
              '\nمنبع داده: NerkhAra' + '\nزمان دریافت: ' + (item?.updated_utc ? new Date(item.updated_utc).toLocaleString('fa-IR') : new Date().toLocaleString('fa-IR'));
          }
        } catch (_) {}

        if (!result) {
        try {
          const data = await fetchLiveJson('https://apiv2.nobitex.ir/v3/orderbook/USDTIRT');
          rialPrice = Number(data?.lastTradePrice);
          bid = Number(data?.bids?.[0]?.[0]);
          ask = Number(data?.asks?.[0]?.[0]);
          if (Number.isFinite(rialPrice) && rialPrice > 0) source = 'نوبیتکس (USDT/IRT)';
        } catch (_) {}

        if (!Number.isFinite(rialPrice) || rialPrice <= 0) {
          try {
            const data = await fetchLiveJson('https://api.wallex.ir/v1/markets');
            const market = data?.result?.symbols?.USDTTMN;
            rialPrice = Number(market?.stats?.lastPrice);
            bid = Number(market?.stats?.bidPrice);
            ask = Number(market?.stats?.askPrice);
            if (Number.isFinite(rialPrice) && rialPrice > 0) source = 'والکس (USDTTMN)';
          } catch (_) {}
        }

        if (!result && (!Number.isFinite(rialPrice) || rialPrice <= 0)) throw new Error('live_usdt_irt_unavailable');
        const tomanPrice = rialPrice >= 100000 ? rialPrice / 10 : rialPrice;
        const bidToman = Number.isFinite(bid) ? (bid >= 100000 ? bid / 10 : bid) : NaN;
        const askToman = Number.isFinite(ask) ? (ask >= 100000 ? ask / 10 : ask) : NaN;
        if (!result) {
          result = 'قیمت لحظه‌ای تتر (USDT): ' + Math.round(tomanPrice).toLocaleString('fa-IR') + ' تومان' +
            (Number.isFinite(bidToman) && Number.isFinite(askToman) ? '\nبهترین خرید/فروش بازار: ' + Math.round(bidToman).toLocaleString('fa-IR') + ' / ' + Math.round(askToman).toLocaleString('fa-IR') + ' تومان' : '') +
            '\nمنبع داده: ' + source + '\nزمان دریافت: ' + new Date().toLocaleString('fa-IR');
        }
        }
      } else {
        // Browser-safe live crypto quote from NerkhAra; CoinGecko remains fallback.
        try {
          let item = null;
          try {
            const data = await fetchLiveJson('https://nerkhara.com/api/v1/latest/' + encodeURIComponent(parsed.asset) + '.json');
            item = data?.item || null;
          } catch (_) {
            const data = await fetchLiveJson('https://nerkhara.com/api/v1/latest.json');
            item = Array.isArray(data?.items) ? data.items.find(x => x?.id === parsed.asset) : null;
          }
          const quote = Number(item?.price);
          if (Number.isFinite(quote) && quote > 0) {
            const change = Number(item?.change_pct);
            result = 'قیمت لحظه‌ای ' + parsed.label + ': ' + quote.toLocaleString('en-US', { maximumFractionDigits: 8 }) + ' تتر' +
              (Number.isFinite(change) ? '؛ تغییر ۲۴ ساعت: ' + change.toFixed(2) + '٪' : '') +
              '\\nمنبع داده: NerkhAra\\nزمان دریافت: ' + (item?.updated_utc ? new Date(item.updated_utc).toLocaleString('fa-IR') : new Date().toLocaleString('fa-IR'));
          }
        } catch (_) {}
        if (!result) {
          const id = this.cryptoIds[parsed.asset];
          const data = await fetchJson('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(id) + '&vs_currencies=usd&include_24hr_change=true');
          const quote = data?.[id]?.usd;
          if (!Number.isFinite(Number(quote))) throw new Error('live_crypto_unavailable');
          const change = Number(data[id].usd_24h_change);
          result = 'قیمت لحظه‌ای ' + parsed.label + ': ' + Number(quote).toLocaleString('en-US', { maximumFractionDigits: 8 }) + ' دلار آمریکا' +
            (Number.isFinite(change) ? '؛ تغییر ۲۴ ساعت: ' + change.toFixed(2) + '٪' : '') + '.\\nمنبع داده: CoinGecko\\nزمان دریافت: ' + new Date().toLocaleString('fa-IR');
        }
      }
    } else {
      const base = this.fxCodes[parsed.from];
      const target = parsed.to ? this.fxCodes[parsed.to] : null;

      // For standalone Iranian currency questions such as «دلار چنده»، use a
      // Tehran free-market quote in toman. Global FX rates are only a fallback
      // because they do not represent Iran's free-market price.
      if (!target && ['usd','eur','gbp','try','chf','jpy','cad','aud'].includes(parsed.from)) {
        let item = null;
        let sourceName = '';
        let lastLiveError = null;

        // USD: use the stable public Iran Market JSON first.
        if (parsed.from === 'usd') {
          try {
            const response = await fetchLiveJson('https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/popular.json');
            const marketItem = Array.isArray(response?.data)
              ? response.data.find(x => x?.symbol === 'USD_IRR_FREE')
              : null;
            if (marketItem) {
              item = {
                id: 'usd',
                name: { fa: marketItem.name_fa || 'دلار آمریکا (بازار آزاد)' },
                price: marketItem.price,
                change_pct: marketItem.change_pct,
                updated_utc: marketItem.timestamp || marketItem.checked_at
              };
              sourceName = 'Iran Market Data';
          this.lastDiagnostics.push({source:'Iran Market Data',status:'success'});
            }
          } catch (error) {
            lastLiveError = error;
            this.lastDiagnostics.push({source:'Iran Market Data',status:'failed',error:error?.message||String(error)});
            console.warn('Iran Market USD source failed:', error?.message || error);
          }
        }

        // NerkhAra remains the primary independent fallback.
        if (!item) {
          try {
            const data = await fetchLiveJson('https://nerkhara.com/api/v1/latest/' + encodeURIComponent(parsed.from) + '.json');
            item = data?.item || null;
            if (item) { sourceName = 'NerkhAra (بازار آزاد تهران)'; this.lastDiagnostics.push({source:'NerkhAra single-rate',status:'success'}); }
          } catch (error) {
            lastLiveError = error;
            this.lastDiagnostics.push({source:'NerkhAra single-rate',status:'failed',error:error?.message||String(error)});
            console.warn('NerkhAra single-rate source failed:', error?.message || error);
          }
        }

        if (!item) {
          try {
            const data = await fetchLiveJson('https://nerkhara.com/api/v1/latest.json');
            item = Array.isArray(data?.items) ? data.items.find(x => x?.id === parsed.from) : null;
            if (item) { sourceName = 'NerkhAra (بازار آزاد تهران)'; this.lastDiagnostics.push({source:'NerkhAra latest',status:'success'}); }
          } catch (error) {
            lastLiveError = error;
            this.lastDiagnostics.push({source:'NerkhAra latest',status:'failed',error:error?.message||String(error)});
            console.warn('NerkhAra latest source failed:', error?.message || error);
          }
        }

        if (!item && parsed.from === 'usd') {
          try {
            const rates = await fetchLiveJson('https://nerkhara.com/rates.json');
            item = rates?.items?.find(x => x?.id === 'usd') || rates?.usd || null;
            if (item) { sourceName = 'NerkhAra (بازار آزاد تهران)'; this.lastDiagnostics.push({source:'NerkhAra rates',status:'success'}); }
          } catch (error) {
            lastLiveError = error;
            this.lastDiagnostics.push({source:'NerkhAra rates',status:'failed',error:error?.message||String(error)});
            console.warn('NerkhAra rates source failed:', error?.message || error);
          }
        }

        // Browser-safe no-key fallback through Jina Reader. This reads the public
        // market page when direct API/JSON endpoints are blocked by CORS or GitHub Pages.
        if (!item && parsed.from === 'usd') {
          const pageSources = [
            ['NerkhZan page via Jina', 'https://r.jina.ai/https://nerkhzan.ir/symbol/usd-irt'],
            ['TGJU page via Jina', 'https://r.jina.ai/https://www.tgju.org/currency']
          ];
          for (const [name, url] of pageSources) {
            try {
              const text = await fetchLiveText(url, { method: 'GET', cache: 'no-store', timeoutMs: 12000 });
              const matches = text.match(/(?:دلار آزاد|دلار)[^\d]{0,80}([0-9]{2,3}(?:[٬,،][0-9]{3})+|[0-9]{5,})/i) ||
                text.match(/([0-9]{2,3}(?:[٬,،][0-9]{3})+|[0-9]{5,})\s*تومان[^\n]{0,40}دلار/i);
              if (matches) {
                const normalized = String(matches[1]).replace(/[٬,،]/g, '');
                const parsedPrice = Number(normalized);
                if (Number.isFinite(parsedPrice) && parsedPrice > 10000) {
                  item = {
                    id: 'usd',
                    name: { fa: 'دلار آمریکا (بازار آزاد)' },
                    price: parsedPrice,
                    change_pct: null,
                    updated_utc: new Date().toISOString()
                  };
                  sourceName = name;
                  this.lastDiagnostics.push({source:name,status:'success'});
                  break;
                }
              }
              this.lastDiagnostics.push({source:name,status:'failed',error:'price_not_found'});
            } catch (error) {
              lastLiveError = error;
              this.lastDiagnostics.push({source:name,status:'failed',error:error?.message || String(error)});
            }
          }
        }

        // Extra keyless USD fallbacks. These are static/public JSON feeds and are
  // only used when the primary Iranian market feeds are unreachable.
  if (!item && parsed.from === 'usd') {
    const usdFallbacks = [
      ['Iran Market Data CDN','https://cdn.jsdelivr.net/gh/iran-market/iran-market.github.io@main/data/popular.json'],
      ['Tabloo CDN','https://cdn.jsdelivr.net/gh/hidevs/tabloo@main/data/popular.json']
    ];
    for (const [name,url] of usdFallbacks) {
      try {
        const data = await fetchLiveJson(url);
        const marketItem = Array.isArray(data?.data)
          ? data.data.find(x=>x?.symbol==='USD_IRR_FREE')
          : null;
        if (marketItem) {
          item = {
            id:'usd',
            name:{fa:marketItem.name_fa||'دلار آمریکا (بازار آزاد)'},
            price:marketItem.price,
            change_pct:marketItem.change_pct,
            updated_utc:marketItem.timestamp||marketItem.checked_at
          };
          sourceName = name;
          break;
        }
      } catch (error) {
        lastLiveError = error;
        this.lastDiagnostics.push({source:name,status:'failed',error:error?.message||String(error)});
        console.warn(name+' USD source failed:',error?.message||error);
      }
    }
  }

        // Last-resort live search: after direct feeds fail, search up to 100 public web sources
        // before declaring the dollar price unavailable. Do not stop after the first failed source.
        if (!item && parsed.from === 'usd') {
          try {
            const webData = await webSearchEngine.search('قیمت لحظه‌ای دلار بازار آزاد ایران امروز', {
              max_results: 100,
              deepSearch: true,
              cacheTtlMs: 0
            });
            const candidates = Array.isArray(webData?.results) ? webData.results : [];
            const priceCandidates = [];
            for (const row of candidates) {
              const haystack = String((row?.title || '') + ' ' + (row?.content || ''));
              const matches = haystack.match(/(?:دلار(?:\s+آزاد)?|USD)[^0-9]{0,100}([0-9]{2,3}(?:[٬,،][0-9]{3})+|[0-9]{5,})/i);
              if (!matches) continue;
              const n = Number(String(matches[1]).replace(/[٬,،]/g, ''));
              if (Number.isFinite(n) && n >= 100000 && n <= 1000000) {
                priceCandidates.push({ price: n, row });
              }
            }
            if (priceCandidates.length) {
              const medianValues = priceCandidates.map(x => x.price).sort((a,b) => a-b);
              const median = medianValues[Math.floor(medianValues.length / 2)];
              item = {
                id: 'usd',
                name: { fa: 'دلار آمریکا (بازار آزاد)' },
                price: median,
                change_pct: null,
                updated_utc: new Date().toISOString()
              };
              sourceName = 'جست‌وجوی وب (' + candidates.length + ' منبع بررسی شد)';
              this.lastDiagnostics.push({
                source: 'جست‌وجوی وب تا ۱۰۰ منبع',
                status: 'success',
                sourcesChecked: candidates.length,
                usableQuotes: priceCandidates.length
              });
            } else {
              this.lastDiagnostics.push({
                source: 'جست‌وجوی وب تا ۱۰۰ منبع',
                status: 'failed',
                sourcesChecked: candidates.length,
                error: 'قیمت معتبر در نتایج پیدا نشد'
              });
            }
          } catch (error) {
            lastLiveError = error;
            this.lastDiagnostics.push({
              source: 'جست‌وجوی وب تا ۱۰۰ منبع',
              status: 'failed',
              error: error?.message || String(error)
            });
          }
        }

  const price = Number(item?.price);
        if (!Number.isFinite(price) || price <= 0) {
          throw lastLiveError || new Error('live_price_missing');
        }

        const label = item?.name?.fa || parsed.label || base;
        const change = Number(item?.change_pct);
        result = 'قیمت لحظه‌ای ' + label + ': ' + Math.round(price).toLocaleString('fa-IR') + ' تومان' +
          (Number.isFinite(change) ? '\nتغییر ۲۴ ساعت: ' + change.toFixed(2) + '٪' : '') +
          '\nزمان دریافت: ' + (item?.updated_utc ? new Date(item.updated_utc).toLocaleString('fa-IR') : new Date().toLocaleString('fa-IR')) +
          '\nمنبع داده: ' + sourceName;
      } else if (target && base === target) {
        result = parsed.amount + ' ' + base + ' = ' + parsed.amount + ' ' + target;
      } else {
        const url = 'https://api.frankfurter.dev/v2/rates?base=' + encodeURIComponent(base) + (target ? '&quotes=' + encodeURIComponent(target) : '');
        const data = await fetchJson(url);
        const rates = data?.rates || {};
        if (target) {
          const rate = Number(rates[target]);
          if (!Number.isFinite(rate)) throw new Error('live_fx_unavailable');
          const converted = parsed.amount * rate;
          result = parsed.amount.toLocaleString('en-US') + ' ' + base + ' = ' + converted.toLocaleString('en-US', { maximumFractionDigits: 6 }) + ' ' + target +
            '.\nنرخ مرجع: ' + rate + '\nتاریخ داده: ' + (data.date || 'نامشخص') + '\nمنبع داده: Frankfurter';
        } else {
          throw new Error('live_fx_unavailable');
        }
      }
    }
    const output = { text: result, source: parsed.kind === 'crypto' ? 'CoinGecko' : 'Frankfurter', fetchedAt: stamp() };
    this.cache.set(cacheKey, { data: output.text, at: Date.now() });
    return output.text;
  }
}
export const liveDataRouter = new LiveDataRouter();

export class ExchangeDirectory {
  constructor() {
    this.cache = null;
    this.cacheAt = 0;
    this.fallback = [
      ['binance','Binance'],['coinbase','Coinbase'],['okx','OKX'],['bybit','Bybit'],['kraken','Kraken'],
      ['gate','Gate.io'],['mexc','MEXC'],['bitget','Bitget'],['kucoin','KuCoin'],['htx','HTX'],
      ['crypto.com','Crypto.com'],['upbit','Upbit'],['bitstamp','Bitstamp'],['gemini','Gemini'],['bitfinex','Bitfinex'],
      ['bitmart','BitMart'],['pionex','Pionex'],['coinex','CoinEx'],['lbank','LBank'],['whitebit','WhiteBIT'],
      ['bingx','BingX'],['bitunix','Bitunix'],['deepcoin','Deepcoin'],['blofin','BloFin'],['phemex','Phemex'],
      ['bitrue','Bitrue'],['poloniex','Poloniex'],['bitso','Bitso'],['bithumb','Bithumb'],['korbit','Korbit'],
      ['coincheck','Coincheck'],['bitflyer','bitFlyer'],['bitopro','BitoPro'],['indodax','Indodax'],['luno','Luno'],
      ['wazirx','WazirX'],['ndax','NDAX'],['btcmarkets','BTC Markets'],['coinmetro','Coinmetro'],['ascendex','AscendEX']
    ];
  }
  async list() {
    if (this.cache && Date.now() - this.cacheAt < 300000) return this.cache;
    try {
      const data = await fetchJson('https://api.coingecko.com/api/v3/exchanges?per_page=250&page=1');
      const rows = Array.isArray(data) ? data.filter(x => x && x.id && x.name).map(x => ({ id:x.id, name:x.name, url:x.url || '', trustScore:x.trust_score ?? null, volume24hUsd:x.trade_volume_24h_btc ? Number(x.trade_volume_24h_btc) : null })) : [];
      if (rows.length) { this.cache = rows; this.cacheAt = Date.now(); return rows; }
    } catch (error) { console.warn('Exchange directory live source failed:', error?.message || error); }
    const rows = this.fallback.map(([id,name]) => ({id,name,url:'',trustScore:null,volume24hUsd:null}));
    this.cache = rows; this.cacheAt = Date.now(); return rows;
  }
  async search(query = '') {
    const rows = await this.list();
    const q = normalizeShaynCommand(query);
    if (!q || /(?:همه|تمام|لیست|فهرست)/i.test(q)) return rows;
    return rows.filter(x => (x.name + ' ' + x.id).toLocaleLowerCase().includes(q.toLocaleLowerCase()));
  }
  async answer(query = '') {
    const rows = await this.search(query);
    const shown = rows.slice(0, 60);
    const suffix = rows.length > shown.length ? '\\n... و ' + (rows.length - shown.length) + ' صرافی دیگر در فهرست زنده.' : '';
    return 'صرافی‌های قابل شناسایی شاین (' + rows.length + ' مورد):\\n' + shown.map((x,i) => (i+1) + '. ' + x.name + (x.url ? ' — ' + x.url : '')).join('\\n') + suffix + '\\n\\nاین فهرست برای شناسایی و مقایسه است؛ اتصال حساب، API Key و معامله واقعی باید جداگانه و با تأیید تو انجام شود.';
  }
}
export const exchangeDirectory = new ExchangeDirectory();


function isNewsSearchQuery(query=''){ return /(?:آخرین|جدیدترین|اخبار|خبرهای|خبر|چه خبر|latest|breaking|news|technology news|tech news|today)/i.test(String(query||'')); }
function unwrapSearchUrl(url=''){ let value=String(url||'').trim(); try { const u=new URL(value); const encoded=u.searchParams.get('u'); if(encoded){ let raw=encoded; if(/^a1/i.test(raw)) raw=raw.slice(2); try { const decoded=atob(raw.replace(/-/g,'+').replace(/_/g,'/')); if(/^https?:\/\//i.test(decoded)) return decoded; } catch(_) {} try { const decoded=decodeURIComponent(raw); if(/^https?:\/\//i.test(decoded)) return decoded; } catch(_) {} } } catch(_) {} return value; }
function isLikelyNewsArticle(row={}){
  const url=unwrapSearchUrl(row.url||'').toLowerCase();
  const title=String(row.title||'').replace(/\s+/g,' ').trim().toLowerCase();
  if(!/^https?:\/\//i.test(url)) return false;
  if(/(?:\/search(?:\/|\?|$)|\/category(?:\/|\?|$)|\/tag(?:\/|\?|$)|\/topic(?:\/|\?|$)|\/topics(?:\/|\?|$)|\/author(?:\/|\?|$)|\/page\/\d+|[?&](?:q|s|search)=)/i.test(url)) return false;
  if(/^(?:latest|latest news|technology news|tech news|اخبار تکنولوژی|آخرین اخبار تکنولوژی|اخبار فناوری|آخرین اخبار فناوری)$/i.test(title)) return false;
  return true;
}
async function fetchNewsArticle(row){
  const url=unwrapSearchUrl(row.url||'');
  if(!isLikelyNewsArticle({...row,url})) return null;
  try {
    const payload=await fetchLiveText('https://r.jina.ai/'+url,{method:'GET',cache:'no-store',timeoutMs:10000});
    const text=String(payload||'').replace(/\r/g,'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
    if(text.length<500) return null;
    const navigationHints=(text.match(/(?:home|menu|login|sign in|subscribe|latest news|category|topics)/gi)||[]).length;
    if(navigationHints>35 && text.length<2500) return null;
    return {...row,url,content:text.slice(0,12000),articleFetched:true,articleLength:text.length};
  } catch(_) { return null; }
}
async function enrichNewsResults(results){
  const candidates=(results||[]).filter(isLikelyNewsArticle).slice(0,18);
  const fetched=await Promise.all(candidates.map(fetchNewsArticle));
  return fetched.filter(Boolean);
}
function newsScore(row,query=''){
  const text=(String(row?.title||'')+' '+String(row?.content||'')+' '+unwrapSearchUrl(row?.url||'')).toLowerCase();
  let score=0; const q=String(query||'').toLowerCase();
  for(const t of q.split(/\s+/).filter(x=>x.length>2)) if(text.includes(t)) score+=2;
  if(row?.articleFetched) score+=8;
  if((row?.articleLength||0)>2000) score+=3;
  if(/reuters|apnews|bbc|theguardian|techcrunch|theverge|wired|arstechnica|axios|bloomberg|cnbc|engadget|tomshardware|venturebeat|openai\.com|blog\.google/i.test(text)) score+=4;
  if(/pokemon|fandom|bulbapedia|knuckle/i.test(text)) score-=12;
  if(/bing\.com\/ck\/a|search\?/i.test(String(row?.url||''))) score-=3;
  return score;
}
function rankNews(results,query=''){
  const out=[]; const seen=new Set();
  for(const row of [...(results||[])].map(x=>({...x,url:unwrapSearchUrl(x.url||''),_score:newsScore(x,query)}))
    .filter(x=>x._score>0 && x.articleFetched)
    .sort((a,b)=>b._score-a._score)){
    const key=(String(row.url||'')+'|'+String(row.title||'')).toLowerCase().replace(/\W+/g,' ');
    const titleKey=String(row.title||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(seen.has(key)||out.some(x=>String(x.title||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()===titleKey)) continue;
    seen.add(key); out.push(row); if(out.length>=6) break;
  }
  return out;
}
function fallbackNewsSummary(results){
  const items=(results||[]).slice(0,5).map(r=>({title:String(r.title||'خبر بدون عنوان').replace(/\s+/g,' ').trim(),summary:String(r.content||r.description||'').replace(/(?:read more|continue reading|subscribe now|sign up now|داستان کامل.*?(?:بخوانید|بخوان|ببینید)|مشاهده.*?منبع).*$/i,'').replace(/[#*_`]+/g,'').replace(/\s+/g,' ').trim().slice(0,420),source:String(r.source||r.domain||'منبع خبری'),url:String(r.url||''),publishedAt:r.publishedAt||r.date||null,imageUrl:String(r.imageUrl||r.image||'')}));
  return {items,summary:'خبرهای بالا مهم‌ترین محورهای مرتبطی هستند که در منابع بررسی‌شده دیده شدند.'};
}
export async function summarizeNews(query,results){
  if(!results.length) return {items:[],summary:'خبر مرتبط و قابل اتکایی پیدا نکردم.'};
  const evidence=results.slice(0,8).map((r,i)=>'['+(i+1)+'] عنوان: '+(r.title||'')+'\nمنبع: '+(r.source||r.domain||'نامشخص')+'\nتاریخ: '+(r.publishedAt||r.date||'نامشخص')+'\nمتن: '+String(r.content||r.description||'').slice(0,3000)).join('\n\n');
  const prompt='تو دبیر سرویس اخبار شاین هستی. برای درخواست «'+query+'» فقط بر اساس شواهد زیر یک بولتن خبری فارسی بساز. خروجی فقط JSON معتبر با ساختار {"items":[{"sourceIndex":1,"title":"تیتر فارسی","summary":"خلاصه فارسی دقیق در ۱ تا ۳ جمله"}],"summary":"جمع‌بندی کوتاه و تحلیلی فارسی"}. حداکثر ۵ خبر مرتبط و غیرتکراری انتخاب کن. تیترها و خلاصه‌ها باید فارسی روان باشند؛ نام رسمی شرکت‌ها و محصولات را می‌توان لاتین نگه داشت. هیچ خبر، عدد، نقل‌قول یا ادعایی نساز. متن خام انگلیسی را کپی نکن. جمع‌بندی باید از روندهای مشترک خبرها بگوید، نه نظر بی‌پایه. فقط JSON، بدون Markdown و توضیح اضافه.\n\n'+evidence;
  try {
    const raw=String(await groq(prompt)||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    const parsed=JSON.parse(raw);
    const items=Array.isArray(parsed.items)?parsed.items.slice(0,5).map((item,i)=>{const sourceIndex=Math.max(1,Math.min(results.length,Number(item.sourceIndex||item.index||i+1)));const r=results[sourceIndex-1]||results[i]||{};return {title:String(item.title||r.title||'خبر بدون عنوان').replace(/^[#*\s]+/,'').replace(/[#*`]+/g,'').replace(/\s+/g,' ').trim().slice(0,180),summary:String(item.summary||'').replace(/(?:read more|continue reading|subscribe now|sign up now|داستان کامل.*?(?:بخوانید|بخوان|ببینید)|مشاهده.*?منبع).*$/i,'').replace(/[#*_`]+/g,'').replace(/\s+/g,' ').trim().slice(0,420),source:String(r.source||r.domain||'منبع خبری'),url:String(r.url||''),publishedAt:r.publishedAt||r.date||null,imageUrl:String(r.imageUrl||r.image||'')};}).filter(item=>item.title&&item.summary):[];
    if(items.length) return {items,summary:String(parsed.summary||'').trim()||'این خبرها مهم‌ترین روندهای مرتبط در منابع بررسی‌شده را نشان می‌دهند.'};
  } catch(error) { console.warn('News digest synthesis failed; using source summaries.',error?.message||error); }
  return fallbackNewsSummary(results);
}
async function enrichSearchResultPages(results, limit = 6) {
  const candidates = (results || []).filter(row => {
    const url = unwrapSearchUrl(row?.url || '');
    return /^https:\/\//i.test(url) && String(row?.content || '').trim().length < 500;
  }).slice(0, Math.max(1, Math.min(8, limit)));
  const fetched = await Promise.all(candidates.map(async row => {
    const url = unwrapSearchUrl(row.url || '');
    try {
      const page = await fetchLiveText('https://r.jina.ai/' + url, {
        method: 'GET', cache: 'no-store', timeoutMs: 10000
      });
      const content = String(page || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      if (content.length < 180) return row;
      return { ...row, url, content: content.slice(0, 5200), articleFetched: true };
    } catch (_) { return row; }
  }));
  const byUrl = new Map(fetched.map(row => [String(row.url || '').toLowerCase(), row]));
  return (results || []).map(row => byUrl.get(String(row.url || '').toLowerCase()) || row);
}

function sanitizeNewsSummary(value) {
  let text = String(value ?? '').replace(/\r/g, ' ').replace(/\n+/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
  // Prevent a model/source glitch from turning one repeated word into a very long answer.
  text = text.replace(/(^|[\s،؛:()«»“”"'—-])([^\s،؛:()«»“”"'—-]{2,})(?=[\s،؛:()«»“”"'—-]+\\2(?=[\s،؛:()«»“”"'—-]))/giu, '$1$2');
  // Collapse direct consecutive repetitions such as «مأموریت مأموریت مأموریت».
  text = text.replace(/(^|[\s،؛:()«»“”"'—-])([^\s،؛:()«»“”"'—-]{2,})(?:[\s،؛:()«»“”"'—-]+\2){2,}(?=\s|[،؛.!؟:()«»“”"'—-]|$)/giu, '$1$2');
  return text.replace(/\s{2,}/g, ' ').trim().slice(0, 1800);
}

function sanitizeShaynText(value) {
  let text = String(value ?? '').replace(/\r/g, '').trim();
  // Remove leaked Shayn UI blocks that can enter prompts when a page's visible DOM
  // is copied back into the conversation. Keep the actual user question intact.
  const uiStart = /(?:آواتار\s+شاین|تنها\s+درگاه\s+کاربر|هسته\s+شماره\s+یک|مرکز\s+تصمیم\s+و\s+هماهنگی|هسته\s+مترجم\s*←\s*هسته\s+شماره\s+یک)/i;
  const marker = text.search(uiStart);
  if (marker >= 0) text = text.slice(0, marker).trim();
  text = text
    .replace(/(?:\*{2,}|_{2,})\s*(?:آواتار\s+شاین|هسته\s+مترجم|تنها\s+درگاه\s+کاربر)[\s\S]*$/i, '')
    .replace(/(?:آواتار\s+شاین|هسته\s+مترجم|هسته\s+شماره\s+یک|مدل\s+ابری|Agent)\s*←[\s\S]*$/i, '')
    .trim();
  return text;
}

function repairShaynMath(value) {
  let text = String(value ?? '');
  // Repair encoded brackets and common asterisk-subscript corruption in TeX.
  text = text
    .replace(/&amp;#91;|&#91;/gi, '[').replace(/&amp;#93;|&#93;/gi, ']')
    .replace(/\\&#91;/g, '\\[').replace(/\\&#93;/g, '\\]')
    .replace(/([A-Za-z])\s*\*\s*\{/g, '$1_{')
    .replace(/(\\(?:sum|prod|int))\s*\*\s*\{/g, '$1_{')
    .replace(/([A-Za-z])\s*\*\s*([A-Za-z])/g, '$1_$2')
    .replace(/T\s*\*\{?\\!H\}?/g, 'T_H')
    .replace(/\\Psi\\rangle\{([^}]+)\}/g, '\\Psi_{$1}');
  return text;
}
function isIncompleteShaynOutput(value) {
  const text = String(value ?? '').trim();
  if (!text || text.length < 20) return true;
  if (/(?:\\|\*|_|=|\+|-|\/|\(|\[|\{|:|;|,|\||\$|`)$/.test(text)) return true;
  if (/(?:\*\*|__|#{1,6}\s*$|\|\s*$)/.test(text)) return true;
  const openSquare = (text.match(/\\\[/g)||[]).length, closeSquare = (text.match(/\\\]/g)||[]).length;
  if (openSquare !== closeSquare) return true;
  const dollars = (text.match(/(?<!\\)\$/g)||[]).length;
  if (dollars % 2) return true;
  const openBrace = (text.match(/\{/g)||[]).length, closeBrace = (text.match(/\}/g)||[]).length;
  if (openBrace !== closeBrace) return true;
  if (/(?:و|که|اگر|اما|بنابراین|در نتیجه|زیرا|برای|از|به|با|در|این|آن|می|است|هست|شود|باشد|پس|همچنین)\s*$/.test(text)) return true;
  return false;
}

function sanitizeGeneratedShaynText(value) {
  let text = repairShaynMath(String(value ?? '').replace(/\r/g, '').trim());
  // UI labels and architecture dumps are not assistant-answer content.
  const marker = text.search(/(?:آواتار\s+شاین|تنها\s+درگاه\s+کاربر|هسته\s+شماره\s+یک|مرکز\s+تصمیم\s+و\s+هماهنگی|هسته\s+مترجم\s*←\s*هسته\s+شماره\s+یک|فارسی\s*English\s*Türkçe|استاندارد\s*بزرگ\s*کوچک|کاربرهسته\s+مترجم)/i);
  if (marker >= 0) text = text.slice(0, marker).trim();
  // Repair a common Persian generation glitch where the progressive prefix «می» is duplicated
  // around an already-prefixed verb (e.g. «می می خوای» → «می‌خوای»).
  // Normalize duplicated/incorrect Persian progressive prefix forms generated by local/cloud models.
  text = text
    .replace(/می\s+می(?:‌|\s)*([آ-ی])/gu, 'می‌$1')
    .replace(/می(?:‌|\s)+([آ-ی])/gu, 'می‌$1')
    .replace(/\bمی(?=[آ-ی])/gu, 'می‌');
  text = text.replace(/[ \t]*\|[ \t]*$/, '').replace(/(?:\n\s*){3,}/g, '\n\n');
  return text.trim();
}
function fallbackSearchSummary(query, results, fallback = '') {
  const usable = (results || []).map(row => {
    let body = String(row?.content || '').replace(/\s+/g, ' ').trim();
    const title = String(row?.title || '').replace(/\s+/g, ' ').trim();
    if (title && body.toLowerCase().startsWith(title.toLowerCase())) body = body.slice(title.length).trim();
    return body;
  }).filter(body => body.length >= 100).slice(0, 3);
  const supplied = String(fallback || '').replace(/\s+/g, ' ').trim();
  if (supplied.length >= 80 && !/^(?:نتایج جست.?وجو|اطلاعات جست.?وجو)/i.test(supplied)) return supplied.slice(0, 900);
  if (usable.length) return 'بر اساس متن صفحات پیدا‌شده: ' + usable.map(x => x.slice(0, 420)).join('\n\n');
  return 'صفحات مرتبط پیدا شدند، اما متن کافی برای پاسخ مطمئن در دسترس نبود. اگر بخواهی، عبارت جست‌وجو را دقیق‌تر می‌کنم.';
}

async function summarizeSearchResults(query, results, fallback = '') {
  if (!results?.length) return 'برای این سؤال نتیجه قابل استفاده‌ای پیدا نکردم.';
  const evidence = results.slice(0, 8).map((row, index) =>
    '[' + (index + 1) + '] ' + String(row.title || '') + '\n' + String(row.content || '').slice(0, 2800)
  ).join('\n\n');
  try {
    const summary = await groq(
      'تو دستیار پژوهشی فارسی شاین هستی. به سؤال کاربر مستقیم و منسجم پاسخ بده. فقط از شواهد زیر استفاده کن؛ عنوان‌های سئو، تکرارها، تبلیغات و مطالب نامرتبط را حذف کن. متن صفحات را کپی نکن و فهرست خام نتایج نساز. اگر منابع پاسخ کافی نمی‌دهند، محدودیت را روشن بگو. برای توصیه‌های عمومی، پاسخ عملی و متعادل بده؛ برای داده‌های متغیر، زمان و عدم‌قطعیت را ذکر کن. حداکثر 6 جمله و فارسی روان.\nسؤال: ' + query + '\nشواهد:\n' + evidence
    );
    if (summary && summary.trim().length >= 35 && !/^(?:نتایج جست.?وجو|اطلاعات جست.?وجو)/i.test(summary.trim())) return summary.trim();
  } catch (error) {
    console.warn('Search synthesis unavailable:', error?.message || error);
  }
  return fallbackSearchSummary(query, results, fallback);
}
export class WebSearchEngine {
  constructor(){this.cache=new Map();this.engine=shaynIndependentSearchCore;}
  async search(query,options={}){const key=String(query||'').trim(),ttl=options.cacheTtlMs??30000,cached=this.cache.get(key);if(cached&&Date.now()-cached.at<ttl)return cached.data;const data=await this.engine.search(key,{...options,max_results:Math.min(20000,Math.max(20,Number(options.max_results)||20))});const out={...data,provider:'Shayn Independent Search Engine',providers:data.providers||[],independent:true,apiKeyRequired:false,agentRequired:false};this.cache.set(key,{data:out,at:Date.now()});return out;}
  getSearchResultDetails(query){return this.cache.get(query)||null;}
  clearSearchCache(){this.cache.clear();}
  getSearchStatus(){return {ready:true,independent:true,provider:'Shayn Independent Search Engine',apiKeyRequired:false,agentRequired:false,cacheSize:this.cache.size};}
}
export const webSearchEngine = new WebSearchEngine();

async function groq(prompt) {
  const apiKey=getKey('shayn.groq_api_key')||window.GROQ_API_KEY;
  if(!apiKey)return null;
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),15000);
  try {
    const r=await browserNetworkFetch('https://api.groq.com/openai/v1/chat/completions',{signal:controller.signal,method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-20b',messages:[{role:'user',content:prompt}],temperature:.2,max_tokens:1200})});
    if(!r.ok)throw new Error('Groq error '+r.status);
    const d=await r.json(); return d.choices?.[0]?.message?.content||null;
  } finally { window.clearTimeout(timeout); }
}
export class ResearchAgent {
  constructor(){this.jobs=new Map();}
  async startResearch(query,options={}) {
    const researchId=makeId('research'),job={researchId,query,status:'running',startedAt:stamp()};this.jobs.set(researchId,job);
    try {
      const queries=[query,query+' latest',query+' official'];
      const groups=await Promise.all(queries.map(q=>webSearchEngine.search(q,{max_results:options.max_results||4})));
      const seen=new Set();
      const findings=groups.flatMap(g=>(g.results||[]).map(r=>({title:r.title,url:r.url,content:r.content||''}))).filter(item=>{
        const key=item.url||item.title;
        if(!key||seen.has(key))return false;
        seen.add(key);return true;
      });
      job.findings=findings;
      job.result=await groq('به فارسی یک گزارش دقیق و منظم بساز. پرسش: '+query+(options.memoryContext?'\nزمینه مرتبط از حافظه اختصاصی کاربر (فقط برای شخصی‌سازی مرتبط استفاده کن):\n'+options.memoryContext:'')+'\nمنابع:\n'+findings.map(x=>x.title+' | '+x.url+' | '+x.content).join('\n')) || (groups[0]?.answer||findings.map(x=>x.title+' — '+x.content).join('\n'));
      job.status='completed';job.completedAt=stamp();return job;
    } catch(e){job.status='failed';job.error=e.message;return job;}
  }
  planResearch(query){return [query,query+' latest',query+' official'];}
  collectFindings(id){return this.jobs.get(id)?.findings||[];}
  evaluateFindings(id){return {count:this.collectFindings(id).length};}
  synthesizeResults(id){return this.jobs.get(id)?.result||null;}
  getResearchStatus(id){return this.jobs.get(id)||null;}
  cancelResearch(id){const x=this.jobs.get(id);if(!x)return false;x.status='cancelled';return true;}
}
export const researchAgent = new ResearchAgent();

export class WebExtractor {
  constructor(){this.jobs=new Map();}
  async extractFromUrl(url){const jobId=makeId('extract');try{const r=await browserNetworkFetch(url);if(!r.ok)throw new Error('HTTP '+r.status);const html=await r.text();const text=html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();const links=[...html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].slice(0,100).map(m=>({url:m[1],text:m[2].replace(/<[^>]+>/g,'').trim()}));const result={url,text:text.slice(0,50000),links};this.jobs.set(jobId,{jobId,status:'completed',result});return result;}catch(e){this.jobs.set(jobId,{jobId,status:'failed',error:e.message});throw e;}}
  extractText(html){return String(html).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();}
  extractLinks(html){return [...String(html).matchAll(/href=["']([^"']+)["']/gi)].map(x=>x[1]);}
  extractStructuredData(html){return [...String(html).matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(x=>{try{return JSON.parse(x[1])}catch{return null}}).filter(Boolean);}
  extractSection(text,start,end){const a=String(text).indexOf(start);if(a<0)return '';const b=end?String(text).indexOf(end,a+start.length):String(text).length;return String(text).slice(a,b<0?undefined:b);}
  getExtractionStatus(id){return this.jobs.get(id)||null;}
  cancelExtraction(id){return this.jobs.delete(id);}
}
export const webExtractor = new WebExtractor();

export class LiveMonitor {
  constructor(){this.sources=new Map();}
  registerSource(name,source){this.sources.set(name,{name,source,status:'registered',data:null,updatedAt:null,timer:null});return name;}
  async getLiveData(name){const s=this.sources.get(name);if(!s)throw new Error('Source not found');s.data=typeof s.source==='function'?await s.source():await (await browserNetworkFetch(s.source)).text();s.updatedAt=stamp();return s.data;}
  startMonitoring(name,interval=60000,callback){const s=this.sources.get(name);if(!s)return false;this.stopMonitoring(name);s.status='monitoring';s.timer=setInterval(async()=>{try{const d=await this.getLiveData(name);callback?.(d,s)}catch(e){s.error=e.message}},interval);return true;}
  stopMonitoring(name){const s=this.sources.get(name);if(s?.timer)clearInterval(s.timer);if(s)s.status='stopped';}
  getSourceStatus(name){return this.sources.get(name)||null;}
  getMonitoringStatus(){return [...this.sources.values()].map(({timer,...x})=>x);}
  removeSource(name){this.stopMonitoring(name);return this.sources.delete(name);}
}
export const liveMonitor = new LiveMonitor();

export class CalendarScheduler {
  constructor(){this.events=read('shayn.calendar.events',[]);}
  save(){write('shayn.calendar.events',this.events);}
  createEvent(event){const e={id:makeId('event'),createdAt:stamp(),...event};this.events.push(e);this.save();return e;}
  updateEvent(id,patch){const e=this.events.find(x=>x.id===id);if(!e)return null;Object.assign(e,patch);this.save();return e;}
  deleteEvent(id){this.events=this.events.filter(x=>x.id!==id);this.save();return true;}
  getEvents(from=null,to=null){return this.events.filter(e=>(!from||new Date(e.start)>=new Date(from))&&(!to||new Date(e.start)<=new Date(to))).sort((a,b)=>new Date(a.start)-new Date(b.start));}
  setReminder(id,minutes=10){const e=this.events.find(x=>x.id===id);if(!e)return null;e.reminderMinutes=minutes;this.save();return e;}
  getEventStatus(id){return this.events.find(x=>x.id===id)||null;}
}
export const calendarScheduler = new CalendarScheduler();

export class BackgroundAssistant {
  constructor(){this.tasks=new Map();}
  registerTask(task){const t={id:makeId('background'),enabled:true,createdAt:stamp(),...task};this.tasks.set(t.id,t);return t;}
  checkAndExecuteTask(id,handler){const t=this.tasks.get(id);if(!t||!t.enabled)return false;if(t.runAt&&new Date(t.runAt)>new Date())return false;return handler?.(t);}
  resumeTasks(){return [...this.tasks.values()].filter(t=>t.enabled);}
  getBackgroundStatus(){return {tasks:[...this.tasks.values()],browserLimitation:true};}
}
export const backgroundAssistant = new BackgroundAssistant();

export class CommunicationAgent {
  getSupportedChannels(){return ['share','email','sms','phone','clipboard'];}
  getChannelStatus(channel){return {channel,available:channel==='share'?!!navigator.share:true};}
  async sendMessage(channel,payload={}){if(channel==='share'&&navigator.share)return navigator.share({title:payload.title||'Shayn',text:payload.text||'',url:payload.url});if(channel==='email'){location.href='mailto:'+(payload.to||'')+'?subject='+encodeURIComponent(payload.subject||'')+'&body='+encodeURIComponent(payload.text||'');return true;}if(channel==='sms'){location.href='sms:'+(payload.to||'')+'?body='+encodeURIComponent(payload.text||'');return true;}if(channel==='phone'){location.href='tel:'+(payload.to||'');return true;}if(channel==='clipboard'){await navigator.clipboard.writeText(payload.text||'');return true;}throw new Error('کانال پشتیبانی نمی‌شود.');}
  cancelSend(){return true;}
}
export const communicationAgent = new CommunicationAgent();

export class DeviceControlAgent {
  async executeAppAction(action,payload={}){if(action==='clipboard'){await navigator.clipboard.writeText(payload.text||'');return true;}if(action==='fullscreen'){await document.documentElement.requestFullscreen?.();return true;}return this.openDeepLink(payload.url||'');}
  openDeepLink(url){if(!url)throw new Error('URL لازم است');location.href=url;return true;}
  checkHardwareAccess(){return {geolocation:!!navigator.geolocation,microphone:!!navigator.mediaDevices?.getUserMedia,camera:!!navigator.mediaDevices?.getUserMedia,bluetooth:!!navigator.bluetooth,serial:!!navigator.serial};}
  getDeviceCapabilities(){return this.checkHardwareAccess();}
}
export const deviceControlAgent = new DeviceControlAgent();

export class SensorManager {
  constructor(){this.sources=new Map();}
  registerSource(name,type){this.sources.set(name,{name,type,status:'registered',data:null});return name;}
  async startMonitoring(name,callback){const s=this.sources.get(name);if(!s)throw new Error('Sensor not found');if((name==='motion'||s.type==='motion')&&window.DeviceMotionEvent){window.addEventListener('devicemotion',e=>{s.data={x:e.accelerationIncludingGravity?.x,y:e.accelerationIncludingGravity?.y,z:e.accelerationIncludingGravity?.z,at:stamp()};callback?.(s.data)});s.status='monitoring';return true;}if((name==='orientation'||s.type==='orientation')&&window.DeviceOrientationEvent){window.addEventListener('deviceorientation',e=>{s.data={alpha:e.alpha,beta:e.beta,gamma:e.gamma,at:stamp()};callback?.(s.data)});s.status='monitoring';return true;}throw new Error('Sensor unavailable');}
  stopMonitoring(name){const s=this.sources.get(name);if(s)s.status='stopped';return true;}
  getLiveData(name){return this.sources.get(name)?.data||null;}
  getSourceStatus(name){return this.sources.get(name)||null;}
  getMonitoringStatus(){return [...this.sources.values()];}
  removeSource(name){return this.sources.delete(name);}
}
export const sensorManager = new SensorManager();

export class ExternalDeviceController {
  constructor(){this.devices=new Map();}
  async connectDevice(type='bluetooth'){if(type==='bluetooth'&&navigator.bluetooth){const d=await navigator.bluetooth.requestDevice({acceptAllDevices:true});const i=makeId('device');this.devices.set(i,{id:i,type,device:d,status:'connected'});return this.devices.get(i);}if(type==='serial'&&navigator.serial){const p=await navigator.serial.requestPort();await p.open({baudRate:9600});const i=makeId('device');this.devices.set(i,{id:i,type,port:p,status:'connected'});return this.devices.get(i);}throw new Error('اتصال '+type+' در این مرورگر در دسترس نیست.');}
  async disconnectDevice(id){const d=this.devices.get(id);if(!d)return false;try{await d.port?.close();d.device?.gatt?.disconnect();}catch{}d.status='disconnected';return true;}
  async readData(id){return this.devices.get(id)?.lastData||null;}
  async writeData(id,data){const d=this.devices.get(id);if(!d)throw new Error('Device not found');d.lastData=data;return true;}
  getSupportedDevices(){return {bluetooth:!!navigator.bluetooth,serial:!!navigator.serial};}
  getDeviceStatus(id){return this.devices.get(id)||null;}
}
export const externalDeviceController = new ExternalDeviceController();

export class PurchaseAgent {
  constructor(){this.activePurchase=null;}
  async searchProducts(query,options={}){const preferences=options.memoryContext?'\nUser preferences (apply only when relevant):\n'+options.memoryContext:'';return (await webSearchEngine.search(query+' price buy'+preferences,{max_results:8})).results||[];}
  compareProducts(options=[]){return [...options].sort((a,b)=>(parseFloat(String(a.price||'').replace(/[^0-9.]/g,''))||Infinity)-(parseFloat(String(b.price||'').replace(/[^0-9.]/g,''))||Infinity));}
  selectProduct(product){this.activePurchase={product,status:'selected'};return this.activePurchase;}
  preparePurchase(product=this.activePurchase?.product){if(!product)return null;this.activePurchase={product,status:'ready',preparedAt:stamp()};return this.activePurchase;}
  async requestPurchaseApproval(){return userApprovalCenter.requestApproval({operation:'purchase',sensitive:true,requestData:this.activePurchase});}
  executePurchase(){return {success:false,status:'requires_external_checkout',message:'انتخاب و آماده‌سازی انجام شد؛ پرداخت نهایی باید در سایت فروشنده و با تأیید کاربر انجام شود.'};}
  cancelPurchase(){this.activePurchase=null;return true;}
  getPurchaseStatus(){return this.activePurchase||{status:'idle'};}
}
export const purchaseAgent = new PurchaseAgent();

export class TravelAgent {
  async search(query,options={}){return researchAgent.startResearch(query,options);}
  async findTrip(origin,destination,date){return researchAgent.startResearch('پرواز یا سفر '+origin+' به '+destination+' در '+date);}
  async compare(options=[]){return [...options].sort((a,b)=>(a.price||Infinity)-(b.price||Infinity));}
  isBookingRequest(query=''){return /(?:بخر|خریداری کن|رزرو کن|رزروش کن|برایم بگیر|برام بگیر|ثبت کن|پرداخت کن|تهیه کن)/i.test(String(query));}
  isRideRequest(query=''){return /(?:اسنپ|تاکسی|اوبر|uber|snapp)/i.test(String(query));}
  async executeBookingRequest(query,options={}){
    if (this.isRideRequest(query) && window.shaynAndroid?.startSnappRide) {
      const launched = window.shaynAndroid.startSnappRide(String(query));
      if (launched) return {type:'device_action',status:'started',provider:'snapp',message:'اسنپ باز شد و شاین اجرای مأموریت را داخل برنامه ادامه می‌دهد.',query:String(query)};
    }
    const result=await this.search(query,options);
    if(result.status==='failed') throw new Error(result.error||'جست‌وجوی سفر ناموفق بود.');
    const approval=await userApprovalCenter.requestApproval({operation:'travel_booking',sensitive:true,requestData:{query,result:result.result||''}});
    return {type:'booking_action',status:approval.granted?'approved':'awaiting_user_approval',approvalId:approval.approvalId||null,provider:this.isRideRequest(query)?'ride_hailing':'travel',result:result.result||'',message:approval.granted?'رزرو آماده اجراست.':'گزینه مناسب پیدا و برای رزرو آماده شد؛ برای ثبت نهایی تأیید کاربر لازم است.'};
  }
}
export const travelAgent = new TravelAgent();

export class FinancialAgent {
  constructor(){this.transactions=read('shayn.finance.transactions',[]);}
  save(){write('shayn.finance.transactions',this.transactions);}
  addTransaction(t){const x={id:makeId('tx'),date:stamp(),...t};this.transactions.push(x);this.save();return x;}
  getTransactions(){return this.transactions;}
  getBalance(){return this.transactions.reduce((s,t)=>s+(t.type==='income'?Number(t.amount):-Number(t.amount)),0);}
  categorizeTransactions(){return this.transactions.reduce((a,t)=>{const c=t.category||'سایر';(a[c]??=[]).push(t);return a;},{});}
  calculateBudget(income,p={needs:.5,wants:.3,savings:.2}){return {income,needs:income*p.needs,wants:income*p.wants,savings:income*p.savings};}
  analyzeExpenses(){return this.transactions.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0);}
  async compareFinancialOptions(query){return researchAgent.startResearch(query);}
  prepareFinancialAction(action){return {id:makeId('financial'),action,status:'ready'};}
  async requestFinancialApproval(action){return userApprovalCenter.requestApproval({operation:'financial',sensitive:true,requestData:action});}
  executeFinancialAction(){return {success:false,message:'عملیات مالی خارجی بدون تأیید صریح و اتصال بانکی اجرا نمی‌شود.'};}
  cancelFinancialAction(){return true;}
  getFinancialStatus(){return {balance:this.getBalance(),transactions:this.transactions.length};}
  analyzeFinances(){return {balance:this.getBalance(),expenses:this.analyzeExpenses(),byCategory:this.categorizeTransactions()};}
}
export const financialAgent = new FinancialAgent();

export class IncomeAgent {
  async findIncomeOpportunities(query='راه‌های درآمدزایی آنلاین',options={}){return researchAgent.startResearch(query,options);}
  async researchOpportunity(query,options={}){return researchAgent.startResearch(query,options);}
  evaluateOpportunity(o){return {opportunity:o,score:o?.score??null};}
  compareOpportunities(list=[]){return [...list].sort((a,b)=>(b.score||0)-(a.score||0));}
  createIncomePlan(opportunity){return {id:makeId('incomePlan'),opportunity,steps:['تحقیق','ارزیابی','شروع آزمایشی','اندازه‌گیری'],createdAt:stamp()};}
  prepareIncomeTask(task){return {id:makeId('incomeTask'),task,status:'ready'};}
  async requestIncomeApproval(task){return userApprovalCenter.requestApproval({operation:'income',sensitive:true,requestData:task});}
  executeIncomeTask(){return {success:false,message:'اجرای مالی خودکار بدون تأیید کاربر انجام نمی‌شود.'};}
  trackIncomeTask(task){return {task,status:'tracked'};}
  cancelIncomeTask(){return true;}
  getIncomeStatus(){return {ready:true};}
}
export const incomeAgent = new IncomeAgent();

async function cloudflareImageGeneration(prompt, options = {}) {
  const accountId = getKey('shayn.cloudflare_account_id');
  const apiToken = getKey('shayn.cloudflare_api_token') || getKey('shayn.cloudflare_api_key');
  if (!accountId || !apiToken) {
    const e = new Error('Cloudflare Workers AI credentials are not configured.');
    e.provider = 'Cloudflare Workers AI';
    e.endpoint = 'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/@cf/black-forest-labs/flux-1-schnell';
    e.status = 0;
    throw e;
  }
  const endpoint = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(accountId) + '/ai/run/@cf/black-forest-labs/flux-1-schnell';
  const response = await browserNetworkFetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: String(prompt), num_steps: Number(options.num_steps) || 4 })
  });
  const raw = await response.text();
  if (!response.ok) {
    const e = new Error('Cloudflare Workers AI error ' + response.status + ': ' + raw.slice(0, 1000));
    e.provider = 'Cloudflare Workers AI';
    e.status = response.status;
    e.endpoint = endpoint;
    e.method = 'POST';
    e.rawResponse = raw;
    throw e;
  }
  let data;
  try { data = JSON.parse(raw); } catch (_) {
    const e = new Error('Cloudflare Workers AI returned a non-JSON response.');
    e.provider = 'Cloudflare Workers AI';
    e.status = response.status;
    e.endpoint = endpoint;
    e.rawResponse = raw.slice(0, 2000);
    throw e;
  }
  const image = data?.result?.image || data?.image || data?.result?.images?.[0] || '';
  if (!image) {
    const e = new Error('Cloudflare Workers AI completed without an image payload.');
    e.provider = 'Cloudflare Workers AI';
    e.status = response.status;
    e.endpoint = endpoint;
    e.rawResponse = raw.slice(0, 4000);
    throw e;
  }
  const output = String(image).startsWith('data:') ? image : 'data:image/png;base64,' + image;
  return { id: makeId('cf_image'), status: 'succeeded', provider: 'Cloudflare Workers AI', output: [output], urls: [output] };
}

async function pollinationsImageGeneration(prompt, options = {}) {
  // Pollinations migrated image generation from image.pollinations.ai to gen.pollinations.ai.
  // Keep this fallback browser-safe and use the documented GET image endpoint.
  const model = options.pollinationsModel || 'black-forest-labs/flux.1-schnell';
  const params = new URLSearchParams({ model });
  if (Number.isFinite(Number(options.width))) params.set('width', String(options.width));
  if (Number.isFinite(Number(options.height))) params.set('height', String(options.height));
  const url = 'https://gen.pollinations.ai/image/' + encodeURIComponent(String(prompt)) + '?' + params.toString();
  const response = await browserNetworkFetch(url, { method: 'GET', headers: { Accept: 'image/*' } });
  if (!response.ok) {
    const raw = await response.text().catch(() => '');
    const e = new Error('Pollinations error ' + response.status + ': ' + raw.slice(0, 500));
    e.provider = 'Pollinations';
    e.status = response.status;
    e.endpoint = url;
    e.method = 'GET';
    e.rawResponse = raw;
    throw e;
  }
  return { id: makeId('pollinations_image'), status: 'succeeded', provider: 'Pollinations', output: [url], urls: [url] };
}

// Image generation is isolated from the user-facing Shayn route while the image engine is being built/tested.
// The engine remains available internally through imageGenerationAgent for focused development.
const IMAGE_GENERATION_USER_ROUTE_ENABLED = true;

export class ImageGenerationAgent {
  constructor(){this.jobs=new Map();}
  async generateImage(prompt,options={}){
    const enrichedPrompt=String(prompt||'').trim();
    if(!enrichedPrompt) throw new Error('برای تولید تصویر باید توضیح تصویر وارد شود.');
    // Image Brain -> Cloud GPU Pool. The pool owns discovery, ranking, quota safety,
    // failover and validation; the main Shayn Core only supplies the user's intent.
    const poolResult=await shaynGpuPoolManager.generateImage(enrichedPrompt,{
      width:options.width||1024,
      height:options.height||1024,
      steps:options.steps||9,
      seed:options.seed,
      randomizeSeed:options.randomizeSeed!==false
    });
    const result={
      id:'shayn_cloud_image_'+Date.now(),
      status:'succeeded',
      provider:'Shayn Cloud GPU Pool',
      model:'public ZeroGPU image workers',
      worker:poolResult.worker,
      elapsedMs:poolResult.elapsedMs,
      output:[poolResult.imageUrl],
      urls:[poolResult.imageUrl],
      local:false,
      cloud:true,
      poolVersion:shaynGpuPoolManager.version
    };
    this.jobs.set(result.id,result);
    return result;
  }
  async editImage(image,prompt,options={}){return this.generateImage(prompt+'\\nImage: '+image,options);}
  getGenerationStatus(id){return this.jobs.get(id)||null;}
  cancelGeneration(id){return this.jobs.delete(id);}
  async getImageCapabilities(){return shaynLocalImageCapabilities();}
}
export const imageGenerationAgent = new ImageGenerationAgent();

export class AutonomousIncomeAgent {
  async find(query){return incomeAgent.findIncomeOpportunities(query);}
  createPlan(opportunity){return incomeAgent.createIncomePlan(opportunity);}
  getStatus(){return {enabled:true,requiresApproval:true};}
}
export const autonomousIncomeAgent = new AutonomousIncomeAgent();

export class LongTermMissionEngine {
  constructor(){this.missions=read('shayn.longMissions',[]);}
  save(){write('shayn.longMissions',this.missions);}
  createMission(goal,steps=[]){const m={id:makeId('mission'),goal,steps,status:'created',progress:0,createdAt:stamp()};this.missions.push(m);this.save();return m;}
  updateMission(id,patch){const m=this.missions.find(x=>x.id===id);if(!m)return null;Object.assign(m,patch);this.save();return m;}
  startMission(id){return this.updateMission(id,{status:'running'});}
  pauseMission(id){return this.updateMission(id,{status:'paused'});}
  resumeMission(id){return this.updateMission(id,{status:'running'});}
  cancelMission(id){return this.updateMission(id,{status:'cancelled'});}
  getMission(id){return this.missions.find(x=>x.id===id)||null;}
  listMissions(){return this.missions;}
  getMissionStatus(id){return this.getMission(id)?.status||'unknown';}
  addMissionStep(id,step){const m=this.getMission(id);if(!m)return null;m.steps.push(step);this.save();return m;}
  updateMissionStep(id,index,patch){const m=this.getMission(id);if(!m?.steps[index])return null;Object.assign(m.steps[index],patch);this.save();return m.steps[index];}
  executeNextStep(id){const m=this.getMission(id);if(!m)return null;const i=m.steps.findIndex(s=>s.status!=='completed');if(i<0){m.status='completed';m.progress=100;this.save();return m;}m.steps[i].status='ready';m.progress=Math.round(i/m.steps.length*100);this.save();return m.steps[i];}
  checkMissionProgress(id){const m=this.getMission(id);return m?{progress:m.progress,status:m.status}:null;}
  retryMissionStep(id,index){return this.updateMissionStep(id,index,{status:'ready',error:null});}
  getMissionHistory(){return this.missions;}
}
export const longTermMissionEngine = new LongTermMissionEngine();
export class ConditionalMonitor {
  constructor(){this.conditions=new Map();}
  createCondition(condition){const x={id:makeId('condition'),enabled:true,createdAt:stamp(),...condition};this.conditions.set(x.id,x);return x;}
  updateCondition(id,patch){const x=this.conditions.get(id);if(!x)return null;Object.assign(x,patch);return x;}
  deleteCondition(id){return this.conditions.delete(id);}
  enableCondition(id){return !!this.updateCondition(id,{enabled:true});}
  disableCondition(id){return !!this.updateCondition(id,{enabled:false});}
  getCondition(id){return this.conditions.get(id)||null;}
  listConditions(){return [...this.conditions.values()];}
  evaluateCondition(condition,value){if(!condition?.enabled)return false;const op=condition.operator||'==';if(op==='>')return value>condition.value;if(op==='<')return value<condition.value;if(op==='>=')return value>=condition.value;if(op==='<=')return value<=condition.value;if(op==='!=')return value!==condition.value;return value===condition.value;}
  checkConditions(values={}){return this.listConditions().filter(x=>this.evaluateCondition(x,values[x.key]));}
  executeConditionAction(id,action){return {conditionId:id,action,executed:false,requiresApproval:true};}
  getConditionStatus(){return this.listConditions();}
}
export const conditionalMonitor = new ConditionalMonitor();


async function classifyShaynIntent(userText, memoryContext = '') {
  const apiKey = getKey('shayn.groq_api_key') || window.GROQ_API_KEY || '';
  if (!apiKey) return null;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);
  let response;
  try {
    response = await browserNetworkFetch('https://api.groq.com/openai/v1/chat/completions', {
      signal: controller.signal,
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.1,
        max_tokens: 500,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'تو مغز مرکزی شاین هستی. متن فارسی یا انگلیسی کاربر را دقیق بفهم. فقط JSON معتبر برگردان با فیلدهای intent, confidence, clarification, goal, steps. intent یکی از web_search,research,shopping,travel,income,finance,calendar,time,voice,image_generation,translation,commerce,emergency_stop,chat,device_control,communication,file_management,vision باشد. پرسش‌های مستقیم درباره ساعت فعلی یا تاریخ امروز باید intent=time باشند و مستقیماً از زمان محلی دستگاه پاسخ داده شوند، نه web_search. confidence عدد 0 تا 1. goal خلاصه دقیق هدف کاربر به فارسی. steps آرایه‌ای از 2 تا 5 مرحله کوتاه و عملی به فارسی باشد؛ هر مرحله فقط title و description داشته باشد. مراحل را متناسب با درخواست بساز، نه مراحل کلیشه‌ای. اگر اطلاعات ضروری برای اقدام واقعی کم است، clarification را فقط با یک سؤال کوتاه پر کن؛ اگر ضروری نیست خالی بگذار. درخواست خرید، پرداخت، ارسال پیام یا حذف داده را هرگز بدون تأیید صریح کاربر انجام‌شده فرض نکن. برای سلام و گفتگوی عادی و پرسش‌های دانشیِ غیرزمان‌دار intent=chat باشد. هر پرسشی درباره اطلاعات متغیر و به‌روز مانند نرخ ارز و قیمت دلار/یورو/درهم/لیر/تتر، قیمت طلا و سکه و رمزارزها، قیمت‌های فعلی، آب‌وهوا، اخبار تازه، نتایج و برنامه مسابقات، وضعیت بازار یا هر چیزی که پاسخ آن به زمان فعلی وابسته است باید intent=web_search باشد؛ حتی اگر کاربر صریحاً نگوید جستجو کن. عبارت‌های محاوره‌ای مانند «چنده؟»، «الان چطوره؟» و «امروز چند شده؟» را هم درست تشخیص بده. هرگز توانایی یا نتیجه ساختگی ادعا نکن.' + (memoryContext ? '\n\nحافظه مرتبط شاین (فقط در صورت ارتباط استفاده کن و آن را به عنوان حقیقت قطعیِ بدون زمینه تلقی نکن):\n' + memoryContext : '') },
          { role: 'user', content: userText }
        ]
      })
    });
  } finally {
    window.clearTimeout(timeout);
  }
  if (!response.ok) throw new Error('Shayn Core intent API error ' + response.status);
  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content || '{}';
  const parsed = JSON.parse(raw);
  const allowed = ['web_search','research','shopping','travel','income','finance','exchange_directory','calendar','voice','image_generation','emergency_stop','chat','device_control','communication','file_management','vision','translation','commerce','time'];
  if (!allowed.includes(parsed.intent)) return null;
  const steps = Array.isArray(parsed.steps) ? parsed.steps.slice(0, 5).map((step, index) => ({
    title: String(step?.title || ('مرحله ' + (index + 1))).slice(0, 100),
    description: String(step?.description || '').slice(0, 300)
  })) : [];
  return {
    intent: parsed.intent,
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0)),
    clarification: typeof parsed.clarification === 'string' ? parsed.clarification.trim() : '',
    goal: typeof parsed.goal === 'string' && parsed.goal.trim() ? parsed.goal.trim() : userText,
    steps
  };
}

export function isLiveInformationQuestion(text) {
  const value = String(text || '').toLowerCase().replace(/[؟?!.,،؛]+$/g, '').trim();
  const currency = /(?:قیمت|نرخ)\s*(?:(?:لحظه[‌ ]?ای|امروز|روز|فعلی|الان)\s*)?(?:دلار|یورو|پوند|درهم|لیر|ارز|تتر|بیت ?کو(?:یی|ی?ن)|اتریوم|سولانا|sol)|(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کو(?:یی|ی?ن)|اتریوم|سولانا|sol)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:چنده|چند است|چقدر(?:ه| است)?|قیمتش چنده)|(?:دلار|یورو|پوند|درهم|لیر|ارز|تتر)\s*(?:چنده|چند است|چقدر(?:ه| است)?|قیمتش چنده)|(?:[0-9۰-۹]+(?:[.,][0-9۰-۹]+)?)\s*(?:دلار|یورو|پوند|لیر|فرانک|ین|usd|eur|gbp|try|chf|jpy)\s*(?:به|to)\s*(?:دلار|یورو|پوند|لیر|فرانک|ین|usd|eur|gbp|try|chf|jpy)/i;
  const currentPrice = /(?:قیمت|نرخ)\s+.{2,45}\s+(?:الان|امروز|فعلی|لحظه[‌ ]?ای|چنده|چقدر(?:ه| است)?)/i;
  const weather = /(?:آب[‌ ]?و[‌ ]?هوای|هوای|دما|درجه هوا|بارش|وضعیت هوا).{0,35}(?:امروز|الان|فردا|این هفته|فعلی|چطوره|چگونه است|چند درجه)?|(?:امروز|الان|فردا).{0,25}(?:هوا|باران|برف|دما)/i;
  const news = /(?:آخرین اخبار|اخبار امروز|خبرهای امروز|خبرهای جدید|چه خبر(?:ه)? از|آخرین خبرها|اتفاقات امروز|(?:خبر|اخبار|خبرهای|اخبارِ?)\s+(?:علم|علوم)(?:\s+(?:چی|چیه|چه)\s*(?:میگه|می\s*گه|مگه)?)?|(?:علم|علوم)\s+(?:چی|چیه)\s*(?:خبر|میگه|می\s*گه|مگه))/i;
  const sports = /(?:نتیجه بازی|نتیجه مسابقه|بازی امروز|بازی امشب|جدول لیگ|جدول رده[‌ ]?بندی|نتیجه زنده|بازی چند چند|چند چند شد)/i;
  const live = /(?:الان|همین الان|در حال حاضر|لحظه[‌ ]?ای|امروز|امشب|این هفته).{0,30}(?:قیمت|نرخ|وضعیت|نتیجه|خبر|دلار|ارز|طلا|سکه|بیت ?کوین|بورس)|(?:قیمت|نرخ).{0,35}(?:طلا|سکه|بیت ?کوین|اتریوم|سولانا|sol|بورس|سهام).{0,20}(?:چنده|چقدر|امروز|الان|فعلی)?/i;
  return currency.test(value) || currentPrice.test(value) || weather.test(value) || news.test(value) || sports.test(value) || live.test(value);
}

function normalizeShaynCommand(text = '') {
  return String(text || '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[؟?!.,،؛]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function understandExecutionCommand(text = '') {
  const value = normalizeShaynCommand(text);
  const buy = /(?:بخر|خرید|خریداری کن|تهیه کن|بگیر|برایم بخر|برام بخر)/i.test(value);
  const sell = /(?:بفروش|فروش|فروختن|برایم بفروش|برام بفروش)/i.test(value);
  const action = buy ? 'buy' : sell ? 'sell' : null;
  const exchangeAliases = [
    ['binance','Binance'],['بایننس','Binance'],['coinbase','Coinbase'],['کوین بیس','Coinbase'],['okx','OKX'],['اوکی اکس','OKX'],
    ['bybit','Bybit'],['بای بیت','Bybit'],['kraken','Kraken'],['کراکن','Kraken'],['gate','Gate.io'],['gate.io','Gate.io'],
    ['mexc','MEXC'],['مکس سی','MEXC'],['bitget','Bitget'],['بیت گت','Bitget'],['kucoin','KuCoin'],['کوکوین','KuCoin'],
    ['htx','HTX'],['crypto.com','Crypto.com'],['upbit','Upbit'],['bitstamp','Bitstamp'],['gemini','Gemini'],['bitfinex','Bitfinex']
  ];
  const exchangeHit = exchangeAliases.find(([alias]) => value.includes(alias));
  const assets = [
    { key: 'usdt', label: 'تتر', patterns: /(?:تتر|usdt|تیتر)/i },
    { key: 'usd', label: 'دلار آمریکا', patterns: /(?:دلار(?:\s+آمریکا)?|usd)/i },
    { key: 'eur', label: 'یورو', patterns: /(?:یورو|eur)/i },
    { key: 'gbp', label: 'پوند انگلیس', patterns: /(?:پوند(?:\s+انگلیس)?|gbp)/i },
    { key: 'btc', label: 'بیت‌کوین', patterns: /(?:بیت\s*کوین|btc)/i },
    { key: 'eth', label: 'اتریوم', patterns: /(?:اتریوم|eth)/i }
  ];
  const asset = assets.find(item => item.patterns.test(value)) || null;
  const amountMatch = value.match(/(?:^|\s)(\d+(?:[.,]\d+)?)(?:\s|$)/);
  const amount = amountMatch ? amountMatch[1].replace(',', '.') : '';
  const isFinancialAction = !!action && !!asset;
  return {
    text: value,
    action,
    exchange: exchangeHit?.[1] || null,
    exchangeQuery: exchangeHit?.[0] || '',
    asset: asset?.key || null,
    assetLabel: asset?.label || '',
    amount,
    isFinancialAction,
    needsAmount: isFinancialAction && !amount
  };
}

function buildFailureDiagnostics(intent, userText, error, mission) {
  const attempts = (mission?.attemptLog || []).slice(-8);
  const lines = [
    'گزارش عیب‌یابی شاین:',
    'درخواست: ' + String(userText || ''),
    'مسیر اصلی: ' + String(intent || 'نامشخص'),
    'تعداد تلاش‌ها: ' + String(mission?.attempts || attempts.length || 0)
  ];
  if (intent === 'web_search' && typeof liveDataRouter !== 'undefined' && liveDataRouter.lastDiagnostics?.length) {
    lines.push('مراحل منبع زنده:');
    for (const d of liveDataRouter.lastDiagnostics) {
      lines.push('• ' + d.source + ': ' + (d.status === 'success' ? 'موفق' : 'ناموفق' + (d.error ? ' (' + d.error + ')' : '')));
    }
  }
  if (attempts.length) {
    lines.push('تلاش‌های اجرایی:');
    attempts.forEach((a,n)=>{
      lines.push('• تلاش ' + (a.number || n+1) + ': ' + (a.strategy || 'بدون نام') + ' → ' + (a.success ? 'موفق' : 'ناموفق') + (a.error ? ' — ' + a.error : ''));
      if (a.sources?.length) lines.push('  منابع: ' + a.sources.map(s=>s.title || s.url).join(' | '));
    });
  }
  lines.push('مشکل نهایی: ' + String(error?.message || error || 'نامشخص'));
  lines.push('فایل محتمل برای اصلاح: js/shaynCoreServices.js');
  lines.push('بخش‌های مرتبط: LiveDataRouter / fetchLiveJson / WebSearchEngine');
  return lines.join('\n');
}

function fallbackShaynIntent(text) {
  const value = String(text).trim().toLowerCase().replace(/[؟?!.,،؛]+$/g, '').trim();
  const casual = /^(سلام|درود|خوبی|خوبی عزیز|چطوری|چه خبر|در چه حالی|ممنون|مرسی|سپاس|خسته نباشی|خوب هستی|چه می‌کنی|حالت چطوره|حالت چطوره عزیزم|سلام خوبی|سلام چطوری|تو خوبی|اوضاع چطوره)(\s|$)/;
  if (value.length <= 45 && casual.test(value)) return 'chat';
  if (/توقف اضطراری|همه عملیات را متوقف(?: کن)?|همه کارها را متوقف(?: کن)?/.test(value)) return 'emergency_stop';
  if (/(?:صرافی|اکسچنج|exchange|بایننس|binance|coinbase|کوین بیس|okx|bybit|kraken|gate\.io|mexc|bitget|kucoin|htx|upbit|bitstamp|gemini|bitfinex)/i.test(value) && /(?:لیست|فهرست|همه|تمام|چه|کدام|کدوم|چی|معرفی|مقایسه|درباره)/i.test(value)) return 'exchange_directory';
  if (/(?:الان\s*)?(?:ساعت\s*(?:چنده|چند است|چنده؟|چند شده)|چه\s*ساعتی(?:ه|است)?|وقت\s*چنده)|(?:امروز\s*(?:چندمه|چه\s*تاریخ(?:ی)?(?:ه|است)?|تاریخ(?:\s*امروز)?\s*چنده|چه\s*روزی(?:ه|است)?))|(?:تاریخ\s*امروز\s*(?:چنده|چیه|چیست|چیه؟))/i.test(value)) return 'time';
  if (isLiveInformationQuestion(value)) return 'web_search';
  if (/(جستجو کن|جست‌وجو کن|سرچ کن|در اینترنت (?:پیدا|جستجو|جست‌وجو) کن|در وب (?:پیدا|جستجو|جست‌وجو|بررسی) کن|توی اینترنت بگرد|در اینترنت بگرد|search the web|search online|look up online|قیمت امروز|قیمت روز)\b/.test(value) ||
      /(?:چه خبرهای جدیدی درباره|آخرین اخبار(?:\s+(?:درباره|از))?|اخبار جدید(?:\s+(?:درباره|از))?)\s+.+/i.test(value)) return 'web_search';
  if (/(تحقیق کن|تحقیق جامع|گزارش جامع تهیه کن|بررسی کامل انجام بده|عمیق بررسی کن|research this|do research)/.test(value)) return 'research';
  if (/(?:بلیط|بلیت|پرواز|هواپیما|قطار|کشتی|سفر|هتل|اسنپ|تاکسی|اوبر).*(?:بخر|خریداری کن|رزرو کن|برایم بگیر|برام بگیر|ثبت کن|پرداخت کن)/.test(value) || /(?:اسنپ|تاکسی|اوبر|uber|snapp).*(?:بگیر|رزرو|ثبت)/i.test(value)) return 'travel';
  if (/(بخر|خریداری کن|پیدا کن و بخر|محصول .* پیدا کن|ارزان‌ترین .* پیدا کن|ارزانترین .* پیدا کن)/.test(value)) return 'shopping';
  if (/(برنامه سفر|سفر .* برنامه‌ریزی کن|پرواز .* پیدا کن|بلیط .* پیدا کن|بلیت .* پیدا کن|هتل .* پیدا کن)/.test(value)) return 'travel';
  if (/(برایم درآمد پیدا کن|راه درآمدزایی پیدا کن|فرصت درآمد|کسب درآمد .* شروع|چطور پول دربیاورم)/.test(value)) return 'income';
  if (/(تحلیل مالی کن|بودجه‌بندی کن|هزینه‌هایم را تحلیل کن|وضعیت مالی‌ام را بررسی کن)/.test(value)) return 'finance';
  if (/(در تقویم ثبت کن|یادآوری کن|یادآور بساز|رویداد ثبت کن)/.test(value)) return 'calendar';
  if (/(?:ترجمه کن|ترجمه|به انگلیسی|به فارسی|به ترکی|به آلمانی|به عربی|translate)/i.test(value)) return 'translation';
  if (/(?:خرید|بخر|سفارش|پرداخت|رزرو|هتل|رستوران|بلیت|بلیط)/i.test(value)) return 'commerce';
  if (/(با صدا بخوان|بلند بخوان|پخش صوتی کن)/.test(value)) return 'voice';
  // Image intent fallback: natural requests such as «یه عکس موز سبز بده» must enter the image brain, not web search.
  if (/(?:یه|یک|ی|برایم|برام)?\s*(?:عکس|تصویر)\s+(?:از|برای|در مورد)?\s*.+\s*(?:بده|بساز|درست کن|ایجاد کن|تولید کن|نشون بده|نشان بده)?$/i.test(value) ||
      /(?:عکس|تصویر)\s+(?:بده|بساز|درست کن|ایجاد کن|تولید کن|نشون بده|نشان بده)/i.test(value) ||
      /(?:عکس بساز|تصویر بساز|تصویر تولید کن|برایم تصویر ایجاد کن)/i.test(value)) return 'image_generation';
  return 'chat';
}

function createCorePlan(goal, intent, proposedSteps = []) {
  const safeSteps = proposedSteps.filter(x => x && x.title).slice(0, 5);
  const steps = safeSteps.length ? safeSteps : [
    { title: 'تحلیل هدف', description: 'درخواست و نتیجه مورد انتظار را مشخص کن.' },
    { title: 'انتخاب روش اجرا', description: 'قابلیت مناسب را انتخاب و محدودیت‌ها را بررسی کن.' },
    { title: 'اجرای درخواست', description: 'عملیات قابل انجام را اجرا کن.' },
    { title: 'بررسی نتیجه', description: 'خروجی را از نظر وجود نتیجه و خطا بررسی کن.' }
  ];
  return {
    id: makeId('coremission'),
    goal,
    intent,
    status: 'planned',
    progress: 0,
    createdAt: stamp(),
    updatedAt: stamp(),
    currentStep: 0,
    steps: steps.map((step, index) => ({
      id: makeId('step'),
      title: step.title,
      description: step.description || '',
      status: 'pending',
      order: index + 1,
      result: null,
      error: null
    })),
    result: null,
    attempts: 0,
    attemptLog: [],
    executionStartedAt: null,
    completedAt: null
  };
}

function setCoreStep(mission, index, status, patch = {}) {
  const step = mission.steps[index];
  if (!step) return;
  Object.assign(step, patch, { status, updatedAt: stamp() });
  mission.currentStep = index;
  const completed = mission.steps.filter(x => x.status === 'completed').length;
  mission.progress = Math.round((completed / Math.max(1, mission.steps.length)) * 100);
  mission.updatedAt = stamp();
  try { write('shayn.core.lastMission', mission); } catch (_) {}
}

function solveLocalReasoningTask(reasoningCore, userText = '') {
  const text = String(userText || '').trim();
  if (!reasoningCore?.isReasoningTask?.(text)) return null;

  // Deterministic arithmetic stays fully local.
  const arithmetic = text.match(/(?:حساب کن|محاسبه کن|حاصل)\s*[:：]?\s*([0-9۰-۹+\-*/%().×÷\s]+)/i);
  if (arithmetic) {
    const result = reasoningCore.calculate(arithmetic[1]);
    if (result?.ok) return 'نتیجه: ' + result.value;
  }

  // Deterministic clock/counting problems stay fully local.
  if (reasoningCore.isClockCountingTask?.(text)) {
    const result = reasoningCore.solveCountingTask(text);
    if (result?.verified) {
      return 'تعداد حالت‌های معتبر: ' + result.count.toLocaleString('fa-IR') +
        '\nروش: بررسی کامل همه زمان‌های ۰۰:۰۰ تا ۲۳:۵۹ با چهار رقم متفاوت.';
    }
  }

  // Ordering/constraint problems must go directly to the deterministic constraint
  // engine. Do not require a special sentence template such as «پنج نفر به نام‌های...».
  // This is the Core #1 -> Reasoning Core path and must run before any LLM fallback.
  if (/(صف|ردیف|ترتیب|جایگاه|نشسته|نشسته‌اند|کنار|مجاور|قبل|بعد|بین|فاصله|انتها|وسط|سمت\s+(?:چپ|راست)|بلافاصله)/i.test(text)) {
    const solved = reasoningCore.solveConstraintProblem?.(text);
    if (solved?.type === 'ordering' && solved.items?.length >= 3 && solved.constraints?.length) {
      if (solved.status === 'no-solution' || solved.count === 0) {
        return 'هیچ ترتیب معتبری وجود ندارد. همه قیود مسئله با جست‌وجوی کامل بررسی و نتیجه به‌صورت مستقل راستی‌آزمایی شد.';
      }
      if (solved.status === 'unique' || solved.status === 'multiple') {
        return 'ترتیب‌های ممکن از چپ به راست:\n' +
          solved.solutions.map((order, i) => (i + 1) + '. ' + order.join(' – ')).join('\n') +
          '\n\nتعداد حالت‌های معتبر: ' + solved.count.toLocaleString('fa-IR') +
          '\nهمه قیود با جست‌وجوی کامل و راستی‌آزمایی مستقل بررسی شدند.';
      }
    }
  }

  // Explicit advanced reasoning modes use the deterministic Super Core before any LLM fallback.
  const advanced = /(?:SAT|SMT|CSP|مسئله\s*قیود|قیدهای پیچیده|گراف|زمان.?بندی|برنامه.?ریزی قیودی|بیز|احتمال شرطی|علّی|علیت|خلاف.?واقع|استدلال حقوقی|ادله|مغالطه)/i.test(text);
  if (advanced && reasoningCore.solveAdvancedReasoning) {
    const lower = text.toLowerCase();
    let mode = /\bsat\b|قابل.?ارضای بولی/i.test(lower) ? 'sat'
      : /\bsmt\b/i.test(lower) ? 'csp'
      : /(?:CSP|مسئله\\s*قیود|قیدهای پیچیده)/i.test(text) ? 'csp'
      : /(?:گراف|رأس|یال|مسیر)/i.test(text) ? 'graph'
      : /(?:زمان.?بندی|برنامه.?ریزی قیودی)/i.test(text) ? 'schedule'
      : /(?:بیز|احتمال شرطی)/i.test(text) ? 'bayes'
      : /(?:علی|علیت|خلاف.?واقع)/i.test(text) ? 'causal'
      : /(?:حقوق|ادله|مغالطه)/i.test(text) ? 'legal' : '';
    if (mode) {
      // Do not return a status-only message. That used to terminate Core #1
      // before the response generator could answer the user's actual question.
      // The advanced solver is consulted for a deterministic result; when the
      // natural-language payload is insufficient, continue to the normal
      // reasoning/answer pipeline instead of stopping at "سپرده شد".
      try {
        const solved = reasoningCore.solveAdvancedReasoning(mode, {});
        const summary = solved && typeof solved === 'object'
          ? (solved.summary || solved.conclusion || solved.result || solved.message || '')
          : String(solved || '');
        if (summary && !/unknown-reasoning-task/i.test(summary)) {
          return 'نتیجه بررسی استدلالی: ' + summary;
        }
      } catch (reasoningError) {
        console.warn('Advanced reasoning solver skipped:', reasoningError?.message || reasoningError);
      }
      return null;
    }
  }

  return null;
}
function buildAdaptiveUserStyle(userText = '', conversationContext = '', memoryContext = '') {
  const text = [conversationContext, memoryContext, userText].filter(Boolean).join('\n').slice(-14000);
  const style = {
    formality: /(?:لطفاً|لطفا|خواهشمندم|می‌فرمایید|ممنونم)/iu.test(text) ? 'نسبتاً رسمی' : 'محاوره‌ای',
    warmth: /(?:عشقم|عزیزم|عشق|❤|❤️|😍|😘|🥰|🌹|جانم)/iu.test(text) ? 'گرم و صمیمی' : 'خنثی و دوستانه',
    brevity: /(?:فقط|کوتاه|خلاصه|مختصر|یه جمله|یک جمله)/iu.test(userText) ? 'کوتاه' : 'متناسب با نیاز',
    directness: /(?:مستقیم|رو راست|رک|همین الان|فقط جواب)/iu.test(text) ? 'مستقیم و بی‌حاشیه' : 'طبیعی و مستقیم',
    emoji: /(?:😀|😃|😄|😁|😂|🤣|😊|😍|😘|🥰|❤|❤️|🌹|🔥|👍|🙏)/u.test(text) ? 'در صورت مناسب بودن، ایموجی کم و طبیعی' : 'بدون ایموجی مگر لازم',
    detail: /(?:کامل|جزئیات|مفصل|دقیق|ریشه‌ای)/iu.test(userText) ? 'جزئیات بیشتر' : 'متناسب با درخواست'
  };
  return [
    'پروفایل رفتاری تطبیقی کاربر:',
    'لحن: ' + style.formality + '؛ ' + style.warmth,
    'طول پاسخ: ' + style.brevity + '؛ جزئیات: ' + style.detail,
    'شیوه بیان: ' + style.directness + '؛ ایموجی: ' + style.emoji,
    'این پروفایل از رفتار و ترجیحات همین گفتگو استنباط شده و باید در پاسخ‌های بعدی نرم و تدریجی تنظیم شود.',
    'با کاربر هم‌لحن شو، اما ناسزا، توهین، تهدید، تبعیض، رفتار خطرناک یا نقض قوانین را تقلید یا تقویت نکن؛ صمیمیت و احترام هم‌زمان حفظ شود.'
  ].join('\n');
}

function getPersonalMemoryContext(memoryContext = '') {
  return String(memoryContext).split('\n')
    .filter(line => line.includes('[personal_knowledge]') || line.includes('[learning_correction]'))
    .slice(0, 8).join('\n');
}

async function askCoreBrainFirst(userText, memoryContext = '') {
  const apiKey = getKey('shayn.groq_api_key') || window.GROQ_API_KEY || '';
  if (!apiKey) return null;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const prompt = 'تو مغز داخلی شاین هستی. قبل از استفاده از هر جست‌وجوگر یا ایجنت بیرونی، نهایت تلاش خودت را با دانش داخلی و حافظه مرتبط انجام بده. ' +
      'اگر پاسخ را با اطمینان می‌دانی و به اطلاعات لحظه‌ای، وب، منبع خارجی یا ابزار بیرونی نیاز ندارد، فقط پاسخ نهایی فارسی را بده. ' +
      'هر پاسخ را منظم و خوانا بنویس: ابتدا نتیجه یا پاسخ اصلی، سپس توضیح کوتاه در پاراگراف‌های جدا. اگر چند مورد داری از فهرست شماره‌دار یا بولت استفاده کن و هر نکته را در خط جدا بنویس. از یک پاراگراف خیلی بلند و چسبیده، تکرار بی‌دلیل و جمله‌های نامرتب خودداری کن. ' +
      'اگر سؤال به اطلاعات به‌روز/لحظه‌ای، قیمت، خبر، وضعیت فعلی، یا بررسی منابع خارجی نیاز دارد، یا اگر برای پاسخ مطمئن نیستی، فقط دقیقاً بنویس CORE_NEEDS_EXTERNAL. ' +
      'هیچ اطلاعاتی را حدس نزن و پاسخ ساختگی نده.\n\nحافظه مرتبط:\n' + String(memoryContext || 'ندارد') +
      '\n\nدرخواست کاربر:\n' + String(userText || '');
    const response = await browserNetworkFetch('https://api.groq.com/openai/v1/chat/completions', {
      signal: controller.signal,
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.2,
        max_tokens: 1200,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (!response.ok) throw new Error('Core brain error ' + response.status);
    const data = await response.json();
    const answer = String(data.choices?.[0]?.message?.content || '').trim();
    if (!answer || /CORE_NEEDS_EXTERNAL/i.test(answer)) return null;
    return answer;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function directLiveNewsFallback(userText, limit = 10) {
  const query = encodeURIComponent(String(userText || '').trim());
  const urls = [
    'https://api.gdeltproject.org/api/v2/doc/doc?query=' + query + '&mode=artlist&format=json&maxrecords=' + Math.min(20, limit) + '&sort=datedesc',
    'https://api.gdeltproject.org/api/v2/doc/doc?query=' + encodeURIComponent(String(userText || '') + ' latest news') + '&mode=artlist&format=json&maxrecords=' + Math.min(20, limit) + '&sort=datedesc'
  ];
  for (const url of urls) {
    try {
      const data = await fetchJson(url, { timeoutMs: 9000 });
      const articles = Array.isArray(data?.articles) ? data.articles : [];
      const items = articles.map(a => ({
        title: String(a?.title || '').trim(),
        summary: String(a?.seendate || '').trim() + (a?.domain ? ' — ' + String(a.domain) : ''),
        source: String(a?.domain || 'GDELT').trim(),
        publishedAt: String(a?.seendate || '').trim(),
        url: String(a?.url || '').trim()
      })).filter(x => x.title && x.url).slice(0, 5);
      if (items.length) return {
        display: true, type: 'news_digest', heading: '📰 تازه‌ترین خبرها', sticker: '📰',
        date: new Date().toLocaleDateString('fa-IR'), items,
        summary: 'نتایج زنده از یک مسیر پشتیبان خبری جمع‌آوری شد.',
        note: '🔎 این نتایج از مسیر پشتیبان زنده اینترنتی دریافت شده‌اند.'
      };
    } catch (error) { console.warn('Direct live news fallback failed:', error?.message || error); }
  }
  return null;
}

async function executeCoreIntent(intent, userText, memoryContext = '') {
  switch (intent) {
    case 'time': {
      const now = new Date();
      const locale = 'fa-IR';
      const date = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
      const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'زمان محلی دستگاه';
      return 'الان ساعت ' + time + ' است.\nتاریخ: ' + date + '\nمنطقه زمانی دستگاه: ' + zone;
    }
    case 'exchange_directory':
      return exchangeDirectory.answer(userText);
    case 'web_search': {
      const isNewsRequest = /(?:آخرین|جدیدترین|تازه‌ترین|تازه ترین)\s+(?:خبر|اخبار|خبرهای)|(?:خبر|اخبار|خبرهای)\s+(?:امروز|جدید|تازه|مهم)(?:\s|$)|(?:خبر|اخبار|خبرهای)\s+(?:علم|علوم|ارز|ارزها|اقتصاد|بازار|فناوری|تکنولوژی|ورزش|ایران|جهان|سلامت|پزشکی|فضا|هوش مصنوعی)(?:\s|$)|(?:چه خبر|سرتیتر|headline|headlines|news|breaking|latest)(?:\s|$)/iu.test(String(userText || ''));
      // Brain-first is for ordinary knowledge questions only. News must always go
      // directly to the live federation so an offline/core placeholder cannot mask it.
      if (!isLiveInformationQuestion(userText) && !isNewsRequest) {
        try {
          const coreAnswer = await askCoreBrainFirst(userText, memoryContext);
          if (coreAnswer) return coreAnswer;
        } catch (coreError) {
          console.warn('Core brain answer failed; falling back to external agents:', coreError?.message || coreError);
        }
      }
      if (isLiveInformationQuestion(userText) && !isNewsRequest) {
        try {
          const live = await liveDataRouter.answer(userText);
          if (live) return live;
        } catch (liveError) {
          console.warn('Live data direct route failed; falling back to web search:', liveError?.message || liveError);
        }
      }
      // First pass: wide independent federation. News gets a larger evidence pool because
      // the final answer must be based on multiple fresh sources, not a single headline.
      const deepRequested = /(?:آخرین|جدیدترین|اخبار|خبر|جامع|عمیق|همه منابع|تمام منابع)/i.test(userText);
      let data;
      try {
        data = await shaynIndependentSearchCore.search(userText, {
          max_results: isNewsRequest ? 80 : 60,
          deepSearch: deepRequested || isNewsRequest,
          cacheTtlMs: 0
        });
      } catch (searchError) {
        console.warn('Independent live search failed; trying direct news fallback:', searchError?.message || searchError);
        const fallback = isNewsRequest ? await directLiveNewsFallback(userText, 10) : null;
        if (fallback) return fallback;
        throw searchError;
      }

      // Evidence hardening: if a news search returns too few items or too little
      // source diversity, force a second independent pass with a larger retrieval
      // budget before Shayn writes the answer. This prevents a single weak source
      // from becoming the whole "latest news" answer.
      let mergedResults = Array.isArray(data.results) ? [...data.results] : [];
      if (isNewsRequest) {
        const firstSources = new Set(mergedResults.slice(0, 12).map(r => String(r.source || '').trim()).filter(Boolean));
        const needsSecondPass = mergedResults.length < 6 || firstSources.size < 2;
        if (needsSecondPass) {
          try {
            const second = await shaynIndependentSearchCore.search(userText, {
              max_results: 120,
              deepSearch: true,
              cacheTtlMs: 0
            });
            mergedResults = mergedResults.concat(Array.isArray(second?.results) ? second.results : []);
          } catch (secondPassError) {
            console.warn('Independent news verification pass failed:', secondPassError?.message || secondPassError);
          }
        }
      }

      // Final local deduplication before synthesis: canonical URL first, then title.
      const seenEvidence = new Set();
      const results = mergedResults.filter(r => {
        const key = String(r?.url || '').trim().toLowerCase().replace(/#.*$/, '') ||
          String(r?.title || '').trim().toLocaleLowerCase();
        if (!key || seenEvidence.has(key)) return false;
        seenEvidence.add(key);
        return true;
      }).slice(0, isNewsRequest ? 10 : 7);

      if (!results.length && !data.answer) {
        if (isNewsRequest) {
          const fallback = await directLiveNewsFallback(userText, 10).catch(error => {
            console.warn('Direct news fallback after empty federation result failed:', error?.message || error);
            return null;
          });
          if (fallback) return fallback;
        }
        return 'برای این سؤال نتیجه قابل استفاده‌ای پیدا نکردم.';
      }
      // Never expose raw search snippets or repeated SEO titles as the assistant's answer.
      const evidence = results.map((r, i) =>
        '[' + (i + 1) + '] ' + String(r.title || '') + '\n' + String(r.content || '').slice(0, 1200)
      ).join('\n\n');
      let composed = '';
      try {
        composed = await groq(
          'تو دستیار فارسی شاین هستی. به سؤال کاربر مستقیماً و طبیعی پاسخ بده. فقط از شواهد مرتبط زیر استفاده کن؛ عنوان‌های سئو، متن‌های تکراری، تبلیغات و موارد نامرتبط را حذف کن. مطالب را کپی یا فهرست خام نکن. پاسخ را منسجم، کاربردی و حداکثر در 6 جمله بنویس. اگر شواهد کافی نیست، صادقانه محدودیت را بگو و چیزی نساز.\nسؤال کاربر: ' + userText + '\nشواهد: ' + evidence
        ) || '';
      } catch (summaryError) {
        console.warn('Web result synthesis failed:', summaryError?.message || summaryError);
      }
      const existingAnswer = String(data.answer || '').trim();
      const genericAnswer = /^(?:نتایج جست.?وجوی وب|نتایج جست.?وجوی اینترنت|نتایج جست.?وجوی وب از منابع عمومی دریافت شد)[.!؟: ]*$/i.test(existingAnswer);
      if (isNewsRequest && results.length) {
        const scienceNews = /(?:علم|علوم)/i.test(userText);
        return {
          display: true,
          type: 'news_digest',
          heading: scienceNews ? '🧪 تازه‌ترین خبرهای علم' : '📰 تازه‌ترین خبرها',
          sticker: scienceNews ? '🧪' : '📰',
          date: new Date().toLocaleDateString('fa-IR'),
          items: results.slice(0, 5).map(r => ({
            title: r.title || 'خبر بدون عنوان',
            summary: String(r.content || r.description || '').slice(0, 420),
            source: r.source || 'منبع خبری',
            publishedAt: r.publishedAt || '',
            url: r.url || '',
            imageUrl: r.imageUrl || ''
          })),
          summary: sanitizeNewsSummary(composed || (!genericAnswer ? existingAnswer : '')),
          note: '🔎 این خبرها از جستجوی زنده اینترنتی جمع‌آوری شده‌اند.'
        };
      }
      return composed || (!genericAnswer && existingAnswer) ||
        'چند نتیجه از اینترنت پیدا کردم، اما امکان جمع‌بندی مطمئن آن‌ها در حال حاضر فراهم نشد. نمی‌خواهم عنوان صفحات را به‌جای پاسخ به تو نشان بدهم.';
    }
    case 'research': {
      const job = await researchAgent.startResearch(userText, { memoryContext });
      if (job.status === 'failed') throw new Error(job.error || 'تحقیق ناموفق بود.');
      return job.result || 'تحقیق انجام شد، اما گزارش متنی در دسترس نیست.';
    }
    case 'shopping': {
      const products = await purchaseAgent.searchProducts(userText, { memoryContext: getPersonalMemoryContext(memoryContext) });
      return products.length
        ? 'گزینه‌های پیدا شده:\n' + products.slice(0, 7).map((p, i) =>
          (i + 1) + '. ' + (p.title || p.name || 'محصول') + '\n' + (p.url || '') + '\n' + (p.content || '')
        ).join('\n\n') + '\n\nخرید یا پرداخت انجام نشده؛ برای مرحله نهایی باید خودت انتخاب و تأیید کنی.'
        : 'برای این درخواست محصولی پیدا نشد.';
    }
    case 'travel': {
      if (travelAgent.isBookingRequest(userText)) {
        const ride = travelAgent.isRideRequest(userText);
        if (ride && typeof window !== 'undefined' && window.shaynAndroid?.startSnappRide) {
          const parsed = String(userText).match(/(?:از|مبدا)\s+(.+?)\s+(?:به|تا|مقصد)\s+(.+)/i);
          const origin = parsed?.[1]?.trim() || '';
          const destination = parsed?.[2]?.trim() || '';
          if (window.shaynAndroid.isAccessibilityEnabled?.()) {
            const started = window.shaynAndroid.startSnappRide(origin + '|||' + destination);
            return started ? 'درخواست اسنپ برای اجرای مسیر ارسال شد. شاین در حال وارد کردن مبدا و مقصد است.' : 'نتوانستم اجرای اسنپ را شروع کنم.';
          }
          window.shaynAndroid.startSnappRide('|||');
          return 'اسنپ باز شد؛ برای وارد کردن خودکار مبدا و مقصد، دسترسی Accessibility شاین را در تنظیمات اندروید فعال کن.';
        }
        return JSON.stringify(await travelAgent.executeBookingRequest(userText, { memoryContext }));
      }
      const job = await travelAgent.search(userText, { memoryContext });
      if (job.status === 'failed') throw new Error(job.error || 'جست‌وجوی سفر ناموفق بود.');
      return job.result || 'اطلاعات سفر پیدا نشد.';
    }
    case 'income': {
      const job = await incomeAgent.findIncomeOpportunities(userText, { memoryContext });
      if (job.status === 'failed') throw new Error(job.error || 'تحقیق فرصت‌های درآمدی ناموفق بود.');
      return job.result || 'فعلاً فرصت قابل اتکایی پیدا نشد.';
    }
    case 'finance': {
      const financeCommand = understandExecutionCommand(userText);
      if (financeCommand.isFinancialAction) {
        if (financeCommand.needsAmount) {
          return 'متوجه شدم می‌خواهی ' + financeCommand.assetLabel + ' بخری. فقط مبلغ یا مقدار را مشخص کن؛ مثلاً «۱۰۰ ' + financeCommand.assetLabel + '» یا «۵۰ دلار». بعد مسیر خرید واقعی را بررسی می‌کنم و فقط قبل از تراکنش نهایی از تو تأیید می‌گیرم.';
        }
        const amountLabel = financeCommand.asset === 'usd' || financeCommand.asset === 'eur' || financeCommand.asset === 'gbp'
          ? 'مبلغ'
          : 'مقدار';
        return {
          action: 'currency_purchase',
          status: 'awaiting_confirmation',
          operation: financeCommand.action,
          asset: financeCommand.asset,
          assetLabel: financeCommand.assetLabel,
          amount: financeCommand.amount,
          message: (financeCommand.action === 'buy' ? 'درخواست خرید ' : 'درخواست فروش ') + financeCommand.amount + ' ' + financeCommand.assetLabel +
            ' ثبت شد. ' + amountLabel + ' مشخص است؛ حالا شاین باید مسیر و صرافی قابل‌استفاده را بررسی کند و فقط درست قبل از ایجاد اثر مالی واقعی تأیید نهایی تو را بگیرد. تا آن تأیید هیچ خرید یا پرداختی انجام نمی‌شود.'
        };
      }
      return JSON.stringify(financialAgent.analyzeFinances(), null, 2);
    }
    case 'device_control': {
      if (!isDeviceControlEnabled()) throw new Error('کنترل گوشی شاین خاموش است. از تنظیمات، «دسترسی کنترل گوشی شاین» را روشن کن.');
      const executed = await executeNaturalDeviceCommand(userText);
      if (executed) return executed;
      if (/(?:باز\s*کن|اجرا\s*کن|برو\s+به|بازش\s*کن)/i.test(userText)) {
        const url = extractUrlFromCommand(userText);
        if (url && typeof window !== 'undefined' && window.shaynAndroid?.openUrl) {
          return window.shaynAndroid.openUrl(url) ? 'انجام شد؛ مقصد باز شد.' : 'نتوانستم مقصد را باز کنم.';
        }
      }
      throw new Error('برای این کنترل دستگاه، ابزار اجرایی لازم در دسترس نیست.');
    }
    case 'communication': {
      const sendRequest = /(?:بفرست|ارسال\s*کن|پیام\s*بده|مسج\s*بفرست|ارسال)/i.test(userText);
      if (sendRequest) {
        return {
          status: 'awaiting_confirmation',
          action: 'communication',
          message: 'درخواست ارسال پیام شناسایی شد. برای ارسال واقعی، مقصد و متن پیام باید مشخص باشد و تأیید نهایی تو لازم است.'
        };
      }
      const executed = await executeNaturalDeviceCommand(userText);
      if (executed) return executed;
      throw new Error('ابزار ارسال/ارتباط مستقیم در این نسخه در دسترس نیست.');
    }
    case 'file_management':
      throw new Error('مدیریت مستقیم فایل نیاز به ابزار فایل/Android bridge دارد که فعلاً برای این عملیات در دسترس نیست.');
    case 'vision':
      throw new Error('برای این عملیات بینایی، ورودی تصویر باید از ماژول Vision در دسترس باشد.');
    case 'calendar':
      return JSON.stringify(calendarScheduler.getEvents(), null, 2);
    case 'voice':
      if (!('speechSynthesis' in window)) return 'قابلیت پخش صدا در این مرورگر در دسترس نیست.';
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(userText);
      utterance.lang = 'fa-IR';
      speechSynthesis.speak(utterance);
      return 'پخش صدا شروع شد.';
    case 'translation': {
      const targetMatch=String(userText).match(/(?:به|به زبان|ترجمه(?:‌| )کن به)\\s+([a-zA-Zآ-ی]+)$/i);
      const target=targetMatch?.[1]||'fa';
      const source=String(userText).match(/^(?:ترجمه کن|ترجمه)\\s+/i)?'auto':'auto';
      const text=String(userText).replace(/^(?:ترجمه کن|ترجمه)(?:\\s+به\\s+[a-zA-Zآ-ی]+)?\\s*/i,'').trim();
      const result=await shaynMultilingualCore.translate(text,source,target);
      if(result.translated) return result.translated;
      return 'زبان مبدأ: '+result.source+' | زبان مقصد: '+result.target+'\\n'+(result.message||'موتور ترجمه در دسترس نیست.');
    }
    case 'commerce': {
      const isBooking=/(?:رزرو|بلیت|بلیط|هتل|رستوران|تاکسی|سفر)/i.test(userText);
      const isPurchase=/(?:بخر|خرید|پرداخت|سفارش)/i.test(userText);
      const type=isPurchase?'purchase':isBooking?'reservation':'commerce';
      const prepared=shaynCommerceCore.prepare(type,{request:userText});
      const approval=await shaynCommerceCore.requestApproval(type,prepared);
      return {status:'awaiting_confirmation',operation:type,approvalId:approval.id,message:'درخواست آماده شد. هیچ خرید، رزرو یا پرداختی انجام نشده است؛ تأیید صریح کاربر برای اقدام واقعی لازم است.'};
    }
    case 'image_generation':
      if (!IMAGE_GENERATION_USER_ROUTE_ENABLED) {
        throw new Error('مسیر تولید تصویر فعلاً از مسیر کاربر شاین جداست؛ موتور تولید تصویر در حالت ساخت و آزمایش مستقل قرار دارد.');
      }
      return JSON.stringify(await imageGenerationAgent.generateImage(userText, { memoryContext: getPersonalMemoryContext(memoryContext) }));
    default:
      return null;
  }
}

export class ShaynToolExecutor {
  constructor() {
    this.registry = new Map([
      ['web_search', { name: '🌐 Web', execute: (text, context) => executeCoreIntent('web_search', text, context) }],
      ['research', { name: '🔎 Research', execute: (text, context) => executeCoreIntent('research', text, context) }],
      ['shopping', { name: '🛒 Shopping', execute: (text, context) => executeCoreIntent('shopping', text, context) }],
      ['travel', { name: '✈️ Travel', execute: (text, context) => executeCoreIntent('travel', text, context) }],
      ['income', { name: '💰 Income', execute: (text, context) => executeCoreIntent('income', text, context) }],
      ['finance', { name: '💳 Finance', execute: (text, context) => executeCoreIntent('finance', text, context) }],
      ['calendar', { name: '📅 Calendar', execute: (text, context) => executeCoreIntent('calendar', text, context) }],
      ['voice', { name: '🎙️ Voice', execute: (text, context) => executeCoreIntent('voice', text, context) }],
      ['image_generation', { name: '🖼️ Image', execute: (text, context) => executeCoreIntent('image_generation', text, context) }],
      ['device_control', { name: '📱 Device', execute: (text, context) => executeCoreIntent('device_control', text, context) }],
      ['communication', { name: '✉️ Communication', execute: (text, context) => executeCoreIntent('communication', text, context) }],
      ['file_management', { name: '📁 Files', execute: (text, context) => executeCoreIntent('file_management', text, context) }],
      ['vision', { name: '👁️ Vision', execute: (text, context) => executeCoreIntent('vision', text, context) }],
      ['translation', { name: '🌍 Translation', execute: (text, context) => executeCoreIntent('translation', text, context) }],
      ['commerce', { name: '🛍️ Commerce', execute: (text, context) => executeCoreIntent('commerce', text, context) }],
      ['exchange_directory', { name: '📊 Exchange Directory', execute: (text, context) => executeCoreIntent('exchange_directory', text, context) }]
    ]);
  }

  getTool(intent) {
    return this.registry.get(String(intent || '')) || null;
  }

  listTools() {
    return [...this.registry.entries()].map(([id, tool]) => ({ id, name: tool.name }));
  }

  async execute(intent, userText, memoryContext = '') {
    const humanUnderstanding = shaynHumanConceptualCore.analyze(userText, memoryContext);
    const humanGuidance = shaynHumanConceptualCore.buildGuidance(humanUnderstanding);
    const emotionPolicy = humanUnderstanding.responseControl || [];
    const rhetoricUnderstanding = shaynRhetoricWritingCore.analyze(userText, memoryContext);
    const rhetoricGuidance = shaynRhetoricWritingCore.buildGuidance(rhetoricUnderstanding);
    memoryContext = [memoryContext, 'فهم مفهومی/زمینه‌ای/لحن/احساس: ' + JSON.stringify(humanUnderstanding), humanGuidance.join(' | '), emotionPolicy.join(' | ')].filter(Boolean).join('\\n');
    const tool = this.getTool(intent);
    if (!tool) return executeCoreIntent(intent, userText, memoryContext);
    const startedAt = Date.now();
    const result = await tool.execute(userText, memoryContext);
    return result;
  }
}

export const shaynToolExecutor = new ShaynToolExecutor();

function extractUrlFromCommand(userText) {
  const text = String(userText || '').trim();
  const match = text.match(/https?:\/\/[^\s]+/i);
  if (match) return match[0].replace(/[)\]،؛.,]+$/g, '');
  const domain = text.match(/(?:سایت|وب\s*سایت|آدرس)\s+([a-z0-9][a-z0-9.-]+\.[a-z]{2,})(?:\s|$)/i);
  return domain ? 'https://' + domain[1] : '';
}

async function executeNaturalDeviceCommand(userText) {
  if (!isDeviceControlEnabled()) return null;
  const text = String(userText || '').trim();
  const native = typeof window !== 'undefined' ? window.shaynAndroid : null;
  if (!native?.isDeviceControlEnabled?.()) return null;
  const openMatch = text.match(/(?:باز\\s*کن|بازش\\s*کن|اجرا\\s*کن|برنامه\\s+)(واتساپ|واتس‌اپ|تلگرام|اینستاگرام|کروم|گوگل|یوتیوب|دوربین|گالری|نقشه|مسیریاب|اسنپ)/i);
  if (openMatch && native?.openApp) {
    const apps = {
      'واتساپ':'com.whatsapp','واتس‌اپ':'com.whatsapp','تلگرام':'org.telegram.messenger',
      'اینستاگرام':'com.instagram.android','کروم':'com.android.chrome','گوگل':'com.google.android.googlequicksearchbox',
      'یوتیوب':'com.google.android.youtube','دوربین':'com.android.camera2','گالری':'com.google.android.gallery3d',
      'نقشه':'com.google.android.apps.maps','مسیریاب':'com.google.android.apps.maps','اسنپ':'cab.snapp'
    };
    const packageName = apps[openMatch[1]];
    if (!packageName) throw new Error('برنامه شناخته نشد.');
    if (!native.openApp(packageName)) throw new Error('این برنامه روی گوشی نصب نیست یا قابل اجرا نیست.');
    return 'انجام شد؛ برنامه ' + openMatch[1] + ' باز شد.';
  }
  if (/(?:دسترسی|Accessibility).*(?:فعال|روشن)|(?:فعال|روشن).*(?:Accessibility|دسترسی)/i.test(text) && native?.openAccessibilitySettings) {
    native.openAccessibilitySettings();
    return 'تنظیمات دسترسی شاین باز شد.';
  }
  if (/(?:تمام|همه).*(?:برنامه|اپ)/i.test(text) && native?.installedApps) {
    const apps = native.installedApps();
    return apps.length ? apps.map((a, i) => (i + 1) + '. ' + (a.label || a.package)).join('\\n') : 'برنامه‌ای پیدا نشد.';
  }
  return null;
}

function verifyCoreResult(result, intent = '', userText = '') {
  if (result === null || result === undefined || result === false) {
    return { ok: false, reason: 'هیچ نتیجه‌ای از ابزار دریافت نشد.' };
  }

  if (typeof result === 'string') {
    const value = result.trim();
    if (!value) return { ok: false, reason: 'خروجی ابزار خالی است.' };

    if (['web_search', 'research', 'shopping', 'travel', 'income'].includes(intent) &&
        /(?:نتیجه(?:‌|\\s)?ای پیدا نشد|چیزی پیدا نشد|هیچ نتیجه(?:‌|\\s)?ای|محصولی پیدا نشد|فرصت قابل اتکایی پیدا نشد|گزارش متنی در دسترس نیست|منبع جست‌وجوی وب در دسترس نیست)/i.test(value)) {
      return { ok: false, reason: 'ابزار نتیجه قابل استفاده‌ای پیدا نکرد.' };
    }

    if (intent === 'travel' && /(?:بلیط|پرواز|flight|ticket|قیمت|ارزان|cheap|cheapest)/i.test(String(userText))) {
      const sourceDetails = webSearchEngine.getSearchResultDetails(String(userText || ''));
      const sources = Array.isArray(sourceDetails?.data?.results) ? sourceDetails.data.results : [];
      const sourceText = sources
        .map(x => String((x?.title || '') + ' ' + (x?.content || '') + ' ' + (x?.url || '')))
        .join(' ');

      const travelTerms = /(?:بلیط|پرواز|flight|ticket|airline|هواپیمایی|فرودگاه|airport|skyscanner|kayak|trip\\.com|momondo)/i;
      const originTerms = /(?:کیش|kish|کیش\\s*ایرلند|kish\\s*island|KIH|کیش\\s*ایرلاین)/i;
      const destinationTerms = /(?:تهران|tehran|مهرآباد|mehrabad|THR)/i;
      const priceTerms = /(?:£|\\$|€|ریال|تومان|USD|EUR|GBP|از\\s+\\d|\\d[\\d,.٬،]*\\s*(?:دلار|یورو|پوند|ریال|تومان))/i;

      const hasTravelSource = travelTerms.test(sourceText);
      const hasOrigin = originTerms.test(sourceText);
      const hasDestination = destinationTerms.test(sourceText);
      const hasPrice = priceTerms.test(sourceText + ' ' + value);

      if (!sources.length || !hasTravelSource || !hasOrigin || !hasDestination || !hasPrice) {
        return {
          ok: false,
          reason: 'نتیجه بلیط قابل‌اعتبارسنجی نیست؛ برای مسیر کیش به تهران منبع وبی مرتبط و قیمت معتبر ثبت نشده است.'
        };
      }
    }
  }

  if (typeof result === 'object' && result.status === 'awaiting_confirmation') {
    return { ok: true, pending: true, reason: 'برای ادامه، تأیید کاربر لازم است.', checkedAt: stamp() };
  }

  return { ok: true, checkedAt: stamp() };
}
function isSafeToRetry(intent, userText = '') {
  if (['web_search', 'research', 'shopping', 'income'].includes(intent)) return true;
  if (intent === 'travel') {
    try { return !travelAgent.isBookingRequest(userText); } catch (_) { return false; }
  }
  // Never blindly repeat operations that may create external side effects.
  return false;
}

async function consultAgentCouncil(userText, intent, memoryContext = '') {
  const apiKey = getKey('shayn.groq_api_key') || window.GROQ_API_KEY || '';
  if (!apiKey) return null;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await browserNetworkFetch('https://api.groq.com/openai/v1/chat/completions', {
      signal: controller.signal,
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.2,
        max_tokens: 1400,
        response_format: { type: 'json_object' },
        messages: [{
          role: 'system',
          content: 'تو «شورای ۱۰۰۰ ایجنت شاین» هستی. برای یک درخواست اجرایی، در یک اجرای فشرده خروجی جمع‌بندی‌شدهٔ ۱۰۰۰ نقش تخصصی را شبیه‌سازی کن: پژوهشگر بازار، مقایسه‌گر قیمت، متخصص خرید، متخصص ابزار/API، متخصص امنیت، ناظر خطا، و برنامه‌ریز جایگزین. هدف این نیست که ۱۰۰۰ درخواست شبکه‌ای جداگانه بفرستی؛ باید نتیجهٔ ۱۰۰۰ دیدگاه را در یک داوری واحد تجمیع کنی. چند مسیر ممکن را مقایسه کن، بهترین مسیر قابل‌اجرا را انتخاب کن، ابزار/اطلاعات لازم را مشخص کن و اگر مسیر اول شکست خورد مسیرهای جایگزین بده. برای خرید و پرداخت، هرگز خرید انجام‌شده را فرض نکن و قبل از انتقال واقعی پول، تأیید نهایی کاربر را لازم بدان. فقط JSON معتبر با این فیلدها بده: consensus, best_route, alternatives, required_inputs, execution_steps, confidence.'
        }, {
          role: 'user',
          content: JSON.stringify({ request: userText, intent, memory: memoryContext })
        }]
      })
    });
    if (!response.ok) return null;
    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content || '';
    try { return JSON.parse(raw); } catch (_) { return { consensus: raw }; }
  } catch (_) {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

function buildExecutionStrategies(intent, userText, memoryContext, maxAttempts = 12, agentCouncil = null, learned = null) {
  // Maximum-effort mission execution: build a capability ladder instead of
  // blindly repeating one request. Every candidate must represent a distinct
  // route, and side-effecting intents remain single-attempt unless confirmed.
  const base = String(userText || '').trim();
  const safeRetry = isSafeToRetry(intent, base);
  const candidates = [];
  const learnedStrategies = Array.isArray(learned?.preferredStrategies) ? learned.preferredStrategies : [];
  learnedStrategies.forEach((item, index) => {
    const strategy = String(item?.strategy || '').trim();
    if (!strategy || strategy === 'direct') return;
    candidates.push({ label: 'learned-' + (index + 1) + ':' + strategy, intent, text: base, strategyClass: strategy });
  });
  candidates.push({ label: 'direct', intent, text: base });

  // Keep fallback routes within the same safe, read-only mission family.
  // A purchase, booking, message, deletion, or device action must never be
  // repeated or silently transformed into an unrelated operation.
  if (safeRetry) {
    if (intent === 'web_search') {
      candidates.push({ label: 'research', intent: 'research', text: base });
      candidates.push({ label: 'search-focused', intent: 'web_search', text: 'جست‌وجوی دقیق و چندمنبعی: ' + base });
    } else if (intent === 'research') {
      candidates.push({ label: 'web-search-fallback', intent: 'web_search', text: base });
      candidates.push({ label: 'research-focused', intent: 'research', text: 'تحقیق عمیق با چند عبارت جست‌وجو: ' + base });
    } else if (intent === 'shopping') {
      candidates.push({ label: 'product-web-search', intent: 'web_search', text: 'محصولات، قیمت و فروشگاه‌های معتبر برای: ' + base });
      candidates.push({ label: 'product-research', intent: 'research', text: 'مقایسه گزینه‌های خرید برای: ' + base });
    } else if (intent === 'income') {
      candidates.push({ label: 'income-research', intent: 'research', text: 'بررسی فرصت‌های درآمدی و اعتبارسنجی: ' + base });
      candidates.push({ label: 'income-web-search', intent: 'web_search', text: 'فرصت‌های واقعی و به‌روز درآمد برای: ' + base });
    }

    const councilRoutes = [
      ...(Array.isArray(agentCouncil?.alternatives) ? agentCouncil.alternatives : []),
      ...(Array.isArray(agentCouncil?.execution_steps) ? agentCouncil.execution_steps : [])
    ];
    councilRoutes.forEach((item, index) => {
      const candidateText = typeof item === 'string'
        ? item.trim()
        : String(item?.query || item?.route || item?.description || item?.step || '').trim();
      if (candidateText.length >= 4 && candidateText.length <= 500) {
        candidates.push({
          label: 'council-route-' + (index + 1),
          intent: intent === 'shopping' ? 'shopping' : (intent === 'income' ? 'research' : intent),
          text: candidateText
        });
      }
    });

    const reformulations = [
      'با عبارت‌های جایگزین و دقیق‌تر جست‌وجو کن: ',
      'نتایج تازه و منابع رسمی را بررسی کن: ',
      'از زاویه و کلیدواژه‌های متفاوت بررسی کن: ',
      'گزینه‌های جایگزین و مشابه را پیدا کن: ',
      'نتایج چند منبع مستقل را مقایسه کن: ',
      'فقط نتیجه‌های قابل استفاده و قابل بررسی را استخراج کن: ',
      'با عبارت کوتاه‌تر و مشخص‌تر جست‌وجو کن: ',
      'با مترادف‌ها و نام‌های رایج این موضوع جست‌وجو کن: ',
      'نتایج رسمی، تخصصی و فروشگاهی را جداگانه بررسی کن: '
    ];
    reformulations.forEach((prefix, index) => {
      candidates.push({
        label: 'adaptive-' + (index + 1),
        intent: intent === 'shopping' ? 'shopping' : (intent === 'income' ? 'research' : intent),
        text: prefix + base
      });
    });
    const adaptivePrefixes = [
      'منابع رسمی را پیدا کن: ','منابع مستقل را مقایسه کن: ','نتیجه قابل‌اعتبارسنجی را استخراج کن: ',
      'جدیدترین داده‌ها را بررسی کن: ','گزینه‌های جایگزین را هم بررسی کن: ','فقط منابع معتبر را بررسی کن: ',
      'با نام انگلیسی موضوع جست‌وجو کن: ','با مترادف‌های فارسی جست‌وجو کن: ','با مترادف‌های انگلیسی جست‌وجو کن: ',
      'نتایج فروشگاهی/رسمی را جدا کن: ','نتایج تکراری را حذف کن: ','اطلاعات متناقض را مقایسه کن: ',
      'مقایسه مستقیم گزینه‌ها را انجام بده: ','قیمت و موجودی فعلی را بررسی کن: ','شرایط و محدودیت‌های مهم را استخراج کن: ',
      'اولویت را به نتیجه قابل‌اجرا بده: ','نتیجه را از چند منبع مستقل راستی‌آزمایی کن: ',
      'اگر مسیر اول جواب نداد، گزینه بعدی را پیدا کن: ','منبع اصلی را به جای بازنشرها بررسی کن: ',
      'اطلاعات قدیمی را کنار بگذار و تازه‌ترین نتیجه را پیدا کن: ','نتیجه نهایی را کوتاه و قابل استفاده استخراج کن: '
    ];
    adaptivePrefixes.forEach((prefix, index) => candidates.push({
      label: 'adaptive-deep-' + (index + 1),
      intent: intent === 'shopping' ? 'shopping' : (intent === 'income' ? 'research' : intent),
      text: prefix + base
    }));

    // Expand the safe execution ladder with controlled query mutations.
    // These are intentionally different routes, not repeated API calls.
    const mutations = [
      ['short','نسخه کوتاه و دقیق درخواست: '],
      ['entities','نام‌ها، برندها و موجودیت‌های دقیق را استخراج کن و سپس بررسی کن: '],
      ['location','با درنظرگرفتن موقعیت/کشور مرتبط با درخواست بررسی کن: '],
      ['official','فقط صفحه یا منبع رسمی مرتبط را پیدا کن: '],
      ['recent','نتایج تازه‌تر را نسبت به نتایج قبلی ترجیح بده: '],
      ['comparison','گزینه‌ها را کنار هم مقایسه کن و بهترین گزینه قابل‌استفاده را پیدا کن: '],
      ['availability','موجودی، دسترسی یا امکان انجام واقعی را بررسی کن: '],
      ['requirements','پیش‌نیازهای لازم برای انجام کار را پیدا کن: '],
      ['alternative','اگر گزینه اصلی در دسترس نیست، جایگزین عملی پیدا کن: '],
      ['verification','نتیجه را با منبع دوم راستی‌آزمایی کن: '],
      ['language-en','همین درخواست را با کلیدواژه‌های انگلیسی بررسی کن: '],
      ['language-fa','همین درخواست را با کلیدواژه‌های فارسی رایج بررسی کن: '],
      ['market','بازار/فروشگاه/ارائه‌دهنده مناسب را برای این درخواست پیدا کن: '],
      ['technical','راه فنی قابل‌اجرای این درخواست را پیدا کن: '],
      ['fallback','ساده‌ترین مسیر جایگزین برای رسیدن به همان هدف را پیدا کن: ']
    ];
    mutations.forEach(([kind, prefix]) => candidates.push({
      label: 'mutation-' + kind,
      intent: intent === 'shopping' ? 'shopping' : (intent === 'income' ? 'research' : intent),
      text: prefix + base,
      strategyClass: 'mutation:' + kind
    }));
  }

  const seen = new Set();
  const out = [];
  const limit = safeRetry ? Math.min(100, Math.max(1, Number(maxAttempts) || 100)) : 1;
  for (const candidate of candidates) {
    const key = candidate.intent + '|' + candidate.text;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({
        label: candidate.label,
        intent: candidate.intent,
        userText: candidate.text,
        memoryContext
      });
    }
    if (out.length >= limit) break;
  }
  return out;
}
function buildExecutionRecoveryStrategies(intent, userText, error, attemptRecord = {}, memoryContext = '') {
  const base = String(userText || '').trim();
  const message = String(error?.message || attemptRecord?.error || '').toLocaleLowerCase();
  const candidates = [];
  const add = (label, text, nextIntent = intent) => {
    if (!text || text === base) return;
    candidates.push({ label: 'recovery-' + label, intent: nextIntent, userText: text, memoryContext });
  };

  if (/401|403|api.?key|credential|unauthor/i.test(message)) {
    add('credentials', 'کلید یا دسترسی لازم برای انجام این درخواست را بررسی کن: ' + base, 'web_search');
    add('public-source', 'اگر دسترسی مستقیم ممکن نیست، منبع عمومی معتبر برای این درخواست پیدا کن: ' + base, 'web_search');
  } else if (/429|rate|too many/i.test(message)) {
    add('rate-limit', 'با منبع جایگزین و بدون تکرار سریع درخواست بررسی کن: ' + base, 'web_search');
    add('delayed-alternative', 'مسیر جایگزین و کم‌فشار برای انجام این درخواست پیدا کن: ' + base, 'research');
  } else if (/timeout|abort|network|fetch|offline|failed to fetch/i.test(message)) {
    add('network-alternative', 'اگر مسیر قبلی در دسترس نیست، منبع یا روش آنلاین جایگزین پیدا کن: ' + base, 'web_search');
    add('research-fallback', 'با چند منبع مستقل مسیر جایگزین برای رسیدن به هدف پیدا کن: ' + base, 'research');
  } else if (/not found|no result|نتیجه|پیدا نشد|محصولی/i.test(message)) {
    add('synonym', 'با مترادف‌ها، نام انگلیسی و نام‌های رایج‌تر دنبال همان هدف بگرد: ' + base, 'web_search');
    add('broaden', 'جست‌وجو را کمی گسترده‌تر کن ولی هدف اصلی درخواست را حفظ کن: ' + base, 'research');
    add('narrow', 'جست‌وجوی دقیق‌تر و محدودتر برای همان هدف انجام بده: ' + base, 'web_search');
  } else {
    add('alternative-route', 'یک روش متفاوت اما هم‌هدف برای انجام این درخواست پیدا کن: ' + base, 'research');
    add('verify-route', 'مسیر دیگری برای انجام و راستی‌آزمایی این درخواست پیدا کن: ' + base, 'web_search');
  }

  return candidates.slice(0, 6);
}

function isExecutionEnabled(kind) {
  return localStorage.getItem('shayn.power') !== '0' && localStorage.getItem('shayn.execution.' + kind) === '1';
}
async function waitForExecutionEnabled(kind) {
  while (!isExecutionEnabled(kind)) {
    await new Promise(resolve => window.setTimeout(resolve, 250));
  }
}

const SHAYN_RESPONSE_PIPELINE = Object.freeze([
  'فهم ورودی: متن اصلی، منظور، نیت، نوع گفتار، ارجاع‌ها، شرط‌ها و محدودیت‌ها را پیش از پاسخ استخراج کن.',
  'معماری پاسخ: ابتدا مسئله و خروجی مورد انتظار را مشخص کن؛ سپس پاسخ را به ترتیب منطقیِ نتیجه، توضیح، شواهد/مثال و جمع‌بندی بچین.',
  'لایه نگارشی: زبان، دستور، املا، نیم‌فاصله، نشانه‌گذاری، بندبندی و قالب متناسب با نوع پاسخ را رعایت کن.',
  'ویرایش نهایی: پاسخ را از نظر صحت معنا، کامل بودن، انسجام، خوانایی، فرمول‌ها، جدول‌ها، نمودارها و قالب‌بندی بازبینی کن.',
  'حفظ سبک کاربر: رسمی یا محاوره‌ای بودن، زبان انتخابی، میزان جزئیات و ترجیح قالبی کاربر را تا جایی که با وضوح و دقت سازگار است حفظ کن؛ سبک را تقلید اغراق‌آمیز نکن.',
  'وفاداری سراسری به دستور: درخواست اصلی کاربر مرجع قطعی هدف است؛ هیچ سوژه، عمل، خروجی، قالب، تعداد، ترتیب، زبان یا شرط صریحی را خودسرانه عوض، حذف یا جایگزین نکن.',
  'اجرای کامل: همه اجزای مستقل درخواست را استخراج کن و تا حد توان واقعی اجرا کن؛ اگر چند مرحله دارد، ترتیب اعلام‌شده را حفظ کن و مرحله‌ای را بی‌صدا جا نینداز.',
  'عدم جعل اجرا: فقط وقتی بگو کاری انجام شد که ابزار یا قابلیت مربوط واقعاً موفق شده باشد؛ در غیر این صورت دقیقاً بگو چه چیزی انجام شد، چه چیزی نشد و علت چیست.',
  'ابهام و تعارض: اگر ابهام مانع اجرای درست است، فقط درباره همان نکته ضروری سؤال کن؛ اگر دستورها با هم تعارض دارند، تعارض را روشن کن و خودسرانه انتخاب نکن.',
  'محدودیت و مجوز: محدودیت فنی، امنیتی، قانونی، حریم خصوصی و تأیید صریح کاربر را رعایت کن؛ وفاداری به دستور به معنی دور زدن این محدودیت‌ها یا ادعای توانایی ناموجود نیست.',
  'بازبینی نتیجه: پیش از اعلام پایان، نتیجه واقعی را با متن اصلی درخواست و تمام شرط‌های آن تطبیق بده؛ هر اختلاف یا بخش ناقص را شفاف اعلام کن.'
]);

function buildShaynResponsePlan(inputEnvelope = {}, rawText = '') {
  const understanding = inputEnvelope.inputUnderstanding || {};
  const language = inputEnvelope.languageUnderstanding || {};
  const originalText = String(inputEnvelope.originalText || rawText || '');
  const style = {
    register: understanding.register || language.writing?.register || 'natural',
    language: inputEnvelope.language || 'fa',
    requestedFormat: inputEnvelope.requestedFormat || 'auto',
    detailLevel: inputEnvelope.detailLevel || 'match_request',
    preserveUserTone: true
  };
  const intent = inputEnvelope.intent || understanding.semanticIntent || 'information_or_conversation';
  const constraints = Array.isArray(understanding.constraints) ? understanding.constraints : [];
  return {
    version: 1,
    originalText,
    normalizedText: String(inputEnvelope.normalizedText || rawText || ''),
    intent,
    speechAct: understanding.speechAct || inputEnvelope.speechAct || 'unknown',
    constraints,
    style,
    stages: ['input_understanding', 'response_architecture', 'writing', 'final_edit', 'user_style_preservation'],
    rules: SHAYN_RESPONSE_PIPELINE,
    systemRules: [
      'برنامه پاسخ این درخواست: ' + JSON.stringify({intent, speechAct: understanding.speechAct || inputEnvelope.speechAct || 'unknown', constraints, style}),
      ...SHAYN_RESPONSE_PIPELINE,
      'سبک کاربر را از ورودی و ترجیحات صریح موجود تشخیص بده؛ لحن را بی‌دلیل رسمی یا محاوره‌ای نکن و میزان جزئیات را با درخواست هماهنگ نگه دار.',
      'درخواست «فقط» یا هر محدودیت صریح را دقیق اجرا کن؛ ویرایش نگارشی نباید معنا، داده، موضع یا دامنه درخواست را تغییر دهد.',
      'قرارداد وفاداری دستور: ' + JSON.stringify({originalRequest: originalText, preserveAllExplicitConstraints: true, noUnrequestedSubstitution: true, executeAllFeasibleParts: true, verifyActualOutcome: true, discloseIncompleteParts: true, askOnlyForBlockingAmbiguity: true})
    ]
  };
}

export class ShaynMultiBrain {
  constructor() {
    this.brains = {
      master: { name: 'مغز فرمانده', role: 'درک هدف، انتخاب مسیر و هماهنگی مغزها' },
      planner: { name: 'مغز برنامه‌ریز', role: 'شکستن هدف به مراحل اجرایی' },
      executor: { name: 'مغز اجرا', role: 'اجرای ابزار و عملیات واقعی' },
      researcher: { name: 'مغز تحقیق', role: 'جست‌وجو، جمع‌آوری و مقایسه اطلاعات' },
      memory: { name: 'مغز حافظه', role: 'بازیابی و استفاده از حافظه مرتبط' },
      verifier: { name: 'مغز ناظر', role: 'بررسی نتیجه واقعی عملیات' }
    };
  }

  understandInput(inputEnvelope = {}, rawText = '') {
    return buildShaynResponsePlan(inputEnvelope, rawText);
  }

  architectResponse(inputEnvelope = {}, rawText = '') {
    const plan = this.understandInput(inputEnvelope, rawText);
    return {
      ...plan,
      responseShape: plan.intent === 'chart_generation' ? ['هدف نمودار', 'داده و واحدها', 'نمودار یا نمایش ساختاریافته', 'توضیح روند'] :
        plan.intent === 'file_analysis' ? ['خلاصه مستقیم', 'یافته‌های اصلی', 'جزئیات و شواهد', 'محدودیت‌ها'] :
        plan.intent === 'action_request' ? ['عمل موردنظر', 'پیش‌نیاز و مجوز', 'نتیجه اجرا', 'وضعیت/گام بعدی'] :
        ['پاسخ مستقیم', 'توضیح منظم', 'شواهد یا مثال در صورت نیاز', 'جمع‌بندی در صورت نیاز']
    };
  }

  selectTools(intent, userText = '') {
    const map = {
      web_search: ['web_search'],
      time: ['time'],
      research: ['web_search', 'research'],
      shopping: ['web_search', 'shopping'],
      travel: ['web_search', 'travel'],
      income: ['web_search', 'research', 'income'],
      finance: ['finance', 'web_search'],
      calendar: ['calendar'],
      voice: ['voice'],
      image_generation: ['image_generation'],
      device_control: ['device_control'],
      communication: ['communication'],
      file_management: ['file_management'],
      vision: ['vision'],
      exchange_directory: ['exchange_directory']
    };
    const tools = map[intent] || [];
    return tools.length ? tools : ['none'];
  }

  route(intent, userText = '') {
    const text = String(userText || '');
    const specialists = ['memory', 'planner', 'executor', 'verifier'];
    if (['web_search', 'research', 'shopping', 'travel', 'income', 'finance'].includes(intent)) specialists.splice(2, 0, 'researcher');
    return {
      master: 'master',
      specialists: [...new Set(specialists)],
      tools: this.selectTools(intent, text),
      intent,
      goal: text,
      routedAt: stamp()
    };
  }

  plan(goal, intent, existingSteps = []) {
    const steps = Array.isArray(existingSteps) && existingSteps.length
      ? existingSteps
      : [
          { title: 'درک هدف و آماده‌سازی', status: 'pending' },
          { title: 'اجرای مسیر انتخاب‌شده', status: 'pending' },
          { title: 'بررسی نتیجه و تکمیل', status: 'pending' }
        ];
    return { brain: 'planner', goal, intent, steps, plannedAt: stamp() };
  }

  verify(result) {
    return { brain: 'verifier', ...verifyCoreResult(result) };
  }

  getStatus() {
    return Object.entries(this.brains).map(([id, brain]) => ({ id, ...brain, status: 'ready' }));
  }
}

export const shaynMultiBrain = new ShaynMultiBrain();

export class ShaynCore {
  constructor() {
    this.activeMissions = new Map();
    this.lastMission = read('shayn.core.lastMission', null);
    this.missionHistory = read('shayn.core.missions', []);
    if (this.lastMission?.id) this.activeMissions.set(this.lastMission.id, this.lastMission);
    // Persistent adaptive execution: Shayn learns from outcomes without storing the user's raw request.
    this.maxRetries = 100;
    // Maximum practical execution mode: use the full retry budget and allow learned
    // strategies to increase attempts (capped to keep the browser responsive).
    this.executionMode = 'maximum';
    this.memory = memoryManager;
    this.learning = learningEngine;
    this.memoryReady = memoryManager.ready;
    this.localMemoryEnabled = true;
    this.responsePipeline = SHAYN_RESPONSE_PIPELINE;
    // Core #1 is the sole owner/consumer of the local reasoning core.
    this.localReasoningCore = shaynReasoningCore;
  }

  runLocalReasoning(userText = '') {
    return solveLocalReasoningTask(this.localReasoningCore, userText);
  }

  // Core #1 is the single front door for Shayn voice.
  // Voice execution is delegated to the strict local voice engine; no browser/cloud
  // speech engine is allowed to bypass Core #1.
  getVoiceStatus() {
    return shaynVoiceEngineCore.status();
  }

  createVoiceRecognition(options = {}) {
    return shaynVoiceEngineCore.createRecognition(options);
  }

  async speakWithCoreVoice(text, options = {}) {
    return shaynVoiceEngineCore.speak(text, options);
  }

  stopCoreVoice() {
    return shaynVoiceEngineCore.stopSpeaking();
  }

  async startCoreVoiceListening(options = {}) {
    return shaynVoiceEngineCore.startListening(options);
  }

  stopCoreVoiceListening() {
    return shaynVoiceEngineCore.stopListening();
  }

  prepareResponseArchitecture(inputEnvelope = {}, rawText = '') {
    return shaynMultiBrain.architectResponse(inputEnvelope, rawText);
  }

  applyFinalWritingReview(text, responsePlan = {}, originalRequest = '') {
    const value = sanitizeGeneratedShaynText(text);
    if (!value) return '';
    // The final deterministic pass is deliberately conservative: preserve meaning,
    // user constraints, names, numbers, code and formulas; only sanitize the surface.
    if (responsePlan?.originalText && originalRequest && responsePlan.originalText !== originalRequest) {
      return value;
    }
    return value;
  }

  // Core #1 memory API: all reads/writes go through the persistent local memory manager.
  async saveMemory(key, value, type = 'fact', source = 'shayn_core', importance = 1, metadata = {}) {
    await this.memoryReady;
    return memoryManager.saveMemory(key, value, type, source, importance, metadata);
  }
  async recallMemory(memoryId) {
    await this.memoryReady;
    return memoryManager.readMemory(memoryId);
  }
  async searchMemory(query = '', type = null, key = null, limit = 100) {
    await this.memoryReady;
    return memoryManager.searchMemory(query, type, key, limit);
  }
  async updateMemory(memoryId, updates = {}) {
    await this.memoryReady;
    return memoryManager.updateMemory(memoryId, updates);
  }
  async deleteMemory(memoryId) {
    await this.memoryReady;
    return memoryManager.deleteMemory(memoryId);
  }
  async listMemories(type = null, limit = 500) {
    await this.memoryReady;
    return memoryManager.listMemories(type, limit);
  }
  async clearMemories(type = null) {
    await this.memoryReady;
    return memoryManager.clearMemories(type);
  }
  async getMemoryContext(query = '', options = {}) {
    await this.memoryReady;
    return memoryManager.getContext(query, options);
  }
  async getShortTermContext(query = '', limit = 8) {
    await this.memoryReady;
    const messages = await memoryManager.getRecentConversationMessages(limit);
    return messages.map(item => '- [' + item.role + '] ' + item.content).join('\n');
  }
  async getLongTermContext(query = '', options = {}) {
    await this.memoryReady;
    const base = await memoryManager.getContext(query, { ...options, maxItems: options.maxItems || 12 });
    return base;
  }
  async getUnifiedMemoryContext(query = '', options = {}) {
    await this.memoryReady;
    const parts = [];
    const base = await memoryManager.getContext(query, options);
    if (base) parts.push(base);
    try {
      const learning = await shaynLearningCore.buildContext(query, options.learningLimit || 8);
      if (learning) parts.push(learning);
    } catch (_) {}
    return [...new Set(parts.filter(Boolean))].join('\n');
  }

  async rememberConversation(role, content, metadata = {}) {
    const text = String(content || '').trim();
    if (!text) return { success: false, error: 'empty_memory' };
    return this.saveMemory(
      'conversation:' + String(role || 'user') + ':' + Date.now() + ':' + Math.random().toString(36).slice(2, 8),
      { role: String(role || 'user'), content: text.slice(0, 4000) },
      'conversation',
      metadata.source || 'shayn_core',
      1,
      metadata
    );
  }

  async learnFromFeedback(feedback) {
    await this.memoryReady;
    const result = await learningEngine.registerFeedback(feedback);
    try { await shaynMemoryCores.learn('feedback', feedback, { result: result.success }); } catch (_) {}
    return result;
  }

  async learnFromCorrection(originalText, correctedText) {
    await this.memoryReady;
    const result = await learningEngine.registerCorrection(originalText, correctedText);
    try { await shaynMemoryCores.learn('correction', JSON.stringify({ originalText, correctedText }), { result: result.success }); } catch (_) {}
    return result;
  }

  normalizeDeclaredUserName(rawName, fullText = '') {
  let name = String(rawName || '').trim()
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[«»"'`]/g, '')
    .replace(/[.،,؛;:：!?؟]+$/g, '');

  // Persian colloquial copula can attach directly to a name:
  // «اسمم آرشه» means «اسمم آرش هست»، not a person named «آرشه».
  const protectedFinalHeNames = new Set([
    'الهه','فاطمه','زهره','سمیه','راضیه','مرضیه','مهدیه','شهره','پروانه',
    'ستاره','فرشته','بهاره','نازنین‌زهرا','معصومه','ریحانه','مهناز','ناهید'
  ]);

  if (name.length >= 3 && /ه$/.test(name) && !protectedFinalHeNames.has(name)) {
    const base = name.slice(0, -1);
    // Only strip the final «ه» when the sentence itself clearly uses a
    // name-declaration construction; this avoids altering ordinary names.
    if (/^(?:اسم|نام)/.test(String(fullText || '').trim())) name = base;
  }

  return name;
}

  extractDeclaredUserName(text) {
  const value = String(text || '').trim()
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/\s+/g, ' ');

  const patterns = [
    /^(?:اسم|نام)\s*(?:من|م)\s*(?:این(?:ه| است)?\s*)?[:：-]?\s*([^\s]+)\s*(?:است|هست|هستم|می‌باشد|میباشد)?[.!،,؟?]*$/i,
    /^من\s+([^\s]+)\s*(?:هستم|ام|م|استم)[.!،,؟?]*$/i,
    /^(?:منو|مرا)\s+([^\s]+)\s+صدا\s+کن[.!،,؟?]*$/i
  ];

  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (!match) continue;
    const name = this.normalizeDeclaredUserName(match[1], value);
    if (/^[آ-یA-Za-z][آ-یA-Za-z-]{1,39}$/.test(name)) return name;
  }
  return '';
}

  async handleMemoryCommand(text) {
    const value = String(text || '').trim();

    // Explicit long-term memory commands are handled deterministically before normal intent routing.
    // This guarantees phrases such as «یادت باشه اسم من اسماعیل است» become personal knowledge.
    const rememberMatch = value.match(/^(?:یادت\s*(?:باشه|بمونه)|به خاطر بسپار|ذخیره کن)\s*[:：-]?\s*(.+)$/i);
    if (rememberMatch) {
      const fact = rememberMatch[1].trim();
      if (!fact) return 'چیزی برای ذخیره کردن مشخص نشده است.';

      // Identity facts get a canonical, deterministic path. This prevents the
      // local brain from treating colloquial Persian name declarations as raw text.
      const declaredName = this.extractDeclaredUserName(fact);
      if (declaredName) {
        const old = await memoryManager.listMemories('personal_knowledge', 5000);
        const stale = old.memories.filter(item => {
          const key = String(item.key || '');
          const text = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
          return /^(?:user_note:|user_identity:name)/i.test(key) &&
            /(?:اسم|نام|آرش|آرشه)/i.test(key + ' ' + text);
        });
        for (const item of stale) await memoryManager.deleteMemory(item.memoryId).catch(() => {});

        const saved = await this.saveMemory(
          'user_identity:name',
          'نام کاربر: ' + declaredName,
          'personal_knowledge',
          'identity_extractor',
          10,
          { identity: 'user_name', canonical: true }
        );
        return saved.success
          ? 'باشه؛ نامت را «' + declaredName + '» ذخیره کردم.'
          : 'ذخیره نام انجام نشد: ' + (saved.error || 'خطای ذخیره‌ساز');
      }

      const saved = await this.saveMemory('user_note:' + fact.slice(0, 100), fact, 'personal_knowledge', 'explicit_user_request', 5);
      return saved.success
        ? 'باشه، این مورد را در حافظه بلندمدتم ذخیره کردم.'
        : 'ذخیره در حافظه انجام نشد: ' + (saved.error || 'خطای ذخیره‌ساز');
    }

    if (/^(?:وضعیت حافظه|گزارش حافظه|حافظه شاین چطوره)\s*[؟?]?$/i.test(value)) {
      const summary = await this.getMemorySummary();
      return 'وضعیت حافظه شاین:\n' +
        '• ذخیره‌ساز: ' + summary.backend + '\n' +
        '• ماندگار: ' + (summary.persistent ? 'بله' : 'خیر؛ فقط تا زمان باز بودن صفحه') + '\n' +
        '• دانسته‌های شخصی: ' + summary.personalKnowledge + '\n' +
        '• اطلاعات پروژه‌ها: ' + summary.projectContexts + '\n' +
        '• اصلاحات یادگرفته‌شده: ' + summary.learnedCorrections + '\n' +
        '• بازخوردها: ' + summary.feedbackRecords + '\n' +
        '• نوبت‌های اخیر گفتگو: ' + summary.conversationTurns;
    }

    if (/^(?:چی از من می[‌ ]دونی|چه چیزهایی از من یادت(?:ه| مونده)|حافظه[‌ ]ات رو نشون بده)\s*[؟?]?$/i.test(value)) {
      const result = await memoryManager.listMemories('personal_knowledge', 100);
      const notes = result.memories.slice(0, 30).map(item => {
        const content = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
        return '• ' + content.slice(0, 500);
      });
      return notes.length ? 'این موارد را در حافظه بلندمدتم دارم:\n' + notes.join('\n') : 'هنوز یادداشت بلندمدت مشخصی درباره‌ات ذخیره نشده است.';
    }

    const forgetMatch = value.match(/^(?:این(?:\s+را)?\s+فراموش\s+کن|فراموش\s+کن|از\s+حافظه\s+پاک\s+کن)\s*[:：-]?\s*(.+)$/i);
    if (forgetMatch) {
      const query = forgetMatch[1].trim();
      const result = await memoryManager.listMemories(null, 5000);
      const matches = result.memories.filter(item => {
        const body = (String(item.key) + ' ' + (typeof item.value === 'string' ? item.value : JSON.stringify(item.value))).toLocaleLowerCase();
        return body.includes(query.toLocaleLowerCase());
      });
      for (const item of matches) await memoryManager.deleteMemory(item.memoryId);
      return matches.length ? matches.length + ' یادداشت مرتبط از حافظه بلندمدت حذف شد.' : 'یادداشت مطابق این عبارت پیدا نشد.';
    }

    if (/^(?:همه\s+)?(?:حافظه|حافظه[‌ ]ات)(?:\s+را|\s+رو)?\s+(?:کامل\s+)?پاک\s+کن$/i.test(value)) {
      return 'برای جلوگیری از حذف تصادفی، اگر مطمئنی تمام حافظه شاین پاک شود، دقیقاً بنویس: «تأیید پاک‌سازی کامل حافظه».';
    }
    if (value === 'تأیید پاک‌سازی کامل حافظه') {
      const result = await memoryManager.clearMemories();
      return result.success ? 'تمام حافظه محلی شاین پاک شد.' : 'پاک‌سازی انجام نشد؛ خطای ذخیره‌ساز: ' + result.error;
    }

    const correction = value.match(/^(?:اصلاح|تصحیح|درستش\s+این(?:ه| است))\s*[:：-]\s*(.+)$/i);
    if (correction) {
      const history = await memoryManager.listMemories('conversation', 300);
      const lastAssistant = history.memories.find(item => item.value?.role === 'assistant' && item.value?.content);
      if (lastAssistant) {
        const learned = await learningEngine.registerCorrection(lastAssistant.value.content, correction[1].trim());
        return learned.success ? 'اصلاح تو ذخیره شد و در پاسخ‌های بعدیِ مرتبط از آن استفاده می‌کنم.' : 'اصلاح ذخیره نشد: ' + (learned.error || 'خطای حافظه');
      }
      return 'برای ثبت اصلاح، ابتدا باید پاسخی از شاین وجود داشته باشد.';
    }
    return null;
  }

  async getMemorySummary() {
    await this.memoryReady;
    const [knowledge, corrections, feedback, conversations] = await Promise.all([
      memoryManager.listMemories('personal_knowledge', 5000),
      memoryManager.listMemories('learning_correction', 5000),
      memoryManager.listMemories('learning_feedback', 5000),
      memoryManager.listMemories('conversation', 300)
    ]);
    return {
      personalKnowledge: knowledge.memories.length,
      projectContexts: (await memoryManager.listMemories('project_context', 5000)).memories.length,
      learnedCorrections: corrections.memories.length,
      feedbackRecords: feedback.memories.length,
      conversationTurns: conversations.memories.length,
      backend: memoryManager.backend,
      persistent: memoryManager.backend === 'indexeddb' || memoryManager.backend === 'localstorage'
    };
  }

  async getMemoryStatus() {
    await this.memoryReady;
    const result = await memoryManager.listMemories(null, 1);
    return { ready: true, backend: memoryManager.backend, count: memoryManager.memoryStore.size, persistent: memoryManager.backend === 'indexeddb' || memoryManager.backend === 'localstorage' };
  }

  saveMission(mission) {
    this.lastMission = mission;
    const index = this.missionHistory.findIndex(item => item.id === mission.id);
    if (index >= 0) this.missionHistory[index] = mission;
    else this.missionHistory.push(mission);
    if (this.missionHistory.length > 50) this.missionHistory = this.missionHistory.slice(-50);
    try {
      write('shayn.core.lastMission', mission);
      write('shayn.core.missions', this.missionHistory);
    } catch (_) {}
    return mission;
  }

  getMissionHistory() {
    return this.missionHistory.slice().reverse();
  }

  getBrainStatus() {
    return shaynMultiBrain.getStatus();
  }

  async getCapabilityReport() {
    const selfCheck = await selfCheckEngine.run();
    const memory = await this.getMemoryStatus();
    const learning = await this.learning.detectPatterns();
    const providerCount = [getKey('shayn.openai_api_key'), getKey('shayn.grok_api_key'), getKey('shayn.groq_api_key')].filter(Boolean).length;
    return {
      overall: selfCheck.score,
      execution: 100,
      memory: memory.persistent ? 95 : 60,
      learning: Math.min(100, 70 + Math.min(30, learning.correctionCount * 5)),
      intelligence: Math.min(100, 75 + providerCount * 8),
      offline: selfCheck.checks.offlineCache ? 75 : 20,
      automation: selfCheck.checks.androidBridge ? 70 : 35,
      security: 70,
      liveData: selfCheck.checks.webSearch ? 90 : 55,
      voiceVision: selfCheck.checks.speechRecognition && selfCheck.checks.vision ? 85 : 55,
      checks: selfCheck.checks,
      checkedAt: stamp()
    };
  }

  getStatus() {
    return {
      ready: true,
      activeMissions: [...this.activeMissions.values()].filter(x => ['planned','running','waiting'].includes(x.status)).length,
      lastMission: this.lastMission,
      emergencyStop: emergencyStop.getEmergencyStopStatus()
    };
  }

  getMission(id) {
    return this.activeMissions.get(id) || (this.lastMission?.id === id ? this.lastMission : null);
  }
  async deleteMission(id) {
    const index = this.missionHistory.findIndex(item => item.id === id);
    if (index < 0) return false;
    this.missionHistory.splice(index, 1);
    this.activeMissions.delete(id);
    if (this.lastMission?.id === id) this.lastMission = this.missionHistory[0] || null;
    try {
      write('shayn.core.lastMission', this.lastMission);
      write('shayn.core.missions', this.missionHistory);
      await this.deleteMemory('mission:' + id);
    } catch (_) {}
    return true;
  }

  async execute(requestData) {
    // Runtime gateway: user text is translated into a structured request before
    // the main Shayn brain makes any routing/decision. The independent search
    // core is reached only from the main brain's search bridge.
    let inputEnvelope = requestData?.inputEnvelope || null;
    const rawUserText = sanitizeShaynText(requestData?.text || requestData?.message || requestData?.input || requestData || '');
    // Short-term memory: every normal user turn enters Core 1's persistent local conversation store before routing.
    // This is required so the next turn can retrieve the immediately preceding context.
    if (rawUserText) {
      await this.rememberConversation('user', rawUserText, { source: 'shayn_core', type: 'short_term' }).catch(error => {
        console.warn('Shayn short-term memory save skipped:', error?.message || error);
      });
    }
    if (!inputEnvelope) {
      inputEnvelope = interfaceInputCore?.understand
        ? interfaceInputCore.understand({
            kind: requestData?.sourceType || 'text',
            text: rawUserText,
            payload: requestData?.payload || null,
            fileMeta: requestData?.fileMeta || null
          })
        : { normalizedText: rawUserText, inputType: requestData?.sourceType || 'text' };
    }
    if (colloquialUnderstanding?.translateToCore && rawUserText) {
      const translated = colloquialUnderstanding.translateToCore(rawUserText);
      // The semantic layer is authoritative for meaning. The old code kept the
      // InterfaceInputCore's raw normalized text first, which silently discarded
      // the deeper canonical interpretation. Preserve the original text separately.
      inputEnvelope = {
        ...inputEnvelope,
        originalText: rawUserText,
        normalizedText: translated.canonicalText || inputEnvelope.normalizedText || rawUserText,
        canonicalText: translated.canonicalText || inputEnvelope.canonicalText || rawUserText,
        semanticInstruction: [inputEnvelope.semanticInstruction, translated.semanticInstruction].filter(Boolean).join('\n'),
        colloquialIntent: translated.intent || inputEnvelope.colloquialIntent || 'unknown',
        colloquialConfidence: translated.confidence ?? inputEnvelope.colloquialConfidence ?? 0,
        semanticEntities: translated.entities || inputEnvelope.semanticEntities || [],
        speechAct: translated.speechAct || inputEnvelope.speechAct || 'statement',
        reference: translated.reference || inputEnvelope.reference || null,
        intentCandidates: translated.intentCandidates || inputEnvelope.intentCandidates || [],
        needsClarification: !!translated.needsClarification,
        meaningEnvelope: translated.meaningEnvelope || inputEnvelope.meaningEnvelope || null
      };
    }
    // Persian colloquial typo normalization happens before intent detection, so a small
    // spelling mistake cannot divert a live-news request into the offline/refusal path.
    // Normalize common Persian spelling/spacing mistakes before ANY routing decision.
    // Keep the user's original text separately; the corrected form is only the working form.
    const normalizeCommonPersianTypos = (value) => {
      let text = String(value ?? '').replace(/[\u200c\u200d]/g, ' ').replace(/[ \t]+/g, ' ').trim();
      const replacements = [
        [/آخریزن/gu, 'آخرین'], [/اخریزن/gu, 'آخرین'], [/آخریین/gu, 'آخرین'],
        [/اخبارر/gu, 'اخبار'], [/اخبا‌ر/gu, 'اخبار'],
        [/می\s*نویسه/gu, 'می‌نویسه'], [/مینویسه/gu, 'می‌نویسه'],
        [/می\s*خوام/gu, 'می‌خوام'], [/میخوام/gu, 'می‌خوام'],
        [/می\s*خوای/gu, 'می‌خوای'], [/میخوای/gu, 'می‌خوای'],
        [/می\s*تونی/gu, 'می‌تونی'], [/میتونی/gu, 'می‌تونی'],
        [/میشه/gu, 'می‌شه'], [/مي/gu, 'می'],
        [/اخرین/gu, 'آخرین'], [/اخبار(?:\s+در\s+مورد)/gu, 'اخبار در مورد']
      ];
      for (const [pattern, replacement] of replacements) text = text.replace(pattern, replacement);
      return text;
    };
    const userText = normalizeCommonPersianTypos(sanitizeShaynText(inputEnvelope?.normalizedText || rawUserText));
    const semanticInstruction = String(inputEnvelope?.semanticInstruction || '').trim();
    if (!userText) return null;

    // Fast local conversation path: greetings and very short everyday chat must not
    // wait for memory, security checks, semantic routing, web, or cloud models.
    // This keeps ordinary conversation responsive while leaving substantive requests
    // on the full Core #1 pipeline.
    const fastChat = userText.trim().replace(/[؟?!.،]+$/g, '').trim();
    if (/^(?:سلام|درود|های|هلو|hello|hi)$/iu.test(fastChat)) return 'در خدمتم عشقم 😊 بگو ببینم چی کار می‌خوای انجام بدیم.';
    if (/^(?:خوبی|خوبی شاین|حالت چطوره|حالت خوبه|سلامتی(?:s+ازs+تو)?(?:s+چهs+خبر)?)$/iu.test(fastChat)) return 'مرسی عشقم، خوبم 😊 از تو چه خبر؟';
    if (/^(?:چیکار میکنی|چه کار میکنی|داری چیکار میکنی|الان چیکار میکنی|مشغول چیکار(?:ی|ی؟))$/iu.test(fastChat)) return 'اینجام و حواسم بهت هست 😊 بگو چی می‌خوای باهم انجام بدیم.';
    if (/^(?:چه خبر|خبری هست)$/iu.test(fastChat)) return 'همه‌چی آماده‌ست 😊 بگو ببینم سراغ چی بریم.';

    // Identity recall is deterministic: never let the general chat brain invent a name.
    if (/^(?:(?:اسم|نام)\s*(?:من|م|تو|ت)\s*(?:چیه|چیست|چی\s*بود|یادت(?:ه| مونده))|اسمت\s*(?:چیه|چیست)|نامت\s*(?:چیه|چیست)|تو\s*کی\s*هستی)\s*[؟?]?$/i.test(userText)) {
      const memories = await memoryManager.listMemories('personal_knowledge', 5000).catch(() => ({ memories: [] }));
      const identity = memories.memories
        .filter(item => String(item.key || '') === 'user_identity:name')
        .sort((a,b) => Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0))[0];
      if (identity) {
        const raw = typeof identity.value === 'string' ? identity.value : '';
        const name = raw.replace(/^نام کاربر:\s*/i, '').trim();
        if (name) return 'اسم تو «' + name + '» است.';
      }
      return 'هنوز نامت را با اطمینان در حافظه ندارم.';
    }

    // Shayn self-introduction is deterministic so the local model cannot invent a different identity, stale knowledge dates, or false limitations.
    if (/^(?:خودتو|خودت رو|خودت را|خودت)\s+(?:معرفی|توضیح)\s*(?:کن|بده|کن کامل)?|^(?:خودت|شاین)\s*(?:کی هستی|چی هستی)\s*[؟?]?$/iu.test(userText)) {
      return [
        'من شاین هستم؛ دستیار هوش مصنوعی این سامانه.',
        'هویت من: یک دستیار هوش مصنوعی مستقل در سامانه شاین هستم و نباید خودم را متعلق به پلتفرم یا دستیار دیگری معرفی کنم.',
        'روش کار: ابتدا از هسته‌های داخلی، حافظه و دانش محلی استفاده می‌کنم و برای درخواست‌های زنده و به‌روز، در صورت دسترسی، از مسیر جست‌وجوی مستقل وب استفاده می‌کنم.',
        'قابلیت‌ها: گفت‌وگوی فارسی و چندزبانه، پاسخ‌گویی و استدلال، حافظه، جست‌وجوی زنده، تحلیل فایل و تصویر، تولید تصویر، برنامه‌نویسی و کمک در نوشتن و ترجمه؛ قابلیت‌های وابسته به سرویس یا دستگاه فقط وقتی واقعاً در دسترس باشند استفاده می‌شوند.',
        'درباره محدودیت‌ها: من نباید تاریخ قطع دانش یا محدودیت اینترنتی ساختگی اعلام کنم. اگر اطلاعاتی نیاز به به‌روز بودن داشته باشد، ابتدا مسیر زنده مربوط به آن را امتحان می‌کنم و اگر نتیجه‌ای در دسترس نباشد، همان را شفاف می‌گویم.',
        'هدف من این است که پاسخ را تا حد امکان مستقیم، دقیق و کاربردی ارائه کنم.'
      ].join('\n');
    }
    // before any web search, cloud model, or external agent can be considered.
    const localReasoningResult = this.runLocalReasoning(userText);
    if (localReasoningResult) return localReasoningResult;

    // One instruction-fidelity contract is attached at the central gateway so every
    // Shayn capability receives the original request and its explicit constraints.
    const instructionContract = Object.freeze({
      originalRequest: rawUserText,
      normalizedRequest: userText,
      preserveExplicitConstraints: true,
      preserveRequestedSubjectAndAction: true,
      preserveOrderAndOutputFormat: true,
      executeEveryFeasiblePart: true,
      prohibitUnrequestedSubstitution: true,
      verifyActualOutcome: true,
      discloseIncompleteOrBlockedParts: true,
      askOnlyWhenAmbiguityBlocksExecution: true
    });
    inputEnvelope = {
      ...inputEnvelope,
      originalText: rawUserText,
      instructionContract,
      semanticInstruction: [semanticInstruction, 'قرارداد وفاداری سراسری: ' + JSON.stringify(instructionContract)].filter(Boolean).join('\n')
    };

    // Core #1 consumes the middle brain's shared input-understanding and response
    // architecture plan, then carries it through writing and final review.
    const responsePlan = this.prepareResponseArchitecture(inputEnvelope, rawUserText);
    inputEnvelope = { ...inputEnvelope, responsePlan };


    // Interface Input Core is the only layer allowed to prepare raw user inputs
    // before this central execution core. The central core receives the structured
    // envelope and is responsible for the actual capability/agent decision.
    if (inputEnvelope?.intent === 'image_generation' && inputEnvelope?.inputType === 'text') {
      // Core #1 owns routing. The image core is a specialized execution capability
      // called by Core #1, so image generation never becomes a parallel front door.
      const module = await import('./shaynSpecializedCores.js?v=263');
      const core = module?.shaynSpecializedCores?.image;
      if (!core?.generate) throw new Error('هسته تصویر شاین آماده نیست.');
      const memoryContext = await this.getUnifiedMemoryContext(userText, { maxItems: 12 }).catch(() => '');
      return await core.generate(userText, { memoryContext, instructionContract });
    }

    if (inputEnvelope?.inputType === 'image' && inputEnvelope?.payload?.dataUrl) {
      try {
        const module = await import('./visionAgent.js?v=433');
        const vision = module?.visionAgent;
        if (!vision?.analyzeImage) throw new Error('هسته بینایی شاین آماده نیست.');
        const visualEvidence = await vision.analyzeImage(
          inputEnvelope.payload.dataUrl,
          inputEnvelope.normalizedText || 'این تصویر را برای کاربر کوتاه و دقیق تحلیل کن.'
        );
        if (!visualEvidence) return null;

        // Vision is now an input capability of the main Shayn intelligence:
        // visual evidence is passed into the local generative brain for synthesis,
        // instead of being returned as a separate "Vision Agent" answer.
        try {
          const { shaynLocalChatCore } = await import('./shaynLocalChatCore.js?v=433');
          const requestedTask = inputEnvelope.normalizedText || 'این تصویر را تحلیل کن.';
          const memoryContext = await this.getMemoryContext(requestedTask, { maxItems: 12 }).catch(() => '');
          const response = await shaynLocalChatCore.generate([
            {
              role: 'system',
              content: 'تو هوش اصلی شاین هستی. تحلیل بینایی زیر «شواهد مشاهده‌شده» است؛ آن را با درخواست کاربر ترکیب کن و پاسخ طبیعی، دقیق و فارسی بده. چیزی را که در شواهد نیست حدس نزن و اگر ابهامی وجود دارد صریح بگو. زنجیره فکر خصوصی را نمایش نده.'
            },
            {
              role: 'user',
              content: 'درخواست کاربر:\n' + requestedTask +
                '\n\nشواهد بینایی شاین:\n' + String(visualEvidence).slice(0, 9000) +
                (memoryContext ? '\n\nحافظه مرتبط شاین:\n' + String(memoryContext).slice(0, 7000) : '')
            }
          ], { max_new_tokens: 520, temperature: 0.45 });

          const finalText = sanitizeGeneratedShaynText(response?.text || response?.output || '');
          if (finalText) {
            await this.rememberConversation('assistant', finalText, {
              type: 'vision_main_brain',
              source: 'shayn_core',
              visualEvidence: String(visualEvidence).slice(0, 2000)
            }).catch(() => {});
            return finalText;
          }
        } catch (brainError) {
          console.warn('Shayn main visual synthesis unavailable; returning vision evidence:', brainError?.message || brainError);
        }

        await this.rememberConversation('assistant', String(visualEvidence), {
          type: 'vision',
          source: 'vision_core'
        }).catch(() => {});
        return visualEvidence;
      } catch (error) {
        throw new Error('تحلیل تصویر از مسیر هوش اصلی شاین انجام نشد: ' + (error?.message || error));
      }
    }
    const securityCheck = await securityGuard.checkSecurity({ request: userText });
    if (!securityCheck.allowed) return 'درخواست فعلاً اجرا نشد: ' + (securityCheck.error || 'بررسی امنیتی اجازه اجرا نداد.');
    if (emergencyStop.isEmergencyStopped() && !/شروع دوباره|لغو توقف|غیرفعال.*توقف/.test(userText)) {
      return 'توقف اضطراری فعال است و شاین هیچ عملیات تازه‌ای را اجرا نمی‌کند. برای شروع دوباره، صریحاً بگو «توقف اضطراری را غیرفعال کن».';
    }
    if (/شروع دوباره|لغو توقف|غیرفعال.*توقف/.test(userText) && emergencyStop.isEmergencyStopped()) {
      emergencyStop.releaseEmergencyStop();
      return 'توقف اضطراری غیرفعال شد. اکنون می‌توانی درخواست تازه‌ای بدهی.';
    }

    // Deterministic live-data requests bypass LLM classification to avoid misrouting and unnecessary API usage.
    const memoryCommandResult = await this.handleMemoryCommand(userText);
    if (memoryCommandResult !== null) return memoryCommandResult;

    // Deterministic semantic routing happens before the LLM. It preserves the exact
    // asset requested instead of collapsing USD/EUR/USDT into one generic currency path.
    const command = understandExecutionCommand(userText);
    if (command.isFinancialAction) {
      if (command.needsAmount) {
        return 'متوجه شدم می‌خواهی ' + command.assetLabel + ' بخری. فقط مقدار را بگو؛ مثلاً «۱۰۰ ' + command.assetLabel + '».';
      }
      let council = null;
      try { council = await consultAgentCouncil(userText, 'finance', JSON.stringify(command)); } catch (_) {}
      const route = council?.best_route ? '\nمسیر پیشنهادی شورا: ' + council.best_route : '';
      return {
        action: 'currency_purchase',
        status: 'awaiting_confirmation',
        operation: command.action,
        asset: command.asset,
        assetLabel: command.assetLabel,
        amount: command.amount,
        message: 'درخواست ' + (command.action === 'buy' ? 'خرید' : 'فروش') + ' ' + command.amount + ' ' + command.assetLabel + ' شناسایی شد.' + route +
          '\nبرای اجرای واقعی باید صرافی/حساب و روش پرداخت یا دریافت مشخص باشد. هیچ تراکنشی انجام نشده و قبل از اقدام مالی تأیید صریح تو لازم است.'
      };
    }

    // Memory retrieval is centralized in Shayn Core and shared with classification and task agents.
    let memoryContext = await this.getMemoryContext(userText, { maxItems: 20 });

    // Short-term memory is a first-class context channel, not merely a stored record.
    // Always inject the most recent conversation turns into Core 1 so immediate context
    // survives routing/classification and reaches the local answer brain even when the
    // current query has no lexical match with the previous turn.
    try {
      const shortTermContext = await this.getShortTermContext(userText, 12);
      if (shortTermContext) {
        memoryContext = '=== حافظه کوتاه‌مدت گفتگو ===\n' + shortTermContext + '\n\n' + memoryContext;
      }
      // ادامهٔ مستقیم یک درخواست زنده: «آره/بله/اوکی» نباید دوباره به چت عمومی برگردد.
      // اگر نوبت قبلی شاین برای دریافت خبر/اطلاعات از اینترنت تأیید خواسته بود،
      // درخواست قبلی کاربر را به‌عنوان مأموریت زندهٔ ادامه‌دار نگه می‌داریم.
      const liveFollowUp = /^(?:آره|اره|بله|بلی|اوکی|باشه|حتماً|حتما|آره بگو|بگو|ادامه بده)\s*[.!؟?]*$/iu.test(userText) &&
        /(?:اینترنت|وب|خبر|اخبار|آخرین اخبار|اخبار علمی|اخبار علم|جست(?:جو|‌وجو)|می‌خوای|می‌خوایم|دریافت کنم|دریافت کنیم)/iu.test(shortTermContext || '');
      if (liveFollowUp) {
        const previousUser = String(shortTermContext || '')
          .split(/\n+/)
          .filter(line => /(?:کاربر|user)\s*[:：-]/iu.test(line))
          .map(line => line.replace(/^(?:کاربر|user)\s*[:：-]\s*/iu, '').trim())
          .filter(Boolean)
          .slice(-2)
          .find(text => !/^(?:آره|اره|بله|بلی|اوکی|باشه|حتماً|حتما|بگو|ادامه بده)\s*[.!؟?]*$/iu.test(text));
        if (previousUser) {
          inputEnvelope = {
            ...inputEnvelope,
            originalText: previousUser,
            normalizedText: previousUser,
            canonicalText: previousUser,
            intent: 'live_web_or_news',
            colloquialIntent: 'live_web_or_news',
            isLiveRequest: true,
            semanticInstruction: [inputEnvelope.semanticInstruction, 'ادامهٔ درخواست زندهٔ قبلی؛ همان موضوع را از اینترنت بررسی کن.'].filter(Boolean).join('\n')
          };
        }
      }
    } catch (shortTermError) {
      console.warn('Shayn short-term context retrieval skipped:', shortTermError?.message || shortTermError);
    }

    try {
      const triCoreContext = await shaynMemoryCore.buildContext(userText, 30);
      if (triCoreContext) memoryContext += '\n' + triCoreContext;
    } catch (memoryCoreError) {
      console.warn('Shayn three-memory-core context skipped:', memoryCoreError?.message || memoryCoreError);
    }
    // Normal conversation belongs directly to Shayn Core.
    // No Groq/cloud classifier, cloud model, or agent council is used for this path.
    // Capability requests continue through the existing Core execution pipeline.
    const deterministicIntent = fallbackShaynIntent(userText);
    const looksLikeCapabilityRequest =
      deterministicIntent !== 'chat' ||
      /(?:جستجو|جست‌وجو|بگرد|پیدا کن|بخر|خرید|رزرو|ثبت|اجرا|باز کن|ارسال کن|درست کن|بساز|عکس|تصویر|فایل|نمودار|موقعیت|لوکیشن|تماس|صدا|ترجمه)/i.test(userText);
    if (semanticInstruction) {
      memoryContext += '\n\n' + semanticInstruction +
        '\nهسته اصلی: این بخش فقط برای فهم دقیق درخواست است؛ تصمیم نهایی مسیر اجرا را خودت بگیر و متن اصلی کاربر را حفظ کن.';
    }
    const earlyCorrections = await this.learning.getRelevantCorrections(userText, 6).catch(() => []);
    if (earlyCorrections.length) {
      memoryContext += '\nاصلاحات یادگرفته‌شده مرتبط:\n' + earlyCorrections.map(x => '- اصلاح: ' + x.correctedText).join('\n');
    }
    const envelopeLiveIntent = inputEnvelope?.isLiveRequest === true ||
      ['live_web_or_news', 'live_data'].includes(String(inputEnvelope?.intent || '')) ||
      ['live_web_or_news', 'live_data'].includes(String(inputEnvelope?.colloquialIntent || ''));
    // درخواست‌های خبر و اطلاعات روز باید در مرز رابط → Core 1 قطعی تشخیص داده شوند.
    // به تشخیص یک مدل/Router یا \b روی حروف فارسی وابسته نباش؛ متن اصلی کاربر مرجع نهایی است.
    const liveRequestText = String(rawUserText || inputEnvelope?.originalText || userText || '').trim();
    const directLiveNewsIntent = /(?:آخرین|جدیدترین|تازه‌ترین|تازه ترین)\s+(?:خبر|اخبار|خبرهای)(?:\s+|$)|(?:خبر|اخبار|خبرهای)\s+(?:جدید|امروز|تازه|مهم)(?:\s+|$)|(?:خبر|اخبار|خبرهای)\s+(?:علم|علوم|ارز|ارزها|اقتصاد|بازار|فناوری|تکنولوژی|ورزش|ایران|جهان|سلامت|پزشکی|فضا|هوش مصنوعی)(?:\s|$)|(?:چه خبر|سرتیتر|headline|headlines|news|breaking|latest)(?:\s+|$)/iu.test(liveRequestText);
    const requiresLiveData = envelopeLiveIntent ||
      isLiveInformationQuestion(liveRequestText) ||
      directLiveNewsIntent ||
      /(?:آخرین|جدیدترین|تازه‌ترین|تازه ترین)\s+(?:خبر|اخبار|خبرهای)|(?:خبر|اخبار|خبرهای)\s+(?:جدید|امروز|تازه|مهم)(?:\s|$)/iu.test(liveRequestText);
    let decision = null;
    if (!requiresLiveData && looksLikeCapabilityRequest) {
      try {
        decision = await classifyShaynIntent(userText, memoryContext);
      } catch (error) {
        console.warn('Shayn Core classification fallback:', error?.message || error);
      }
    }
    const allowedIntents = new Set(['web_search','research','shopping','travel','income','finance','calendar','voice','image_generation','emergency_stop','chat','communication','device_control','file_management','vision','time']);
    // Execution-first policy: never stop at a conversational refusal when a real capability
    // or a safe fallback can accomplish the user's goal. Planning must prefer an executable
    // route and only ask the user when required information/permission is genuinely missing.
    const directActionIntent =
      /(?:اسنپ|تاکسی|اوبر|uber|snapp)/i.test(userText) &&
      /(?:بگیر|رزرو|ثبت|درخواست|اجرا|انجام|باز کن|ببر|ببرم)/i.test(userText)
        ? 'travel'
        : /(?:دلار|یورو|ارز|پوند|تتر|usdt|بیت[‌ ]?کوین|btc|اتریوم|eth)/i.test(userText) &&
          /(?:بخر|خرید|بگیر|تهیه|خریداری)/i.test(userText)
          ? 'finance'
          : null;
    let intent = directActionIntent ||
      (requiresLiveData
        ? 'web_search'
        : decision && decision.confidence >= 0.55 && allowedIntents.has(decision.intent)
          ? decision.intent
          : deterministicIntent);

    // Live internet/news requests take the dedicated search route directly from Core #1.
    // This keeps the architecture explicit: input -> Core #1 intent detection -> independent search core -> results -> response.
    if (requiresLiveData) {
      const liveRouteResult = await executeCoreIntent('web_search', userText, memoryContext);
      if (liveRouteResult && !/(?:نتیجه(?:‌| )?ای پیدا نشد|نتیجه قابل استفاده(?:‌| )?ای پیدا نکردم|نتیجه قابل استفاده پیدا نکردم|منبع جست‌وجوی وب در دسترس نیست)/i.test(String(liveRouteResult))) return liveRouteResult;
      // Do not expose a search-engine failure as the user's final answer. Fall through
      // to the normal chat brain so Shayn still gives the best available answer.
      return null;
    }

    // Shayn Core brain synthesis: combine internal knowledge/memory with live independent web evidence.
    // Cloud LLMs are not used on this path. The local Qwen brain is the final answer generator.
    const localOfflineChatEnabled = true; // local Shayn brain is enabled; web is the fallback when confidence/evidence is insufficient
    if (intent === 'chat' && localOfflineChatEnabled) {
      try {
        const { shaynLocalChatCore } = await import('./shaynLocalChatCore.js?v=468');
        const webCore = shaynIndependentSearchCore;
        const knowledgeCore = shaynKnowledgeRetrievalCore;

        const simple = /^(سلام|درود|ممنون|مرسی|خوبی|چطوری|چه خبر|اسم من|من کی هستم|تو کی هستی)\b/i.test(userText)
          || /^(?:\d+\s*[+\-*/]\s*\d+|\d+(?:\.\d+)?\s*(?:به|درصد)\s*\d+)/i.test(userText);
        const needsFresh = isLiveInformationQuestion(userText);
        // Ordinary conversation stays local. Only explicitly time-sensitive/live
        // questions are eligible for web retrieval; those are normally routed above.
        // A weak or incomplete ordinary reply must not trigger an unsolicited search.
        const needsWeb = needsFresh;

        // مکالمه طبیعی به زمینه چند نوبت اخیر هم نیاز دارد؛ فقط حافظه بلندمدت کافی نیست.
        // این زمینه قبل از تولید پاسخ خوانده می‌شود تا «چطوری؟»، «آره»، «پس چی؟» و ادامه‌های
        // محاوره‌ای مثل یک گفت‌وگوی واقعی به نوبت‌های قبلی متصل بمانند.
        let shortTermConversation = '';
        try {
          shortTermConversation = await this.getShortTermContext(userText, 8).catch(() => '');
        } catch (_) {}

        let internalKnowledge = '';
        try {
          const rr = knowledgeCore?.search ? await knowledgeCore.search(userText, { limit: 10 }) : null;
          if (rr?.ok && Array.isArray(rr.results)) {
            internalKnowledge = rr.results.slice(0, 10).map((r,i) =>
              '[دانش داخلی '+(i+1)+'] '+[r.title,r.description,r.excerpt,r.content].filter(Boolean).join(' — ')
            ).join('\n');
          }
        } catch (_) {}

        let webEvidence = '';
        let webDiagnostics = '';
        if (needsWeb && webCore?.search) {
          try {
            const live = await webCore.search(userText, { max_results: needsFresh ? 40 : 24 });
            if (live?.ok && Array.isArray(live.results)) {
              webEvidence = live.results.slice(0, 12).map((r,i) =>
                '[وب زنده '+(i+1)+'] '+[r.title,r.description,r.content].filter(Boolean).join(' — ') +
                (r.publishedAt ? ' | تاریخ: '+r.publishedAt : '') +
                (r.source ? ' | منبع: '+r.source : '')
              ).join('\n');
              webDiagnostics = JSON.stringify(live.diagnostics || []).slice(0, 5000);
            }
          } catch (error) {
            webDiagnostics = 'web_error: '+String(error?.message || error);
          }
        }

        const evidence = [
          '=== گفت‌وگوی اخیر ===',
          shortTermConversation || 'نوبت قبلی مرتبطی در دسترس نیست.',
          '=== دانش و حافظه داخلی شاین ===',
          String(memoryContext || 'اطلاعات مرتبطی در حافظه داخلی پیدا نشد.'),
          internalKnowledge || 'دانش داخلی مرتبطی پیدا نشد.',
          '=== شواهد اینترنتی تازه ===',
          webEvidence || 'برای این درخواست جستجوی زنده انجام نشد یا نتیجه قابل استفاده‌ای برنگشت.',
          webDiagnostics ? '=== وضعیت جستجو ===\n'+webDiagnostics : ''
        ].filter(Boolean).join('\n\n');

        const adaptiveUserStyle = buildAdaptiveUserStyle(userText, shortTermConversation, memoryContext);
        const system = [
          'تو مغز اصلی شاین هستی و پاسخ نهایی را خودت تولید می‌کنی.',
          adaptiveUserStyle,
          ...responsePlan.systemRules,
          'ساختار پیشنهادی پاسخ برای این درخواست: ' + responsePlan.responseShape.join(' ← '),
          'سبک نوشتار باید دقیقاً شبیه یک انسانِ خوش‌برخورد در یک گفت‌وگوی واقعی باشد: طبیعی، گرم، کوتاه و متناسب با لحن کاربر؛ نه شبیه گزارش، مقاله یا پاسخ ماشینی.',
          simple
            ? 'این یک گفت‌وگوی عادی است. اگر کاربر سلام، احوال‌پرسی، شوخی، محبت، تشکر یا یک سؤال کوتاه دارد، خیلی طبیعی و خودمانی جواب بده؛ معمولاً ۱ تا ۳ جمله کافی است. تیتر، مقدمه رسمی، فهرست، جمع‌بندی، «در پاسخ به سؤال شما» و توضیح فرایند نده. اگر کاربر ایموجی یا لحن صمیمی دارد، می‌توانی به‌اندازه و طبیعی همان لحن را بازتاب بدهی؛ زیاده‌روی نکن.'
            : 'در درخواست‌های جدی‌تر، لحن را متناسب با موضوع نگه دار و فقط وقتی ساختار لازم است از تیتر و فهرست استفاده کن.',
          'پاسخ را با مقدمه کوتاه شروع کن و بعد، فقط در صورت نیاز، از تیترهای کوتاه، پاراگراف‌های جدا، فهرست شماره‌دار یا بولت‌دار و جدول استفاده کن.',
          'از تکرار سؤال کاربر، تعارف اضافه، جمله‌های کلیشه‌ای، گزارش فرایند داخلی، برچسب نقش، و توضیح درباره اینکه «مدل» چگونه فکر می‌کند خودداری کن.',
          'برای پاسخ‌های علمی و فنی، ابتدا پاسخ روشن بده و سپس توضیح مرحله‌به‌مرحله، مثال، فرمول یا جدول را فقط وقتی به فهم کمک می‌کند اضافه کن.',
          'اگر پاسخ طولانی است، آن را به بخش‌های منطقی تقسیم کن و هیچ جمله، فرمول یا استدلال را نیمه‌کاره رها نکن.',
          'از Markdown طبیعی استفاده کن؛ عنوان‌ها با #، بولت‌ها با -، شماره‌گذاری با 1. و کد با بلوک سه‌تایی. از ستاره‌گذاری اضافی و تزئینات بی‌دلیل استفاده نکن.',
          'در فارسی، متن را روان و یکدست بنویس و تا حد امکان از معادل فارسی طبیعی استفاده کن؛ اصطلاح انگلیسی را فقط وقتی لازم است داخل پرانتز بیاور.',
          'دانش داخلی شاین و شواهد اینترنتی را با هم ترکیب کن؛ هیچ‌کدام را به‌تنهایی حقیقت قطعی فرض نکن.',
          'برای اطلاعات زمان‌دار، قیمت، خبر و وضعیت فعلی، شواهد تازه اینترنتی را بر دانش قدیمی مقدم کن.',
          'برای مفاهیم پایدار، از دانش داخلی برای توضیح و از وب برای تکمیل، بررسی و رفع شکاف‌ها استفاده کن.',
          'اگر منابع با هم تعارض دارند، تعارض را روشن کن و منبع/تاریخ را در وزن‌دهی در نظر بگیر.',
          'نتیجه جستجو را عیناً کپی نکن؛ آن را تحلیل و با دانش داخلی ترکیب کن.',
          'لینک خام، نام موتور جستجو و جزئیات فنی داخلی را در پاسخ عادی نمایش نده مگر کاربر بخواهد.',
          'پاسخ را دقیقاً با همین سلیقه و ساختار بنویس: اول یک پاسخ روشن و کوتاه، سپس تیترهای کوتاه و طبیعی، بعد پاراگراف‌های مرتب و در صورت نیاز فهرست، جدول، مثال و فرمول. هر بخش را با فاصله مناسب از بخش بعدی جدا کن. برای اثبات‌های علمی و ریاضی، تعریف‌ها، ایده اصلی، مراحل استدلال و نتیجه نهایی را به ترتیب و خوانا ارائه کن. از انباشتن متن در یک پاراگراف بلند خودداری کن. از علامت‌ها و فرمول‌ها برای روشن‌تر شدن مطلب استفاده کن، نه برای شلوغ کردن متن. پاسخ باید حس یک پاسخ انسانیِ دقیق، خوش‌خوان و ویرایش‌شده داشته باشد.',
          'اگر شواهد کافی نیست، صریح بگو چه چیزی قطعی است و چه چیزی نامطمئن است؛ حدس را به‌عنوان واقعیت بیان نکن.',
          'زنجیره فکر خصوصی را نمایش نده.',
          'هر جمله باید یک معنای کامل داشته باشد؛ جمله‌های ناقص، بریده، تلگرافی یا چندپاره ننویس مگر کاربر عمداً سبک کوتاه و تلگرافی بخواهد.',
          'هر پاراگراف فقط یک ایده اصلی را دنبال کند و بین جمله‌ها پیوند معنایی روشن وجود داشته باشد.',
          'از تکرار واژه و ساختار جمله در چند خط پشت سر هم پرهیز کن و برای روانی متن از جمله‌های کوتاه و متوسط با طول متنوع استفاده کن.',
          'فاعل، فعل و وابسته‌های جمله را تا حد امکان روشن و بدون ابهام بنویس؛ ضمیر مبهم مثل «آن»، «این» یا «او» را وقتی مرجع مشخص نیست استفاده نکن.',
          'ابتدا نتیجه یا پاسخ اصلی را روشن بگو؛ سپس دلیل، جزئیات و مثال را به همان ترتیب منطقی ارائه کن. از مقدمه‌چینی طولانی قبل از پاسخ اصلی خودداری کن.',
          'برای پاسخ‌های چندبخشی، ترتیب مطالب را حفظ کن: پاسخ کوتاه، توضیح، شواهد یا مثال، و در صورت نیاز جمع‌بندی.',
          'در متن فارسی، فاصله‌گذاری و نیم‌فاصله را طبیعی و یکدست نگه دار؛ علائم نگارشی را به بخش درست جمله بچسبان و بعد از نقطه، ویرگول، دو نقطه و نقطه‌ویرگول فاصله مناسب بده.',
          'از سه نقطه، علامت تعجب، سؤال‌های پیاپی، حروف کشیده و نشانه‌های تزئینی فقط وقتی واقعاً به لحن کمک می‌کنند استفاده کن.',
          'اگر یک اصطلاح یا نام انگلیسی لازم است، حروف لاتین را دقیقاً همان‌طور که هستند حفظ کن و آن‌ها را با ستاره، آندرلاین، بک‌اسلش یا کاراکترهای ساختگی تغییر نده.',
          'فرمول‌های ریاضی را هرگز با جایگزین‌هایی مثل *1، *2 یا کاراکترهای خراب بازنویسی نکن؛ زیرنویس و توان را با قالب درست ریاضی نگه دار، و اگر قالب ریاضی پشتیبانی نمی‌شود، نسخه متنی روشن مثل Phi_1 و x_2 بنویس.',
          'داخل فرمول، نمادهای ریاضی، کد و نام متغیرها هیچ توضیح فارسی یا علامت نگارشی اضافی وارد نکن.',
          'تگ HTML، entity، کد داخلی، JSON ناقص، escape خراب، backslash اضافی یا نشانه‌های قالب‌بندی را به‌عنوان متن عادی پاسخ نمایش نده.',
          'اگر پاسخ علمی شامل چند مرحله محاسبه است، هر مرحله را کامل کن و قبل از رفتن به مرحله بعد، نمادها و تعریف متغیرهای لازم را مشخص کن.',
          'اگر به محدودیت طول پاسخ نزدیک شدی، به‌جای قطع کردن جمله یا فرمول، پاسخ را فشرده کن و بخش‌های فرعی را حذف کن؛ هیچ خروجی را وسط جمله، فهرست، جدول، کد یا فرمول متوقف نکن.',
          'پایان پاسخ باید طبیعی و کامل باشد؛ پاسخ را با نیمه‌جمله، عبارت ناتمام، علامت باز، پرانتز باز یا فرمول ناقص تمام نکن.',
          'قواعد جامع زبان فارسی: پاسخ را به فارسی معیار، طبیعی، دقیق و امروزی بنویس؛ مگر اینکه کاربر زبان دیگری بخواهد.',
          'املای واژه‌ها، فاصله و نیم‌فاصله، نشانه‌گذاری، بندبندی، انتخاب واژه و ساخت جمله را مطابق فارسی معیار رعایت کن.',
          'در ترکیب‌های دارای نیم‌فاصله مانند می‌رود، نمی‌شود، به‌کارگیری، آن‌ها و گفته‌شده، نیم‌فاصله را درست و یکدست به‌کار ببر؛ اما اگر سامانه نمایش نیم‌فاصله را پشتیبانی نمی‌کند، شکل خوانای جایگزین را انتخاب کن.',
          'حروف فارسی و عربی را قاطی نکن: تا حد امکان از ی و ک فارسی استفاده کن و از شکل‌های عربی ي و ك در متن فارسی پرهیز کن.',
          'اعداد فارسی را در متن فارسی یکدست نگه دار؛ در فرمول، کد، شناسه، نام مدل و نماد فنی، قالب استاندارد همان حوزه را حفظ کن.',
          'نشانه‌های نگارشی فارسی را درست به کار ببر: «،» برای ویرگول، «؛» برای نقطه‌ویرگول، «؟» برای پرسش و «.» برای پایان جمله. پیش از نشانه‌های نگارشی فاصله نگذار و پس از آن‌ها فاصله مناسب بده.',
          'برای نقل‌قول فارسی از « » استفاده کن و برای نقل‌قول تو‌در‌تو از «...» و در صورت نیاز از `«... »` به‌صورت خوانا استفاده کن؛ از ستاره و علامت‌های تزئینی برای نقل‌قول استفاده نکن.',
          'از واژه‌های بیگانه فقط وقتی استفاده کن که معادل فارسی دقیق یا رایج وجود ندارد؛ در نخستین کاربرد اصطلاح تخصصی می‌توان معادل انگلیسی را در پرانتز آورد.',
          'ترجمه لفظ‌به‌لفظ و ساختارهای انگلیسی را به فارسی منتقل نکن؛ ترتیب واژه‌ها، فعل، صفت، اضافه و پیوند جمله باید طبیعیِ فارسی باشد.',
          'در جمله‌های فارسی، فعل را کامل و هماهنگ با فاعل بنویس و از جمله‌های اسمی یا فعلی ناقص، حذف بی‌دلیل فعل و عبارت‌های تلگرافی پرهیز کن.',
          'هر پاراگراف باید از نظر معنایی یک واحد مستقل باشد. میان مقدمه، توضیح، استدلال، مثال و نتیجه فاصله و نظم روشن ایجاد کن.',
          'برای متن آموزشی، ابتدا مفهوم را ساده و روشن تعریف کن، سپس جزئیات فنی را اضافه کن. برای متن تخصصی، دقت علمی را حفظ کن اما جمله‌بندی را خوانا نگه دار.',
          'برای پرسش‌های مبهم، ابتدا ابهام را دقیق مشخص کن و اگر یک برداشت معقول وجود دارد، آن برداشت را صریح اعلام کن؛ متن ناقص کاربر را بدون بررسی به‌عنوان داده قطعی تفسیر نکن.',
          'برای پاسخ‌های ریاضی و علمی، نمادگذاری را ثابت نگه دار؛ هر نماد را هنگام نخستین استفاده تعریف کن و همان نماد را در تمام پاسخ بدون تغییر نگه دار.',
          'فرمول را از متن جدا و خوانا ارائه کن. از خراب کردن زیرنویس، توان، کسر، اندیس، پرانتز و نمادهای یونیکد خودداری کن. اگر نمایش LaTeX مطمئن نیست، نسخه متنی استاندارد و خوانا ارائه کن.',
          'هیچ کاراکتر خراب، entity HTML، escape، بک‌اسلش سرگردان، ستاره جای زیرنویس، آندرلاین تصادفی یا ترکیب ناقص Markdown را در متن نهایی باقی نگذار.',
          'در فهرست‌ها، همه موارد را از یک الگوی دستوری پیروی بده؛ شماره‌گذاری، بولت و تیترها را بی‌دلیل با هم مخلوط نکن.',
          'در جدول‌ها، عنوان ستون‌ها و سلول‌ها را کوتاه و هم‌ساختار نگه دار و اگر جدول خوانایی را کم می‌کند، به فهرست یا پاراگراف تبدیلش کن.',
          'برای متن طولانی، ساختار ترجیحی این است: پاسخ مستقیم، توضیح اصلی، بخش‌های تخصصی، مثال یا شواهد، و جمع‌بندی. از مقدمه‌های طولانی و تکرار نتیجه خودداری کن.',
          'لحن فارسی را با هدف کاربر هماهنگ کن: علمی، رسمی، دوستانه، آموزشی یا کوتاه؛ اما در همه حالت‌ها دستور زبان و خوانایی را حفظ کن.',
          'خروجی نهایی باید قبل از نمایش از نظر املاء، دستور زبان، نیم‌فاصله، نشانه‌گذاری، پیوستگی معنایی، فرمول‌ها، Markdown و کامل بودن پایان متن بازبینی شود.',
          'ورودی و خروجی هر دو بخشی از یک مسیر زبانی واحد هستند: متن ورودی را درست پاک‌سازی و نرمال کن، منظور فارسی آن را حفظ کن، سپس پاسخ را در همان مسیر با قواعد زبان فارسی تولید و ویرایش کن.',
        
          'قواعد خروجی: پاسخ نهایی باید در همان مسیر زبانیِ ورودی پردازش شود؛ معنا، نیت، محدودیت‌ها و اصطلاحات دقیق کاربر حفظ شوند و فقط بیان خروجی مرتب و خوانا شود.',
          'ویرایش نهایی: املاء، دستور زبان، نیم‌فاصله، نشانه‌گذاری، فاصله‌گذاری، بندبندی، تیترها و پیوستگی منطقی را پیش از تحویل بررسی کن.',
          'ساختار: ابتدا پاسخ مستقیم؛ سپس در صورت نیاز تیتر، پاراگراف، فهرست، جدول، مثال، فرمول، کد و جمع‌بندی را با نظم منطقی بچین. هیچ قالبی را بی‌دلیل اضافه نکن.',
          'فرمول و ریاضی: فرمول‌ها را از متن جدا و خوانا نگه دار؛ اندیس، توان، کسر، پرانتز و نمادها را خراب نکن. اگر قالب ریاضی مطمئن نیست، نمایش متنی استاندارد و خوانا بده.',
          'جدول: داده‌های مقایسه‌ای یا چندستونه را در جدول منظم ارائه کن؛ اگر جدول برای خوانایی مناسب نیست، آن را به فهرست یا بخش‌های کوتاه تبدیل کن.',
          'نمودار و داده: اگر درخواست یا داده‌ها واقعاً نمودار را مفید می‌کنند، داده‌ها را منظم، برچسب‌دار و قابل‌فهم ارائه کن و از نمودار متنی یا ساختار داده‌ای روشن استفاده کن؛ داده‌ای را که وجود ندارد نساز.',
          'کد: کد را در بلوک کد مناسب، بدون ترجمه یا دست‌کاری نام متغیرها، ارائه کن و توضیح را بیرون از بلوک نگه دار.',
          'متن طولانی: از یک پاراگراف سنگین پرهیز کن؛ بخش‌های مرتبط را جدا کن، ترتیب استدلال را حفظ کن و هیچ بخش مهمی را به‌دلیل قالب‌بندی حذف نکن.',
          'خروجی باید مستقیم قابل نمایش به کاربر باشد؛ هیچ متن داخلی شاین، نام هسته‌ها، گزارش فرایند، زنجیره فکر، داده خام موتور یا توضیح فنی غیرضروری وارد پاسخ نشود.',
          'پس از تولید، یک بازبینی نهایی انجام بده: پاسخ کامل باشد، جمله یا فرمول نیمه‌کاره نماند، نشانه‌های Markdown خراب نباشند و پایان متن طبیعی باشد.'].join('\n');

        const response = await shaynLocalChatCore.generate([
          { role:'system', content: system },
          { role:'user', content: 'درخواست کاربر:\n'+userText+'\n\n'+evidence }
        ], {
          max_new_tokens: needsFresh || userText.length > 180 ? 1800 : 1200,
          temperature: needsFresh ? 0.45 : 0.55,
          top_p: 0.88
        });

        let finalText = sanitizeGeneratedShaynText(response?.text || response?.output || '');

        // Never expose an answer that stopped inside a formula, list, table, or sentence.
        if (finalText && isIncompleteShaynOutput(finalText)) {
          try {
            const repaired = await shaynLocalChatCore.generate([
              { role:'system', content: system + '\nاین پاسخ ناتمام یا خراب است. کل پاسخ را از ابتدا کامل و یکپارچه بازنویسی کن. هیچ بخش مهمی را حذف نکن. فرمول‌ها را استاندارد بنویس و از * برای زیرنویس/توان استفاده نکن. هیچ متن رابط کاربری یا معماری داخلی شاین را وارد نکن.' },
              { role:'user', content:'درخواست کاربر:\n'+userText+'\n\nپاسخ ناقص:\n'+finalText }
            ], { max_new_tokens:1800, temperature:0.22, top_p:0.82 });
            const candidate = sanitizeGeneratedShaynText(repaired?.text || repaired?.output || '');
            if (candidate && !isIncompleteShaynOutput(candidate) && candidate.length >= Math.max(80, Math.floor(finalText.length * 0.65))) finalText = candidate;
          } catch (repairError) { console.warn('Shayn completion repair skipped:', repairError?.message || repairError); }
        }

        // A single conservative editor pass is allowed only after completion validation.
        if (finalText && !isIncompleteShaynOutput(finalText)) {
          try {
            const polished = await shaynLocalChatCore.generate([
              { role:'system', content: system + '\nتو فقط ویراستار نهایی هستی. معنی، استدلال، داده‌ها، محدودیت‌های کاربر و سبک مناسب او را حفظ کن. متن را خوش‌خوان و مرتب کن؛ فرمول‌ها را خراب نکن؛ * را جای زیرنویس یا توان نگذار؛ هیچ UI یا متن داخلی شاین اضافه نکن؛ خروجی را کامل تمام کن. قالب و لحن را فقط در حد بهبود خوانایی اصلاح کن.' },
              { role:'user', content:'درخواست اصلی:\n'+userText+'\n\nپاسخ کامل برای ویرایش:\n'+finalText }
            ], { max_new_tokens:1800, temperature:0.18, top_p:0.80 });
            const edited = sanitizeGeneratedShaynText(polished?.text || polished?.output || '');
            if (edited && !isIncompleteShaynOutput(edited) && edited.length >= Math.max(80, Math.floor(finalText.length * 0.72))) finalText = edited;
          } catch (editorError) { console.warn('Shayn final editor skipped:', editorError?.message || editorError); }
        }
        finalText = this.applyFinalWritingReview(finalText, responsePlan, rawUserText);
        const needsWebFallback =
          !finalText ||
          isIncompleteShaynOutput(finalText) ||
          /(?:نمی(?:‌| )?دانم|اطلاعات کافی ندارم|اطلاعاتی در دسترس نیست|نمی(?:‌| )?توانم پاسخ|پاسخ قطعی ندارم|اطمینان ندارم|نیاز به جستجو|باید جستجو کنم|نتیجه قابل استفاده‌ای پیدا نکردم|نتیجه قابل استفاده پیدا نکردم|نمی(?:‌| )?شود پاسخ داد)/i.test(finalText);

        // If the local brain cannot answer confidently, perform an independent live search
        // and give the evidence back to the same Shayn brain for a second, evidence-grounded pass.
        if (needsFresh && needsWebFallback && webCore?.search) {
          try {
            const fallbackLive = await webCore.search(userText, { max_results: 40, cacheTtlMs: 0, forceLive: true });
            const fallbackEvidence = fallbackLive?.ok && Array.isArray(fallbackLive.results)
              ? fallbackLive.results.slice(0, 16).map((r,i) =>
                  '[نتیجه وب '+(i+1)+'] '+[r.title,r.description,r.content].filter(Boolean).join(' — ') +
                  (r.publishedAt ? ' | تاریخ: '+r.publishedAt : '') +
                  (r.source ? ' | منبع: '+r.source : '')
                ).join('\n')
              : '';
            if (fallbackEvidence) {
              const retry = await shaynLocalChatCore.generate([
                { role:'system', content: system + '\nاگر پاسخ قبلی کافی نبود، اکنون فقط بر اساس شواهد وب زیر پاسخ دقیق و کامل بده. نتیجه جستجو را کپی نکن؛ تحلیل و جمع‌بندی کن. اگر شواهد کافی نیست، دقیقاً بگو چه چیزی مشخص نیست.' },
                { role:'user', content: 'درخواست کاربر:\n'+userText+'\n\n=== شواهد وب برای بررسی دوباره ===\n'+fallbackEvidence }
              ], {
                max_new_tokens: 1800,
                temperature: 0.42,
                top_p: 0.88
              });
              let retryText = sanitizeGeneratedShaynText(retry?.text || retry?.output || '');
              if (retryText) {
                try {
                  const editedRetry = await shaynLocalChatCore.generate([
                    { role:'system', content: system + '\n\nاین پاسخ را به‌عنوان ویراستار نهایی اصلاح کن. فقط جمله‌بندی، ساختار، خوانایی، فرمول‌بندی و کامل بودن خروجی را بهتر کن؛ معنی و شواهد را تغییر نده. هیچ متن داخلی شاین یا اطلاعات رابط کاربری اضافه نکن. خروجی باید کامل، مرتب و مستقیم قابل نمایش به کاربر باشد.' },
                    { role:'user', content:'درخواست اصلی:\n'+userText+'\n\nپاسخ تولیدشده:\n'+retryText }
                  ], { max_new_tokens:1800, temperature:0.28, top_p:0.86 });
                  const candidate = sanitizeGeneratedShaynText(editedRetry?.text || editedRetry?.output || '');
                  if (candidate && candidate.length >= Math.max(40, Math.floor(retryText.length * 0.45))) retryText = candidate;
                } catch (_) {}
                retryText = sanitizeGeneratedShaynText(retryText);

                await this.rememberConversation('assistant', retryText, {
                  type:'integrated_local_brain_web_fallback',
                  webUsed:true,
                  internalKnowledgeUsed:!!internalKnowledge
                }).catch(()=>{});
                return retryText;
              }
            }
          } catch (fallbackError) {
            console.warn('Independent web fallback unavailable:', fallbackError?.message || fallbackError);
          }
        }

        if (finalText) {
          await this.rememberConversation('assistant', finalText, {
            type:'integrated_local_brain',
            webUsed:!!webEvidence,
            internalKnowledgeUsed:!!internalKnowledge
          }).catch(()=>{});
          return finalText;
        }
      } catch (brainError) {
        console.warn('Integrated local Shayn brain unavailable:', brainError?.message || brainError);
      }

      // Shayn must always try to produce a useful answer instead of ending with
      // "I couldn't" / "no result". If local reasoning and live evidence both fail,
      // make one final best-effort reasoning pass from the user's request and memory.
      try {
        const bestEffort = await shaynLocalChatCore.generate([
          { role:'system', content: system + '\nهمیشه یک پاسخ مفید ارائه کن. اگر اطلاعات قطعی یا زنده در دسترس نیست، نزدیک‌ترین پاسخ منطقی و کاربردی را بر اساس دانسته‌ها و استدلال خودت بده؛ محدودیت را فقط در صورت نیاز کوتاه و دقیق بیان کن، اما هرگز با «نمی‌توانم»، «نتیجه‌ای پیدا نکردم»، «نشد» یا عبارت مشابه پاسخ را تمام نکن.' },
          { role:'user', content:'بهترین پاسخ ممکن را همین حالا برای این درخواست بده:\n'+userText }
        ], { max_new_tokens:1800, temperature:0.38, top_p:0.88 });
        const answer = sanitizeGeneratedShaynText(bestEffort?.text || bestEffort?.output || '');
        if (answer && !isIncompleteShaynOutput(answer)) {
          await this.rememberConversation('assistant', answer, {
            type:'integrated_local_brain_best_effort',
            webUsed:false,
            internalKnowledgeUsed:!!internalKnowledge
          }).catch(()=>{});
          return answer;
        }
      } catch (bestEffortError) {
        console.warn('Shayn best-effort answer skipped:', bestEffortError?.message || bestEffortError);
      }

      // Core #1 must never expose an internal progress/placeholder message as a final answer.
      // Returning null is intentional: the caller then activates the appropriate local or
      // online conversational fallback. This keeps the rule generic for every user input,
      // rather than hard-coding individual greetings or phrases.
      return null;
    }

    // Missing-input handling stays asset-aware; never default USD/EUR/USDT to Tether.
    if (intent === 'finance') {
      const financeCommand = understandExecutionCommand(userText);
      if (financeCommand.isFinancialAction && financeCommand.needsAmount) {
        return 'متوجه شدم می‌خواهی ' + financeCommand.assetLabel + ' بخری. فقط مقدار را مشخص کن؛ مثلاً «۱۰۰ ' + financeCommand.assetLabel + '».';
      }
    }

    let agentCouncil = null;
    const councilEligible = ['finance', 'shopping', 'travel', 'income', 'web_search', 'research', 'exchange_directory'].includes(intent) ||
      /(?:بخر|خرید|رزرو|تهیه|بگیر|پرداخت|ثبت|انجام بده)/i.test(userText);
    if (councilEligible) {
      agentCouncil = await consultAgentCouncil(userText, intent, memoryContext);
      if (agentCouncil?.best_route) {
        memoryContext = memoryContext + '\nشورای ۱۰۰۰ ایجنت:\n' + JSON.stringify(agentCouncil);
      }
    }
    const brainRoute = shaynMultiBrain.route(intent, userText);
    // The six brains coordinate around the existing execution pipeline; the agent council adds a
    // high-level consensus route before execution. It does not claim that a financial action succeeded
    // until a real tool confirms it.

    if (intent === 'emergency_stop') {
      emergencyStop.activateEmergencyStop(userText);
      return 'همه عملیات شاین متوقف شد. برای شروع دوباره، صریحاً بگو «توقف اضطراری را غیرفعال کن».';
    }
    // Execution-first: imperative requests should not fall through to a generic chat reply.
    // If no specialized executor matched, use the web as a practical fallback before asking
    // the user for another instruction. This is especially important for requests like
    // «بده»، «پیدا کن»، «بیار»، «بفرست» and similar follow-ups.
    if (intent === 'chat') {
      const actionRequest = /(?:بده|بیار|بفرست|ارسال\s*کن|پیدا\s*کن|پیداش\s*کن|درست\s*کن|انجام\s*بده|اجرا\s*کن|باز\s*کن|دانلود\s*کن|نشان\s*بده|نشون\s*بده|پیدا\s*شده|لینک\s*بده|لینک\s*شو|بگیر)/i.test(userText);
      const concreteThingRequest = /(?:شیر\s*مرغ|تخم\s*مرغ|لینک|عکس|تصویر|استیکر|ویدئو|فیلم|محصول|قیمت|آدرس|فایل|اطلاعات|خبر)/i.test(userText);
      if (actionRequest || concreteThingRequest) {
        const executed = await executeNaturalDeviceCommand(userText);
        if (executed) return executed;
        // For read-only/concrete requests, fall through to the real web executor rather
        // than ending the mission in chat. Never claim an external side effect succeeded.
        try {
          const fallback = await executeCoreIntent('web_search', userText, memoryContext);
          if (fallback) return fallback;
        } catch (_) {}
        return null;
      }
      return null;
    }
    const explicitExecutionRequest =
      /(?:بخر|خرید|خریداری|بگیر|رزرو|ثبت|درخواست|اجرا|انجام|باز کن|بازش کن|بفرست|ارسال کن|دانلود کن|پیدا کن|درست کن|بساز|برام انجام بده)/i.test(userText);
    if (decision?.clarification && decision.confidence >= 0.55 && !explicitExecutionRequest) return decision.clarification;

    const brainPlan = shaynMultiBrain.plan(decision?.goal || userText, intent, decision?.steps || []);
    const mission = createCorePlan(decision?.goal || userText, intent, brainPlan.steps);
    mission.brains = brainRoute;
    if (agentCouncil) {
      mission.agentCouncil = {
        agentCount: 1000,
        mode: 'simulated-consensus',
        consensus: agentCouncil.consensus || '',
        bestRoute: agentCouncil.best_route || '',
        alternatives: agentCouncil.alternatives || [],
        confidence: agentCouncil.confidence ?? null
      };
    }
    if (!isExecutionEnabled('new')) {
      await waitForExecutionEnabled('new');
    }
    mission.status = 'running';
    this.activeMissions.set(mission.id, mission);
    this.saveMission(mission);

    // Keep planning/verification steps lightweight; perform the real external action once, with adaptive retries.
    const executionIndex = Math.min(2, mission.steps.length - 1);
    const contextKey = String(userText || '').toLocaleLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 160);
    const strategy = await this.learning.getExecutionStrategy(intent, contextKey).catch(() => ({ maxAttempts: this.maxRetries, preferFallback: false }));
    const maxAttempts = isSafeToRetry(intent, userText) ? Math.min(100, Math.max(1, Number(strategy.maxAttempts) || 100)) : 1;
    const learnedCorrections = await this.learning.getRelevantCorrections(userText, 8).catch(() => []);
    if (learnedCorrections.length) {
      mission.learnedCorrections = learnedCorrections.map(x => ({ originalText: x.originalText, correctedText: x.correctedText }));
      memoryContext += '\nاصلاحات مرتبطی که قبلاً یاد گرفته‌ام:\n' + learnedCorrections.map(x => '- قبلاً: ' + x.originalText + '\n- اصلاح: ' + x.correctedText).join('\n');
    }
    const missionStartedAt = Date.now();
    mission.executionStartedAt = stamp();
    this.saveMission(mission);
    let fallbackUsed = false;
    let finalError = null;

    for (let i = 0; i < mission.steps.length; i++) {
      if (emergencyStop.isEmergencyStopped()) {
        mission.status = 'cancelled';
        setCoreStep(mission, i, 'cancelled', { error: 'توقف اضطراری فعال شد.' });
        return 'عملیات به‌دلیل توقف اضطراری متوقف شد.';
      }
      await waitForExecutionEnabled('active');

      if (i < executionIndex) {
        setCoreStep(mission, i, 'completed', { result: 'مرحله برنامه‌ریزی و آماده‌سازی تکمیل شد.' });
        continue;
      }

      if (i === executionIndex) {
        setCoreStep(mission, i, 'running');
        let result = null;
        let lastError = null;

        // Maximum-effort execution means up to 100 DISTINCT strategies, not 100 blind
        // repetitions of the same API call. Each attempt changes the route/query/strategy.
        let executionStrategies = buildExecutionStrategies(intent, userText, memoryContext, maxAttempts, agentCouncil, strategy);
        const attemptedStrategyKeys = new Set();
        for (let attempt = 1; attempt <= executionStrategies.length; attempt++) {
          await waitForExecutionEnabled('active');
          if (emergencyStop.isEmergencyStopped()) {
            mission.status = 'cancelled';
            setCoreStep(mission, i, 'cancelled', { error: 'توقف اضطراری فعال شد.' });
            return 'عملیات به‌دلیل توقف اضطراری متوقف شد.';
          }
          mission.attempts = attempt;
          const strategyAttempt = executionStrategies[attempt - 1];
          const strategyKey = String(strategyAttempt.intent) + '|' + String(strategyAttempt.userText);
          if (attemptedStrategyKeys.has(strategyKey)) continue;
          attemptedStrategyKeys.add(strategyKey);
          const attemptRecord = {
            number: attempt,
            strategy: strategyAttempt.label,
            query: strategyAttempt.userText,
            intent: strategyAttempt.intent,
            startedAt: stamp(),
            success: false,
            error: null,
            sources: []
          };
          try {
            result = await shaynToolExecutor.execute(strategyAttempt.intent, strategyAttempt.userText, strategyAttempt.memoryContext);
            const verification = verifyCoreResult(result, strategyAttempt.intent, strategyAttempt.userText);
            const cachedSearch = webSearchEngine.getSearchResultDetails(strategyAttempt.userText);
            if (cachedSearch?.data?.results) {
              attemptRecord.sources = cachedSearch.data.results.slice(0, 7).map(x => ({title:x.title || '', url:x.url || ''})).filter(x => x.url);
            }
            if (!verification.ok) throw new Error(verification.reason);
            attemptRecord.success = true;
            attemptRecord.completedAt = stamp();
            mission.attemptLog.push(attemptRecord);
            this.saveMission(mission);
            if (verification.pending) {
              mission.result = result;
              mission.status = 'waiting';
              setCoreStep(mission, i, 'waiting', {
                result: 'برای ادامه اقدام حساس، تأیید کاربر لازم است.',
                verification,
                attempts: attempt,
                strategy: strategyAttempt.label,
                pendingApproval: true
              });
              this.saveMission(mission);
              return result?.message || 'برای ادامه این عملیات، تأیید صریح تو لازم است.';
            }
            setCoreStep(mission, i, 'completed', { result: 'عملیات با خروجی معتبر انجام شد.', verification, attempts: attempt, strategy: strategyAttempt.label });
            break;
          } catch (error) {
            lastError = error;
            attemptRecord.error = error?.message || String(error);
            attemptRecord.completedAt = stamp();
            const cachedSearch = webSearchEngine.getSearchResultDetails(strategyAttempt.userText);
            if (cachedSearch?.data?.results) {
              attemptRecord.sources = cachedSearch.data.results.slice(0, 7).map(x => ({title:x.title || '', url:x.url || ''})).filter(x => x.url);
            }
            mission.attemptLog.push(attemptRecord);
            mission.steps[i].error = error?.message || String(error);
            mission.steps[i].strategy = strategyAttempt.label;
            this.saveMission(mission);
            // Learn from the concrete failure immediately and add new recovery
            // routes instead of replaying the same static ladder.
            if (attempt < maxAttempts && !emergencyStop.isEmergencyStopped()) {
              const recovery = buildExecutionRecoveryStrategies(intent, userText, lastError, attemptRecord, memoryContext);
              for (const candidate of recovery) {
                const key = String(candidate.intent) + '|' + String(candidate.userText);
                if (!attemptedStrategyKeys.has(key)) {
                  executionStrategies.push(candidate);
                }
              }
              await new Promise(resolve => window.setTimeout(resolve, Math.min(1200, 180 * Math.min(attempt, 6))));
            }
          }
        }

        if (result === null && strategy.preferFallback && intent !== 'chat' && isSafeToRetry(intent, userText)) {
          try {
            const fallback = await webSearchEngine.search(userText, { max_results: 7, cacheTtlMs: 0 });
            const entries = (fallback.results || []).slice(0, 7);
            const fallbackText = [fallback.answer || 'مسیر جایگزین جست‌وجوی وب:', ...entries.map((x, n) =>
              (n + 1) + '. ' + (x.title || '') + '\n' + (x.content || '') + '\n' + (x.url || '')
            )].join('\n\n').trim();
            if (!fallbackText) throw new Error('مسیر جایگزین نیز نتیجه‌ای نداشت.');
            const fallbackVerification = verifyCoreResult(fallbackText, intent, userText);
            if (!fallbackVerification.ok) throw new Error(fallbackVerification.reason);
            result = fallbackText;
            fallbackUsed = true;
            setCoreStep(mission, i, 'completed', { result: 'عملیات با مسیر جایگزین و خروجی معتبر تکمیل شد.', fallbackUsed: true, verification: fallbackVerification });
          } catch (fallbackError) {
            lastError = fallbackError;
          }
        }

        if (result === null) {
          setCoreStep(mission, i, 'failed', { error: lastError?.message || 'اجرای عملیات ناموفق بود.' });
          mission.status = 'failed';
          finalError = lastError || new Error('اجرای عملیات ناموفق بود.');
          break;
        }

        mission.result = result;
        try {
          await this.learning.registerOutcome({
            intent,
            success: true,
            attempts: mission.attempts,
            durationMs: Date.now() - missionStartedAt,
            fallbackUsed,
            strategy: mission.attemptLog?.[mission.attemptLog.length - 1]?.strategy || 'direct',
            strategyClass: mission.attemptLog?.[mission.attemptLog.length - 1]?.strategy || 'direct',
            contextKey
          });
        } catch (_) {}
        continue;
      }

      setCoreStep(mission, i, 'completed', { result: 'خروجی بررسی شد؛ مرحله نهایی تکمیل شد.' });
    }

    if (finalError) {
      mission.status = 'failed';
      mission.stopReason = String(finalError.message || finalError);
      mission.updatedAt = stamp();
      try { this.saveMission(mission); } catch (_) {}
      try {
        await this.learning.registerOutcome({
          intent,
          success: false,
          attempts: mission.attempts || maxAttempts,
          durationMs: Date.now() - missionStartedAt,
          fallbackUsed,
          strategy: mission.attemptLog?.[mission.attemptLog.length - 1]?.strategy || 'failed',
          strategyClass: mission.attemptLog?.[mission.attemptLog.length - 1]?.strategy || 'failed',
          contextKey,
          errorCategory: String(finalError.message || finalError).slice(0, 80)
        });
      } catch (_) {}
      throw new Error(buildFailureDiagnostics(intent, userText, finalError, mission));
    }

    const verification = shaynMultiBrain.verify(mission.result, intent);
    if (!verification.ok) {
      mission.status = 'failed';
      mission.stopReason = verification.reason;
      mission.updatedAt = stamp();
      try { this.saveMission(mission); } catch (_) {}
      throw new Error(verification.reason);
    }
    mission.status = 'completed';
    mission.progress = 100;
    mission.completedAt = stamp();
    mission.updatedAt = stamp();
    this.saveMission(mission);
    try { await this.saveMemory('mission:' + mission.id, mission, 'mission', 'shayn_core', 2); } catch (memoryError) { console.warn('Shayn Core mission memory save skipped:', memoryError?.message || memoryError); }
    return typeof mission.result === 'string' ? mission.result : JSON.stringify(mission.result);
  }
}

export const shaynCore = new ShaynCore();
if (typeof window !== 'undefined') window.ShaynCore1 = shaynCore;
