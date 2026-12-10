// Shayn Cloud GPU Pool Manager v3
// Cloud-only. No local GPU, no paid API key, no quota/ToS bypass.
// Automatic image generation currently uses public Hugging Face ZeroGPU Spaces.
// Notebook providers are kept as informational/manual capacity because they are not
// persistent public worker endpoints.

const STORAGE_KEY = 'shayn.gpu_pool.v3';
const JOB_TIMEOUT_MS = 15 * 60_000;
const COOLDOWN_MS = 20_000;
const DISCOVERY_TTL_MS = 30 * 60_000;
const QUARANTINE_MS = 10 * 60_000;
const MAX_FAILURES_BEFORE_QUARANTINE = 3;
let lastDiscoveryAt = 0;

const PROVIDERS = [
  { id:'huggingface-zerogpu', name:'Hugging Face ZeroGPU', mode:'public-gradio', quota:'provider/account dependent', enabled:true,
    docs:'https://huggingface.co/docs/hub/main/spaces-zerogpu' },
  { id:'kaggle', name:'Kaggle', mode:'interactive-notebook', quota:'provider dependent', enabled:false,
    docs:'https://www.kaggle.com/' },
  { id:'colab', name:'Google Colab', mode:'interactive-notebook', quota:'provider dependent', enabled:false,
    docs:'https://colab.research.google.com/' },
  { id:'lightning', name:'Lightning AI', mode:'cloud-worker', quota:'provider dependent', enabled:false,
    docs:'https://lightning.ai/' },
  { id:'modal', name:'Modal', mode:'serverless-worker', quota:'provider dependent', enabled:false,
    docs:'https://modal.com/' },
  { id:'paperspace', name:'Paperspace', mode:'cloud-worker', quota:'provider dependent', enabled:false,
    docs:'https://www.paperspace.com/' }
];

// Public Spaces whose image endpoint/schema has been verified.
// They are independent public workers; Shayn rotates between them rather than
// hammering one Space until it is unavailable.
const IMAGE_WORKERS = [
  { id:'hf-zimage-mrfakename', providerId:'huggingface-zerogpu', name:'Z-Image Turbo · mrfakename',
    base:'https://mrfakename-z-image-turbo.hf.space', api:'/generate_image',
    capabilities:['image','inference'], latencyMs:0, failures:0, lastUsed:0, status:'unknown',
    score:0, queueMs:0, successes:0, totalJobs:0, quarantinedUntil:0,
    score:0,
    schema:'prompt,height,width,num_inference_steps,seed,randomize_seed' },
  { id:'hf-zimage-linoyts', providerId:'huggingface-zerogpu', name:'Z-Image Turbo · linoyts',
    base:'https://linoyts-z-image-turbo-realism.hf.space', api:'/generate_image',
    capabilities:['image','inference'], latencyMs:0, failures:0, lastUsed:0, status:'unknown',
    schema:'prompt,height,width,num_inference_steps,seed,randomize_seed' },
  { id:'hf-zimage-bep40', providerId:'huggingface-zerogpu', name:'Z-Image Turbo · bep40',
    base:'https://bep40-z-image-turbo.hf.space', api:'/generate_image',
    capabilities:['image','inference'], latencyMs:0, failures:0, lastUsed:0, status:'unknown',
    schema:'prompt,height,width,num_inference_steps,seed,randomize_seed' }
];

function now(){ return Date.now(); }
function loadState(){
  try{
    const x=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    return x&&typeof x==='object'?x:{jobs:[],updatedAt:0};
  }catch(_){return {jobs:[],updatedAt:0};}
}
const state=loadState();
state.jobs=Array.isArray(state.jobs)?state.jobs:[];
state.workers=IMAGE_WORKERS.map(w=>({...w}));

