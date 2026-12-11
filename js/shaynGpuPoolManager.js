// Shayn Cloud GPU Pool Manager v6
// Cloud-only. Free/public capacity only. No local GPU, paid API key, quota bypass, or ToS bypass.
// Scheduler priorities: quota safety -> availability -> queue -> measured speed -> success rate.
// Weekly-reserve capacity is never consumed by the automatic image route.

const STORAGE_KEY = 'shayn.gpu_pool.v6';
const MAX_POOL_CONCURRENCY = 24;
const POOL_QUEUE_TIMEOUT_MS = 30_000;
let activePoolJobs = 0;
const poolWaiters = [];
const JOB_TIMEOUT_MS = 15 * 60_000;
const COOLDOWN_MS = 15_000;
const DISCOVERY_TTL_MS = 30 * 60_000;
const HEALTH_TTL_MS = 5 * 60_000;
const QUARANTINE_MS = 10 * 60_000;
const QUOTA_PAUSE_MS = 24 * 60 * 60_000;
const MAX_FAILURES_BEFORE_QUARANTINE = 3;
const MAX_ATTEMPTS = 24;
const MAX_DISCOVERY_RESULTS_PER_TERM = 50;
const DEFAULT_SIZE = 1024;
const DEFAULT_STEPS = 9;
let lastDiscoveryAt = 0;

const PROVIDERS = [
  { id:'huggingface-zerogpu', name:'Hugging Face ZeroGPU', mode:'public-gradio', quota:'daily/account dependent', quotaMode:'daily', enabled:true,
    docs:'https://huggingface.co/docs/hub/main/spaces-zerogpu' },
  { id:'kaggle', name:'Kaggle', mode:'interactive-notebook', quota:'weekly/provider dependent', quotaMode:'weekly-reserve', enabled:false,
    docs:'https://www.kaggle.com/' },
  { id:'colab', name:'Google Colab', mode:'interactive-notebook', quota:'dynamic/provider dependent', quotaMode:'manual-only', enabled:false,
    docs:'https://colab.research.google.com/' },
  { id:'lightning', name:'Lightning AI', mode:'cloud-worker', quota:'provider dependent', quotaMode:'unknown', enabled:false,
    docs:'https://lightning.ai/' },
  { id:'modal', name:'Modal', mode:'serverless-worker', quota:'provider dependent', quotaMode:'paid-or-provider', enabled:false,
    docs:'https://modal.com/' },
  { id:'paperspace', name:'Paperspace', mode:'cloud-worker', quota:'provider dependent', quotaMode:'paid-or-provider', enabled:false,
    docs:'https://www.paperspace.com/' }
];

const IMAGE_WORKERS = [
  { id:'hf-zimage-mrfakename', providerId:'huggingface-zerogpu', name:'Z-Image Turbo · mrfakename',
    base:'https://mrfakename-z-image-turbo.hf.space', api:'/generate_image',
    capabilities:['image','inference'], latencyMs:0, failures:0, lastUsed:0, status:'unknown',
    score:0, queueMs:0, successes:0, totalJobs:0, quarantinedUntil:0,
    quotaMode:'daily', quotaRemainingSec:null, quotaResetAt:null, quotaExhausted:false,
    lastHealthAt:0, lastError:'', schema:'prompt,height,width,num_inference_steps,seed,randomize_seed' },
  { id:'hf-zimage-linoyts', providerId:'huggingface-zerogpu', name:'Z-Image Turbo · linoyts',
    base:'https://linoyts-z-image-turbo-realism.hf.space', api:'/generate_image',
    capabilities:['image','inference'], latencyMs:0, failures:0, lastUsed:0, status:'unknown',
    score:0, queueMs:0, successes:0, totalJobs:0, quarantinedUntil:0,
    quotaMode:'daily', quotaRemainingSec:null, quotaResetAt:null, quotaExhausted:false,
    lastHealthAt:0, lastError:'', schema:'prompt,height,width,num_inference_steps,seed,randomize_seed' },
  { id:'hf-zimage-bep40', providerId:'huggingface-zerogpu', name:'Z-Image Turbo · bep40',
    base:'https://bep40-z-image-turbo.hf.space', api:'/generate_image',
    capabilities:['image','inference'], latencyMs:0, failures:0, lastUsed:0, status:'unknown',
    score:0, queueMs:0, successes:0, totalJobs:0, quarantinedUntil:0,
    quotaMode:'daily', quotaRemainingSec:null, quotaResetAt:null, quotaExhausted:false,
    lastHealthAt:0, lastError:'', schema:'prompt,height,width,num_inference_steps,seed,randomize_seed' }
];

