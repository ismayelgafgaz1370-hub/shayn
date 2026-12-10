// Shayn Cloud GPU Pool Manager v1
// Cloud-only: deliberately excludes the user's local GPU.
// This module coordinates permitted external workers; it never creates fake capacity
// and never bypasses provider quotas, authentication, anti-abuse rules, or ToS.

const STORAGE_KEY = 'shayn.gpu_pool.v1';
const HEARTBEAT_MS = 30_000;
const JOB_TIMEOUT_MS = 15 * 60_000;

const PROVIDERS = [
  { id:'kaggle', name:'Kaggle', mode:'notebook-worker', quota:'dynamic/weekly', enabled:true,
    docs:'https://www.kaggle.com/' },
  { id:'colab', name:'Google Colab', mode:'notebook-worker', quota:'dynamic', enabled:true,
    docs:'https://colab.research.google.com/' },
  { id:'huggingface-zerogpu', name:'Hugging Face ZeroGPU', mode:'gradio-worker', quota:'daily', enabled:true,
    docs:'https://huggingface.co/docs/hub/main/spaces-zerogpu' },
  { id:'lightning', name:'Lightning AI', mode:'cloud-worker', quota:'provider-defined', enabled:true,
    docs:'https://lightning.ai/' },
  { id:'modal', name:'Modal', mode:'serverless-worker', quota:'provider-defined', enabled:true,
    docs:'https://modal.com/' },
  { id:'paperspace', name:'Paperspace', mode:'cloud-worker', quota:'provider-defined', enabled:true,
    docs:'https://www.paperspace.com/' }
];

function now(){ return Date.now(); }
function id(prefix='gpu'){ return prefix+'-'+now().toString(36)+'-'+Math.random().toString(36).slice(2,8); }
function cleanUrl(value){
  try { const u=new URL(String(value||'').trim()); if(!/^https?:$/.test(u.protocol)) return ''; return u.toString().replace(/\/$/,''); }
  catch(_) { return ''; }
}
function loadState(){
  try {
    const raw=localStorage.getItem(STORAGE_KEY);
    const parsed=raw?JSON.parse(raw):null;
    return parsed && typeof parsed==='object' ? parsed : {workers:[],jobs:[],updatedAt:0};
  } catch(_) { return {workers:[],jobs:[],updatedAt:0}; }
}
function saveState(state){
  try { state.updatedAt=now(); localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); } catch(_) {}
}
const state=loadState();
state.workers=Array.isArray(state.workers)?state.workers:[];
state.jobs=Array.isArray(state.jobs)?state.jobs:[];

function providerFor(id){ return PROVIDERS.find(p=>p.id===id)||null; }
function normalizeWorker(input){
  const provider=providerFor(input?.providerId);
  const endpoint=cleanUrl(input?.endpoint);
  if(!provider || !endpoint) throw new Error('worker_provider_or_endpoint_invalid');
  return {
    id:String(input.id||id('worker')),
    providerId:provider.id,
    name:String(input.name||provider.name+' Worker').slice(0,120),
    endpoint,
    capabilities:Array.isArray(input.capabilities)?[...new Set(input.capabilities.map(String))].slice(0,50):['image','inference'],
    vramGb:Number(input.vramGb)||0,
    score:Number(input.score)||0,
    status:'unknown',
    lastSeen:0,
    latencyMs:0,
    busy:false,
    createdAt:Number(input.createdAt)||now()
  };
}
async function requestJson(url,options={},timeout=8000){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort('timeout'),timeout);
  try{
    const response=await fetch(url,{...options,signal:controller.signal,cache:'no-store',headers:{Accept:'application/json','Content-Type':'application/json',...(options.headers||{})}});
    const text=await response.text();
    let data=null; try{data=text?JSON.parse(text):null}catch(_){data={raw:text.slice(0,1000)}}
    if(!response.ok) throw new Error('http_'+response.status);
    return data;
  } finally { clearTimeout(timer); }
}
async function heartbeat(worker){
  const started=now();
  try{
    const data=await requestJson(worker.endpoint+'/health',{method:'GET'},5000);
    worker.status=data?.status==='online'?'online':'ready';
    worker.lastSeen=now(); worker.latencyMs=now()-started;
    return {ok:true,data};
  }catch(error){
    worker.status='offline'; worker.lastError=String(error?.message||error);
    worker.latencyMs=now()-started;
    return {ok:false,error:worker.lastError};
  }
}
function registerWorker(input){
  const worker=normalizeWorker(input);
  const existing=state.workers.findIndex(w=>w.id===worker.id || w.endpoint===worker.endpoint);
  if(existing>=0) state.workers[existing]={...state.workers[existing],...worker};
  else state.workers.push(worker);
  saveState(state);
  return {...worker};
}
function removeWorker(workerId){
  const before=state.workers.length;
  state.workers=state.workers.filter(w=>w.id!==workerId);
  saveState(state);
  return before!==state.workers.length;
}
async function refreshWorkers(){
  const results=await Promise.all(state.workers.map(async worker=>({workerId:worker.id,...await heartbeat(worker)})));
  saveState(state);
  return results;
}
function capabilityMatch(worker,task){
  const wanted=String(task?.type||'inference').toLowerCase();
  return worker.capabilities.includes(wanted) || worker.capabilities.includes('inference');
}
function rankWorkers(task){
  return state.workers.filter(w=>w.status!=='offline' && !w.busy && capabilityMatch(w,task))
    .sort((a,b)=>(Number(b.score)-Number(a.score)) || (Number(a.latencyMs||999999)-Number(b.latencyMs||999999)));
}
async function submit(task){
  const workers=rankWorkers(task);
  if(!workers.length) throw new Error('gpu_pool_no_ready_worker');
  const worker=workers[0];
  const job={id:id('job'),workerId:worker.id,type:String(task?.type||'inference'),createdAt:now(),status:'running'};
  state.jobs.push(job); worker.busy=true; saveState(state);
  try{
    const result=await requestJson(worker.endpoint+'/v1/jobs',{
      method:'POST',
      body:JSON.stringify({jobId:job.id,type:job.type,payload:task?.payload||{},timeoutMs:JOB_TIMEOUT_MS})
    },JOB_TIMEOUT_MS);
    job.status='completed'; job.completedAt=now(); job.result=result;
    return result;
  }catch(error){
    job.status='failed'; job.completedAt=now(); job.error=String(error?.message||error);
    throw error;
  }finally{
    worker.busy=false; saveState(state);
  }
}
function snapshot(){
  const online=state.workers.filter(w=>w.status==='online').length;
  return {
    version:1,
    localGpu:false,
    cloudOnly:true,
    providers:PROVIDERS.map(p=>({...p,registeredWorkers:state.workers.filter(w=>w.providerId===p.id).length})),
    workers:state.workers.map(w=>({...w})),
    jobs:state.jobs.slice(-50).map(j=>({...j})),
    totals:{workers:state.workers.length,onlineWorkers:online,providers:PROVIDERS.length}
  };
}
function clearOfflineWorkers(){
  state.workers=state.workers.filter(w=>w.status!=='offline');
  saveState(state);
}
const shaynGpuPoolManager={
  version:1,
  providers:()=>PROVIDERS.map(p=>({...p})),
  listWorkers:()=>state.workers.map(w=>({...w})),
  registerWorker,
  removeWorker,
  refreshWorkers,
  submit,
  snapshot,
  clearOfflineWorkers
};
if(typeof window!=='undefined'){
  window.shaynGpuPoolManager=shaynGpuPoolManager;
  window.addEventListener('beforeunload',()=>saveState(state));
}
export { shaynGpuPoolManager, PROVIDERS };