function save(){try{state.updatedAt=now();localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(_){}}
function providerFor(id){return PROVIDERS.find(p=>p.id===id)||null;}
function workerReady(w){
  return w.status!=='offline' && now()-Number(w.lastUsed||0)>=COOLDOWN_MS &&
    now()>=Number(w.quarantinedUntil||0);
}
function workerScore(w){
  const successRate=Number(w.totalJobs||0)>0?Number(w.successes||0)/Number(w.totalJobs||0):0.7;
  const failPenalty=Math.min(Number(w.failures||0)*18,72);
  const latency=Number(w.latencyMs||0);
  const latencyScore=latency?Math.max(0,100-Math.min(latency/100,100)):60;
  const queue=Number(w.queueMs||0);
  const queueScore=queue?Math.max(0,100-Math.min(queue/100,100)):60;
  const health=w.status==='online'?100:70;
  return Math.round((successRate*35)+(latencyScore*.25)+(queueScore*.15)+(health*.15)-failPenalty);
}
function rankWorkers(workers){
  return workers.map(w=>{w.score=workerScore(w);return w;}).sort((a,b)=>
    (b.score-a.score)||(Number(a.failures)-Number(b.failures))||
    (Number(a.lastUsed||0)-Number(b.lastUsed||0)));
}
function rankedImageWorkers(){
  return rankWorkers(state.workers.filter(w=>workerReady(w)));
}
async function request(url,options={},timeout=8000){
  const c=new AbortController(); const t=setTimeout(()=>c.abort(),timeout);
  try{
    const r=await fetch(url,{...options,signal:c.signal,cache:'no-store',
      headers:{Accept:'application/json','Content-Type':'application/json',...(options.headers||{})}});
    const txt=await r.text();
    let data=null; try{data=txt?JSON.parse(txt):null}catch(_){data={raw:txt};}
    if(!r.ok) throw new Error('http_'+r.status);
    return data;
  }finally{clearTimeout(t);}
}
async function healthCheck(w){
  const started=now();
  try{
    const r=await fetch(w.base+'/gradio_api/info',{method:'GET',cache:'no-store'});
    if(!r.ok) throw new Error('http_'+r.status);
    w.status='online'; w.latencyMs=now()-started; w.lastError=''; w.score=workerScore(w);
    return true;
  }catch(e){
    w.status='offline'; w.lastError=String(e?.message||e); w.latencyMs=now()-started; w.score=workerScore(w);
    return false;
  }
}
async function discoverPublicZeroGpuImageWorkers(force=false){
  if(!force && now()-lastDiscoveryAt<DISCOVERY_TTL_MS) return 0;
  lastDiscoveryAt=now();
  const terms=['z-image','image-generation','stable-diffusion','flux'];
  const found=[];
  for(const term of terms){
    try{
      const r=await fetch('https://huggingface.co/api/spaces?search='+encodeURIComponent(term)+'&limit=20&sort=likes&direction=-1',{cache:'no-store',headers:{Accept:'application/json'}});
      if(!r.ok) continue;
      const spaces=await r.json();
      for(const s of Array.isArray(spaces)?spaces:[]){
        const id=String(s?.id||'');
        if(!id||found.some(x=>x.id===id)) continue;
        try{
          const meta=await fetch('https://huggingface.co/api/spaces/'+id,{cache:'no-store',headers:{Accept:'application/json'}});
          if(!meta.ok) continue;
          const m=await meta.json();
          const hw=String(m?.runtime?.hardware||m?.hardware||'').toLowerCase();
          const sdk=String(m?.sdk||m?.runtime?.sdk||'').toLowerCase();
          if(!hw.includes('zero') || !sdk.includes('gradio')) continue;
          const base='https://'+id.toLowerCase().replace(/[^a-z0-9._-]+/g,'-')+'.hf.space';
          const info=await fetch(base+'/gradio_api/info',{cache:'no-store',headers:{Accept:'application/json'}});
          if(!info.ok) continue;
          const infoJson=await info.json();
          const endpoints=Array.isArray(infoJson?.named_endpoints)?infoJson.named_endpoints:Object.entries(infoJson?.named_endpoints||{}).map(([k,v])=>({api_name:k,...v}));
          const endpoint=endpoints.find(e=>{
            const raw=JSON.stringify(e).toLowerCase();
            return raw.includes('image') && !raw.includes('upload');
          });
          if(!endpoint) continue;
          const apiName=String(endpoint.api_name||endpoint.api_name?.name||'').replace(/^\//,'');
          if(!apiName) continue;
          const workerId='hf-auto-'+id.toLowerCase().replace(/[^a-z0-9]+/g,'-');
          found.push({
            id:workerId,providerId:'huggingface-zerogpu',
            name:'ZeroGPU · '+id,
            base,api:'/'+apiName,
            capabilities:['image','inference','auto-discovered'],
            latencyMs:0,failures:0,lastUsed:0,status:'unknown',
            schema:'auto-discovered',
            endpointParameters:endpoint.parameters||endpoint.inputs||[],
            discoveredAt:now(),
            source:'Hugging Face public Space'
          });
        }catch(_){}
      }
    }catch(_){}
  }
  const existing=new Map(state.workers.map(w=>[w.id,w]));
  for(const w of found){
    const old=existing.get(w.id);
    if(old) Object.assign(old,w,{failures:old.failures||0,lastUsed:old.lastUsed||0,status:old.status||'unknown'});
    else state.workers.push(w);
  }
  save();
  return found.length;
}
async function refreshWorkers(){
  await discoverPublicZeroGpuImageWorkers().catch(()=>0);
  const results=await Promise.all(state.workers.map(async w=>({id:w.id,online:await healthCheck(w)})));
  save(); return results;
}
function parseSseChunk(text){
  const lines=String(text||'').split(/\r?\n/); const events=[];
  let event='message',data='';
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
    const text=await r.text();
    const events=parseSseChunk(text);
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
      if(x.startsWith('http')) return x;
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
  if(w.schema!=='auto-discovered') return {data:[
    String(prompt||''),Number(options.height)||1024,Number(options.width)||1024,
    Number(options.steps)||9,Number.isFinite(Number(options.seed))?Number(options.seed):42,
    options.randomizeSeed!==false
  ]};
  const params=Array.isArray(w.endpointParameters)?w.endpointParameters:[];
  if(!params.length) return {data:[String(prompt||''),Number(options.height)||1024,Number(options.width)||1024,Number(options.steps)||9,42,true]};
  const data=params.map((p)=>{
    const n=String(p?.parameter_name||p?.name||p?.label||'').toLowerCase();
    if(n.includes('prompt')||n.includes('text')) return String(prompt||'');
    if(n==='height'||n.includes('height')) return Number(options.height)||1024;
    if(n==='width'||n.includes('width')) return Number(options.width)||1024;
    if(n.includes('step')) return Number(options.steps)||9;
    if(n.includes('seed')) return Number.isFinite(Number(options.seed))?Number(options.seed):42;
    if(n.includes('random')) return options.randomizeSeed!==false;
    if('default' in (p||{})) return p.default;
    const t=String(p?.type||'').toLowerCase();
    if(t.includes('number')||t.includes('int')) return 1;
    if(t.includes('bool')) return false;
    return '';
  });
  return {data};
}
async function generateImage(prompt,options={}){
  await discoverPublicZeroGpuImageWorkers().catch(()=>0);
  const workers=rankedImageWorkers();
  if(!workers.length) throw new Error('gpu_pool_no_available_free_image_worker');
  const attempts=Math.min(workers.length,Math.max(3,Math.min(8,workers.length)));
  let lastError=null;
  for(let i=0;i<attempts;i++){
    const w=workers[i]; const started=now(); w.lastUsed=now(); w.status='busy'; save();
    const job={id:'img-'+now().toString(36),workerId:w.id,providerId:w.providerId,
      prompt:String(prompt||''),createdAt:now(),status:'running'};
    state.jobs.push(job); save();
    try{
      const payload=buildPayload(w,prompt,options);
      const submit=await request(w.base+'/gradio_api/call'+w.api,{
        method:'POST',body:JSON.stringify(payload)
      },15000);
      const eventId=submit?.event_id;
      if(!eventId) throw new Error('gpu_no_event_id');
      const result=await waitForResult(w,eventId);
      const imageUrl=imageUrlFromResult(w,result);
      if(!imageUrl) throw new Error('gpu_result_has_no_image_url');
      w.status='online'; w.failures=0; w.successes=Number(w.successes||0)+1;
      w.totalJobs=Number(w.totalJobs||0)+1; w.latencyMs=now()-started; w.queueMs=0; w.score=workerScore(w);
      job.status='completed'; job.completedAt=now(); job.imageUrl=imageUrl; job.result=result;
      save();
      return {ok:true,imageUrl,worker:{id:w.id,name:w.name,providerId:w.providerId},
        elapsedMs:now()-started,result};
    }catch(error){
      lastError=error; w.status='offline'; w.failures=Number(w.failures||0)+1; w.totalJobs=Number(w.totalJobs||0)+1;
      if(w.failures>=MAX_FAILURES_BEFORE_QUARANTINE) w.quarantinedUntil=now()+QUARANTINE_MS;
      w.score=workerScore(w);
      w.lastError=String(error?.message||error); job.status='failed'; job.error=w.lastError; job.completedAt=now(); save();
    }
  }
  throw lastError||new Error('gpu_image_generation_failed');
}
function snapshot(){
  return {
    version:4,localGpu:false,cloudOnly:true,
    providers:PROVIDERS.map(p=>({...p,registeredWorkers:state.workers.filter(w=>w.providerId===p.id).length})),
    workers:state.workers.map(w=>({...w})),
    jobs:state.jobs.slice(-30).map(j=>({...j})),
    totals:{
      topWorkers:rankWorkers(state.workers.slice()).slice(0,5).map(w=>({id:w.id,name:w.name,score:w.score,status:w.status,latencyMs:w.latencyMs,failures:w.failures})),
      workers:state.workers.length,
      onlineWorkers:state.workers.filter(w=>w.status==='online').length,
      usableWorkers:state.workers.filter(workerReady).length,
      providers:PROVIDERS.length
    }
  };
}
const shaynGpuPoolManager={
  version:4,
  providers:()=>PROVIDERS.map(p=>({...p})),
  listWorkers:()=>state.workers.map(w=>({...w})),
  refreshWorkers, snapshot, generateImage, discoverPublicZeroGpuImageWorkers, rankWorkers, workerScore,
  getLastJob:()=>state.jobs[state.jobs.length-1]||null
};
if(typeof window!=='undefined') window.shaynGpuPoolManager=shaynGpuPoolManager;
export {shaynGpuPoolManager,PROVIDERS};
