// Shayn Cloud GPU Pool Manager v2
// Cloud-only. No local GPU, no paid API key, no quota/ToS bypass.
// Automatic image generation currently uses public Hugging Face ZeroGPU Spaces.
// Notebook providers are kept as informational/manual capacity because they are not
// persistent public worker endpoints.

const STORAGE_KEY = 'shayn.gpu_pool.v2';
const JOB_TIMEOUT_MS = 15 * 60_000;
const COOLDOWN_MS = 20_000;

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
  return w.status!=='offline' && now()-Number(w.lastUsed||0)>=COOLDOWN_MS;
}
function rankedImageWorkers(){
  return state.workers.filter(w=>workerReady(w))
    .sort((a,b)=>(Number(a.failures)-Number(b.failures)) ||
      (Number(a.lastUsed||0)-Number(b.lastUsed||0)) ||
      (Number(a.latencyMs||999999)-Number(b.latencyMs||999999)));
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
    w.status='online'; w.latencyMs=now()-started; w.lastError='';
    return true;
  }catch(e){
    w.status='offline'; w.lastError=String(e?.message||e); w.latencyMs=now()-started;
    return false;
  }
}
async function refreshWorkers(){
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
async function generateImage(prompt,options={}){
  const workers=rankedImageWorkers();
  if(!workers.length) throw new Error('gpu_pool_no_available_free_image_worker');
  const attempts=Math.min(workers.length,3);
  let lastError=null;
  for(let i=0;i<attempts;i++){
    const w=workers[i]; const started=now(); w.lastUsed=now(); w.status='busy'; save();
    const job={id:'img-'+now().toString(36),workerId:w.id,providerId:w.providerId,
      prompt:String(prompt||''),createdAt:now(),status:'running'};
    state.jobs.push(job); save();
    try{
      const payload={data:[
        String(prompt||''),
        Number(options.height)||1024,
        Number(options.width)||1024,
        Number(options.steps)||9,
        Number.isFinite(Number(options.seed))?Number(options.seed):42,
        options.randomizeSeed!==false
      ]};
      const submit=await request(w.base+'/gradio_api/call'+w.api,{
        method:'POST',body:JSON.stringify(payload)
      },15000);
      const eventId=submit?.event_id;
      if(!eventId) throw new Error('gpu_no_event_id');
      const result=await waitForResult(w,eventId);
      const imageUrl=imageUrlFromResult(w,result);
      if(!imageUrl) throw new Error('gpu_result_has_no_image_url');
      w.status='online'; w.failures=0; w.latencyMs=now()-started;
      job.status='completed'; job.completedAt=now(); job.imageUrl=imageUrl; job.result=result;
      save();
      return {ok:true,imageUrl,worker:{id:w.id,name:w.name,providerId:w.providerId},
        elapsedMs:now()-started,result};
    }catch(error){
      lastError=error; w.status='offline'; w.failures=Number(w.failures||0)+1;
      w.lastError=String(error?.message||error); job.status='failed'; job.error=w.lastError; job.completedAt=now(); save();
    }
  }
  throw lastError||new Error('gpu_image_generation_failed');
}
function snapshot(){
  return {
    version:2,localGpu:false,cloudOnly:true,
    providers:PROVIDERS.map(p=>({...p,registeredWorkers:state.workers.filter(w=>w.providerId===p.id).length})),
    workers:state.workers.map(w=>({...w})),
    jobs:state.jobs.slice(-30).map(j=>({...j})),
    totals:{
      workers:state.workers.length,
      onlineWorkers:state.workers.filter(w=>w.status==='online').length,
      usableWorkers:state.workers.filter(workerReady).length,
      providers:PROVIDERS.length
    }
  };
}
const shaynGpuPoolManager={
  version:2,
  providers:()=>PROVIDERS.map(p=>({...p})),
  listWorkers:()=>state.workers.map(w=>({...w})),
  refreshWorkers, snapshot, generateImage,
  getLastJob:()=>state.jobs[state.jobs.length-1]||null
};
if(typeof window!=='undefined') window.shaynGpuPoolManager=shaynGpuPoolManager;
export {shaynGpuPoolManager,PROVIDERS};