function now(){ return Date.now(); }
function clamp(n,min,max,fallback){ const x=Number(n); return Number.isFinite(x)?Math.min(max,Math.max(min,x)):fallback; }
function loadState(){
  try{
    const x=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    return x&&typeof x==='object'?x:{jobs:[],updatedAt:0};
  }catch(_){ return {jobs:[],updatedAt:0}; }
}
const state=loadState();
state.jobs=Array.isArray(state.jobs)?state.jobs:[];
state.workers=Array.isArray(state.workers)?state.workers:[];
for(const seed of IMAGE_WORKERS){
  const existing=state.workers.find(w=>w.id===seed.id);
  if(existing) Object.assign(existing,seed,{failures:Number(existing.failures||0),successes:Number(existing.successes||0),totalJobs:Number(existing.totalJobs||0),lastUsed:Number(existing.lastUsed||0),status:existing.status||'unknown'});
  else state.workers.push({...seed});
}
state.workers=state.workers.map(w=>({
  ...w,
  failures:Number(w.failures||0),successes:Number(w.successes||0),totalJobs:Number(w.totalJobs||0),
  lastUsed:Number(w.lastUsed||0),quarantinedUntil:Number(w.quarantinedUntil||0),
  lastHealthAt:Number(w.lastHealthAt||0),quotaRemainingSec:w.quotaRemainingSec==null?null:Number(w.quotaRemainingSec),
  quotaResetAt:w.quotaResetAt||null,quotaExhausted:Boolean(w.quotaExhausted)
}));
function save(){ try{state.updatedAt=now();localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(_){} }
function providerFor(id){ return PROVIDERS.find(p=>p.id===id)||null; }
function isWeeklyReserve(w){ return String(w.quotaMode||providerFor(w.providerId)?.quotaMode||'').toLowerCase()==='weekly-reserve'; }
function isQuotaPaused(w){
  if(w.quotaExhausted){
    if(w.quotaResetAt && now()>=new Date(w.quotaResetAt).getTime()){ w.quotaExhausted=false; w.pausedReason=''; }
    else if(!w.quotaResetAt && Number(w.quotaRecheckAt||0) && now()>=Number(w.quotaRecheckAt)){ w.quotaExhausted=false; w.pausedReason=''; }
  }
  return Boolean(w.quotaExhausted);
}
async function acquirePoolSlot(){
  if(activePoolJobs < MAX_POOL_CONCURRENCY){ activePoolJobs++; return; }
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{ const i=poolWaiters.indexOf(waiter); if(i>=0) poolWaiters.splice(i,1); reject(new Error('gpu_pool_queue_timeout')); },POOL_QUEUE_TIMEOUT_MS);
    const waiter=()=>{ clearTimeout(timer); activePoolJobs++; resolve(); };
    poolWaiters.push(waiter);
  });
}
function releasePoolSlot(){
  activePoolJobs=Math.max(0,activePoolJobs-1);
  const next=poolWaiters.shift();
  if(next) next();
}
function workerReady(w){
  if(!w || isWeeklyReserve(w) || isQuotaPaused(w)) return false;
  return w.status!=='offline' && w.status!=='busy' && w.status!=='cooldown' && now()-Number(w.lastUsed||0)>=COOLDOWN_MS &&
    now()>=Number(w.quarantinedUntil||0) && now()>=Number(w.cooldownUntil||0);
}
function workerScore(w){
  const total=Number(w.totalJobs||0);
  const successRate=total>0?Number(w.successes||0)/total:0.65;
  const failPenalty=Math.min(Number(w.failures||0)*20,80);
  const latency=Number(w.latencyMs||0);
  const latencyScore=latency?Math.max(0,100-Math.min(latency/80,100)):55;
  const queue=Number(w.queueMs||0);
  const queueScore=queue?Math.max(0,100-Math.min(queue/100,100)):55;
  const health=w.status==='online'?100:w.status==='busy'?75:50;
  const quota=Number.isFinite(Number(w.quotaRemainingSec))?Math.min(100,Number(w.quotaRemainingSec)/3):70;
  const benchmark=Number.isFinite(Number(w.benchmarkMs))&&Number(w.benchmarkMs)>0?Math.max(0,100-Math.min(Number(w.benchmarkMs)/100,100)):50;
  const capacityPenalty=Number(w.capacityFailures||0)*8;
  const cooldownPenalty=Number(w.cooldownUntil||0)>now()?20:0;
  return Math.round((quota*.20)+(successRate*100*.30)+(latencyScore*.15)+(queueScore*.10)+(health*.10)+(benchmark*.15)-failPenalty-capacityPenalty-cooldownPenalty);
}
function rankWorkers(workers){
  return workers.map(w=>{w.score=workerScore(w);return w;}).sort((a,b)=>
    (b.score-a.score)||(Number(a.failures)-Number(b.failures))||(Number(a.lastUsed||0)-Number(b.lastUsed||0)));
}
function rankedImageWorkers(){ return rankWorkers(state.workers.filter(workerReady)); }

function classifyError(error){
  const s=String(error?.message||error||'').toLowerCase();
  if(/quota|exceed|exhaust|daily limit|usage limit|rate.?limit|too many requests/.test(s)) return 'quota';
  if(/queue|queued|busy|capacity|unavailable|overloaded|503|429/.test(s)) return 'capacity';
  if(/timeout|abort|network|failed to fetch|fetch/.test(s)) return 'network';
  if(/401|403|unauthorized|forbidden|auth/.test(s)) return 'auth';
  if(/schema|parameter|invalid|no image|endpoint/.test(s)) return 'endpoint';
  return 'unknown';
}
function pauseForQuota(w,reason='quota'){
  w.quotaExhausted=true; w.pausedReason=reason; w.quotaRecheckAt=now()+QUOTA_PAUSE_MS;
  w.status='paused'; w.quotaResetAt=w.quotaResetAt||new Date(w.quotaRecheckAt).toISOString();
}
function reviveExpiredStates(){
  for(const w of state.workers){
    if(w.quarantinedUntil && now()>=Number(w.quarantinedUntil)) w.quarantinedUntil=0;
    if(w.cooldownUntil && now()>=Number(w.cooldownUntil)){ w.cooldownUntil=0; if(w.status==='cooldown') w.status='unknown'; }
    if(w.quotaExhausted && ((w.quotaResetAt&&now()>=new Date(w.quotaResetAt).getTime())||(!w.quotaResetAt&&now()>=Number(w.quotaRecheckAt||0)))){
      w.quotaExhausted=false; w.pausedReason=''; w.quotaRecheckAt=0; w.quotaResetAt=null; w.status='unknown';
    }
  }
}
async function request(url,options={},timeout=8000){
  const c=new AbortController(); const t=setTimeout(()=>c.abort(),timeout);
  try{
    const r=await fetch(url,{...options,signal:c.signal,cache:'no-store',
      headers:{Accept:'application/json','Content-Type':'application/json',...(options.headers||{})}});
    const txt=await r.text();
    let data=null; try{data=txt?JSON.parse(txt):null;}catch(_){data={raw:txt};}
    if(!r.ok) throw new Error('http_'+r.status+(txt?' '+txt.slice(0,180):''));
    return data;
  }finally{clearTimeout(t);}
}
async function fetchJson(url,timeout=9000){
  return request(url,{method:'GET',headers:{Accept:'application/json'}},timeout);
}
async function healthCheck(w, options={}){
  reviveExpiredStates();
  if(isWeeklyReserve(w)||isQuotaPaused(w)) return false;
  const started=now();
  try{
    const info=await fetchJson(w.base+'/gradio_api/info',9000);
    const raw=JSON.stringify(info||{}).toLowerCase();
    if(!raw.includes('gradio')) throw new Error('not_gradio_api');
    const endpoint=endpointFromInfo(info);
    if(!endpoint) throw new Error('image_endpoint_unavailable');
    w.healthProbe={ok:true,endpoint:String(endpoint.api_name||endpoint.name||''),at:now()};
    w.status='online'; w.latencyMs=now()-started; w.lastHealthAt=now(); w.lastError=''; w.capacityFailures=0; w.cooldownUntil=0; w.score=workerScore(w);
    return true;
  }catch(e){
    w.status='offline'; w.latencyMs=now()-started; w.lastHealthAt=now(); w.healthProbe={ok:false,at:now()}; w.lastError=String(e?.message||e); w.score=workerScore(w);
    return false;
  }
}
function endpointFromInfo(info){
  const map=info?.named_endpoints||{};
  const entries=Array.isArray(map)?map:Object.entries(map).map(([k,v])=>({api_name:k,...v}));
  return entries.find(e=>{
    const raw=JSON.stringify(e).toLowerCase();
    return raw.includes('image') && !raw.includes('upload') && !raw.includes('input_image') && !raw.includes('mask');
  })||entries.find(e=>/generate|predict|infer/i.test(String(e.api_name||e.name||'')));
}
async function discoverPublicZeroGpuImageWorkers(force=false){
  if(!force && now()-lastDiscoveryAt<DISCOVERY_TTL_MS) return 0;
  lastDiscoveryAt=now();
  const terms=['z-image','image-generation','stable-diffusion','stable-diffusion-xl','sdxl','flux','text-to-image','diffusion','image-synthesis'];
  const found=[];
  for(const term of terms){
    try{
      const spaces=await fetchJson('https://huggingface.co/api/spaces?search='+encodeURIComponent(term)+'&limit='+MAX_DISCOVERY_RESULTS_PER_TERM+'&sort=likes&direction=-1',12000);
      for(const s of Array.isArray(spaces)?spaces:[]){
        const id=String(s?.id||'').trim();
        if(!id||found.some(x=>x.spaceId===id)) continue;
        try{
          const m=await fetchJson('https://huggingface.co/api/spaces/'+encodeURIComponent(id),12000);
          const hw=String(m?.runtime?.hardware||m?.hardware||m?.runtime?.raw?.hardware||'').toLowerCase();
          const accelerator=String(m?.runtime?.raw?.accelerator||'').toLowerCase();
          const sdk=String(m?.sdk||m?.runtime?.sdk||'').toLowerCase();
          if(!((hw.includes('zero')||accelerator==='zero')&&sdk.includes('gradio'))) continue;
          const base='https://'+id.toLowerCase().replace('/','-')+'.hf.space';
          const info=await fetchJson(base+'/gradio_api/info',10000);
          const endpoint=endpointFromInfo(info);
          if(!endpoint) continue;
          const apiName=String(endpoint.api_name||endpoint.name||'').replace(/^\//,'');
          if(!apiName) continue;
          found.push({
            spaceId:id,
            id:'hf-auto-'+id.toLowerCase().replace(/[^a-z0-9]+/g,'-'),
            providerId:'huggingface-zerogpu',
            name:'ZeroGPU · '+id,
            base,api:'/'+apiName,
            capabilities:['image','inference','auto-discovered'],
            latencyMs:0,failures:0,lastUsed:0,status:'unknown',score:0,queueMs:0,successes:0,totalJobs:0,quarantinedUntil:0,
            quotaMode:'daily',quotaRemainingSec:null,quotaResetAt:null,quotaExhausted:false,
            lastHealthAt:0,lastError:'',schema:'auto-discovered',
            endpointParameters:endpoint.parameters||endpoint.inputs||endpoint.input_components||[],
            discoveredAt:now(),source:'Hugging Face public ZeroGPU Space'
          });
        }catch(_){}
      }
    }catch(_){}
  }
  const existing=new Map(state.workers.map(w=>[w.id,w]));
  for(const w of found){
    const old=existing.get(w.id);
    if(old) Object.assign(old,w,{
      failures:old.failures||0,successes:old.successes||0,totalJobs:old.totalJobs||0,lastUsed:old.lastUsed||0,
      status:old.status||'unknown',quotaExhausted:Boolean(old.quotaExhausted),
      quotaResetAt:old.quotaResetAt||null,quotaRemainingSec:old.quotaRemainingSec??null
    });
    else state.workers.push(w);
  }
  save();
  return found.length;
}
async function refreshWorkers(){
  reviveExpiredStates();
  await discoverPublicZeroGpuImageWorkers().catch(()=>0);
  const candidates=state.workers.filter(w=>!isWeeklyReserve(w)&&!isQuotaPaused(w));
  const results=await Promise.all(candidates.map(async w=>({id:w.id,online:await healthCheck(w)})));
  rankWorkers(state.workers); save(); return results;
}
function parseSseChunk(text){
  const lines=String(text||'').split(/\r?\n/); const events=[]; let event='message',data='';
  for(const line of lines){
    if(line.startsWith('event:')) event=line.slice(6).trim();
    else if(line.startsWith('data:')) data+=(data?'\n':'')+line.slice(5).trim();
    else if(!line.trim()&&data){events.push({event,data});event='message';data='';}
  }
  if(data) events.push({event,data});
  return events;
}
async function waitForResult(w,eventId){
  const url=w.base+'/gradio_api/call'+w.api+'/'+encodeURIComponent(eventId);
  const c=new AbortController(); const timer=setTimeout(()=>c.abort(),JOB_TIMEOUT_MS);
  try{
    const r=await fetch(url,{method:'GET',signal:c.signal,cache:'no-store',headers:{Accept:'text/event-stream'}});
    if(!r.ok) throw new Error('poll_http_'+r.status);
    const text=await r.text(); const events=parseSseChunk(text);
    const complete=events.reverse().find(e=>e.event==='complete'||e.event==='error');
    if(!complete) throw new Error('gpu_no_complete_event');
    if(complete.event==='error') throw new Error(complete.data||'gpu_space_error');
    let data; try{data=JSON.parse(complete.data);}catch(_){data=complete.data;}
    return data;
  }finally{clearTimeout(timer);}
}
function imageUrlFromResult(w,data){
  const walk=(x)=>{
    if(!x)return null;
    if(typeof x==='string'){
      if(/^https?:\/\//i.test(x)) return x;
      if(x.includes('/gradio_api/file=')||x.startsWith('/')) return w.base+(x.startsWith('/')?'':'/')+x;
      return null;
    }
    if(Array.isArray(x)){for(const v of x){const u=walk(v);if(u)return u;}}
    if(typeof x==='object'){
      for(const k of ['url','path','image','name']){const u=walk(x[k]);if(u)return u;}
      for(const v of Object.values(x)){const u=walk(v);if(u)return u;}
    }
    return null;
  };
  return walk(data);
}
function buildPayload(w,prompt,options={}){
  const height=clamp(options.height,512,1536,DEFAULT_SIZE);
  const width=clamp(options.width,512,1536,DEFAULT_SIZE);
  const steps=clamp(options.steps,6,12,DEFAULT_STEPS);
  const seed=Number.isFinite(Number(options.seed))?Number(options.seed):Math.floor(Math.random()*2147483647);
  const randomize=options.randomizeSeed!==false;
  if(w.schema!=='auto-discovered') return {data:[String(prompt||''),height,width,steps,seed,randomize]};
  const params=Array.isArray(w.endpointParameters)?w.endpointParameters:[];
  if(!params.length) return {data:[String(prompt||''),height,width,steps,seed,randomize]};
  return {data:params.map(p=>{
    const n=String(p?.parameter_name||p?.name||p?.label||'').toLowerCase();
    if(n.includes('prompt')||n==='text'||n.includes('description')) return String(prompt||'');
    if(n==='height'||n.includes('height')) return height;
    if(n==='width'||n.includes('width')) return width;
    if(n.includes('step')) return steps;
    if(n==='seed'||n.endsWith('_seed')||n.includes('seed')) return seed;
    if(n.includes('random')) return randomize;
    if('default' in (p||{})) return p.default;
    const t=String(p?.type||'').toLowerCase();
    if(t.includes('bool')) return false;
    if(t.includes('number')||t.includes('int')||t.includes('float')) return 1;
    return '';
  })};
}
function loadImage(url,timeout=15000){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    let done=false;
    const finish=(ok,error)=>{
      if(done)return; done=true; clearTimeout(timer);
      if(ok&&img.naturalWidth>0&&img.naturalHeight>0) resolve({width:img.naturalWidth,height:img.naturalHeight});
      else reject(error||new Error('gpu_invalid_image'));
    };
    const timer=setTimeout(()=>finish(false,new Error('gpu_image_validation_timeout')),timeout);
    img.onload=()=>finish(true);
    img.onerror=()=>finish(false,new Error('gpu_image_load_failed'));
    img.src=url+(url.includes('?')?'&':'?')+'shayn_validate='+now();
  });
}
function recordFailure(w,error){
  const kind=classifyError(error);
  w.failures=Number(w.failures||0)+1; w.totalJobs=Number(w.totalJobs||0)+1;
  w.lastError=String(error?.message||error); w.lastErrorKind=kind;
  if(kind==='quota') pauseForQuota(w,'quota_exhausted');
  else if(kind==='capacity'){ w.capacityFailures=Number(w.capacityFailures||0)+1; w.cooldownUntil=now()+Math.min(120000,15000*Math.max(1,w.capacityFailures)); w.status='cooldown'; }
  else if(w.failures>=MAX_FAILURES_BEFORE_QUARANTINE){w.quarantinedUntil=now()+QUARANTINE_MS;w.status='quarantined';}
  else w.status='offline';
  w.score=workerScore(w); save();
}
function recordSuccess(w,elapsed){
  w.status='online'; w.failures=0; w.successes=Number(w.successes||0)+1; w.totalJobs=Number(w.totalJobs||0)+1;
  w.latencyMs=elapsed; w.benchmarkMs=w.benchmarkMs?Math.round((Number(w.benchmarkMs)*0.7)+(elapsed*0.3)):elapsed;
  w.queueMs=0; w.lastError=''; w.lastErrorKind=''; w.score=workerScore(w); save();
}
async function generateImage(prompt,options={}){
  await acquirePoolSlot();
  try{
    reviveExpiredStates();
    await discoverPublicZeroGpuImageWorkers().catch(()=>0);
    const workers=rankedImageWorkers();
    if(!workers.length) throw new Error('gpu_pool_no_available_free_image_worker');

    // Fan-out: use multiple independent free ZeroGPU workers concurrently.
    // GPUs are not combined into one inference; the first valid image wins, so
    // latency can drop when one worker is queued or slow.
    const candidates=workers.slice(0,Math.min(workers.length,MAX_ATTEMPTS));
    const runOne=async(w)=>{
      const started=now();
      w.lastUsed=now(); w.status='busy'; save();
      const job={id:'img-'+now().toString(36)+'-'+w.id,workerId:w.id,providerId:w.providerId,prompt:String(prompt||''),createdAt:now(),status:'running'};
      state.jobs.push(job); save();
      try{
        const payload=buildPayload(w,prompt,options);
        const submit=await request(w.base+'/gradio_api/call'+w.api,{method:'POST',body:JSON.stringify(payload)},20000);
        const eventId=submit?.event_id;
        if(!eventId) throw new Error('gpu_no_event_id');
        const result=await waitForResult(w,eventId);
        const imageUrl=imageUrlFromResult(w,result);
        if(!imageUrl) throw new Error('gpu_result_has_no_image_url');
        await loadImage(imageUrl,15000);
        const elapsed=now()-started;
        recordSuccess(w,elapsed);
        job.status='completed'; job.completedAt=now(); job.imageUrl=imageUrl; job.elapsedMs=elapsed; job.result=result; save();
        return {ok:true,imageUrl,worker:{id:w.id,name:w.name,providerId:w.providerId,score:w.score},elapsedMs:elapsed,result};
      }catch(error){
        recordFailure(w,error);
        job.status='failed'; job.error=String(error?.message||error); job.errorKind=classifyError(error); job.completedAt=now(); save();
        throw error;
      }
    };

    let lastError=null;
    const pending=candidates.map((w)=>runOne(w).catch(error=>{ lastError=error; return null; }));
    while(pending.length){
      const winner=await Promise.race(pending.map((p,i)=>p.then(v=>({i,v}))));
      if(winner.v?.ok){
        return {...winner.v, poolFanout:candidates.length, parallel:true};
      }
      pending.splice(winner.i,1);
    }
    throw lastError||new Error('gpu_image_generation_failed');
  } finally { releasePoolSlot(); }
}
function snapshot(){
  reviveExpiredStates();
  const ranked=rankWorkers(state.workers.slice());
  return {
    version:8,localGpu:false,cloudOnly:true,
    policy:{paidKeys:false,localGpu:false,weeklyReserveProtected:true,autoDiscovery:true,autoFailover:true,quotaAware:true,healthProbe:true,circuitBreaker:true,smartScheduler:true,concurrencyQueue:true,parallelFanout:true},
    providers:PROVIDERS.map(p=>({...p,registeredWorkers:state.workers.filter(w=>w.providerId===p.id).length})),
    workers:ranked.map(w=>({...w,eligible:workerReady(w),weeklyReserve:isWeeklyReserve(w)})),
    jobs:state.jobs.slice(-30).map(j=>({...j})),
    totals:{
      topWorkers:ranked.filter(w=>workerReady(w)).slice(0,5).map(w=>({id:w.id,name:w.name,score:w.score,status:w.status,latencyMs:w.latencyMs,failures:w.failures,quotaRemainingSec:w.quotaRemainingSec})),
      activePoolJobs,
      queuedPoolJobs:poolWaiters.length,
      maxPoolConcurrency:MAX_POOL_CONCURRENCY,
      parallelFanoutMax:MAX_ATTEMPTS,
      parallelIsolation:true,failedWorkerDoesNotStopPool:true,
      workers:state.workers.length,
      onlineWorkers:state.workers.filter(w=>w.status==='online').length,
      usableWorkers:state.workers.filter(workerReady).length,
      pausedQuotaWorkers:state.workers.filter(w=>isQuotaPaused(w)).length,
      protectedWeeklyWorkers:state.workers.filter(isWeeklyReserve).length,
      providers:PROVIDERS.length
    }
  };
}
const shaynGpuPoolManager={
  version:8,
  providers:()=>PROVIDERS.map(p=>({...p})),
  listWorkers:()=>state.workers.map(w=>({...w})),
  refreshWorkers,snapshot,generateImage,discoverPublicZeroGpuImageWorkers,rankWorkers,workerScore,
  getLastJob:()=>state.jobs[state.jobs.length-1]||null
};
if(typeof window!=='undefined') window.shaynGpuPoolManager=shaynGpuPoolManager;
export {shaynGpuPoolManager,PROVIDERS};
