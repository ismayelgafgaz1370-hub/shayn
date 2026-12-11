// Real Persian Kokoro/Ava-82M TTS adapter for Shayn Core 1.
// GitHub Pages hosts the WASM runtime and model. The worker is created
// from a same-origin Blob so browsers do not reject a cross-origin Worker.
const MODEL_DIR='https://ismayelgafgaz1370-hub.github.io/shayn/voice-assets/tts/kokoro-fa';
const WORKER_SOURCE_URL=MODEL_DIR+'/sherpa-onnx-tts.worker.js';
let worker=null;
let readyPromise=null;
let readyResolve=null;
let readyReject=null;
let lastError=null;
let workerReady=false;
let diagnosticStage='idle';
let diagnosticDetails={};
const READY_TIMEOUT_MS=0;
function diag(stage,details={}){
  diagnosticStage=stage; diagnosticDetails={...details};
  try{window.dispatchEvent(new CustomEvent('shayn:tts-diagnostic-stage',{detail:{stage,...details}}));}catch(_){}
}
function fault(stage,error,details={}){
  const message=String(error?.message||error||'unknown');
  const payload={
    stage,
    error:message,
    file:'js/shaynKokoroWebTTS.js',
    symbol:stage==='worker_fetch_start'||stage==='worker_fetch_failed'?'createWorker':'ensureWorker',
    ...details
  };
  lastError=message;
  diag(stage,payload);
  return new Error(message);
}
async function createWorker(){
  diag('worker_fetch_start',{url:WORKER_SOURCE_URL,file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  let response;
  try{
    response=await fetch(WORKER_SOURCE_URL,{cache:'no-store',mode:'cors',signal:controller.signal});
  }catch(error){
    const message=error?.name==='AbortError'?'kokoro_worker_fetch_timeout_15000ms':String(error?.message||error);
    throw fault('worker_fetch_failed',message,{url:WORKER_SOURCE_URL});
  }finally{if(timeout)clearTimeout(timeout);}
  if(!response.ok)throw fault('worker_fetch_failed','kokoro_worker_http_'+response.status,{url:WORKER_SOURCE_URL,httpStatus:response.status});
  let source;
  try{source=await response.text();}catch(error){throw fault('worker_source_read_failed',error,{url:WORKER_SOURCE_URL});}
  diag('worker_source_loaded',{bytes:source.length,file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  const base=MODEL_DIR.replace(/\\/g,'\\\\')+'/';
  const baseLiteral=JSON.stringify(base);
  try{
    source=source
      .replace(/onRuntimeInitialized: function \(\) \{/,
        'onRuntimeInitialized: async function () {')
      .replace(/importScripts\("sherpa-onnx-wasm-main-tts\.js"\)/g,
        'importScripts('+baseLiteral+'+"sherpa-onnx-wasm-main-tts.js")')
      .replace(/importScripts\("sherpa-onnx-tts\.js"\)/g,
        'importScripts('+baseLiteral+'+"sherpa-onnx-tts.js")')
      .replace(/return scriptDirectory \+ path;/,
        'return '+baseLiteral+'+path;');
  }catch(error){throw fault('worker_source_patch_failed',error,{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});}
  const blob=new Blob([source],{type:'application/javascript'});
  const url=URL.createObjectURL(blob);
  try{
    diag('worker_create_start',{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
    const w=new Worker(url);
    return w;
  }catch(error){
    throw fault('worker_create_failed',error,{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  }finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
function ensureWorker(){
  if(worker) return readyPromise;
  diag('worker_waiting_ready',{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
  readyPromise=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const timeout=READY_TIMEOUT_MS>0?setTimeout(()=>{
    if(workerReady)return;
    const e=fault('worker_timeout',`kokoro_tts_ready_timeout_${READY_TIMEOUT_MS}ms`,{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
    try{worker?.terminate();}catch(_){}
    worker=null;
    readyReject(e);
  },READY_TIMEOUT_MS):null;
  createWorker().then(w=>{
    worker=w;
    diag('worker_handlers_attached',{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
    const onMessage=(event)=>{
      const d=event.data||{};
      if(d.type==='sherpa-onnx-tts-progress') diag('worker_progress',{status:String(d.status||''),file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
      else if(d.type==='sherpa-onnx-tts-ready'){
        workerReady=true;
        diag('tts_ready',{numSpeakers:d.numSpeakers||1,lang:d.lang||'fa',file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
        if(timeout)clearTimeout(timeout);
        readyResolve({ok:true,numSpeakers:d.numSpeakers||1,lang:d.lang||'fa'});
      }else if(d.type==='error'){
        const e=fault('worker_reported_error',d.message||'kokoro_tts_error',{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker',workerEvent:d});
        if(timeout)clearTimeout(timeout);
        readyReject(e);
      }
    };
    const onError=(event)=>{
      const message=String(event?.message||'kokoro_worker_error');
      const e=fault('worker_runtime_error',message,{
        file:'js/shaynKokoroWebTTS.js',
        symbol:'ensureWorker',
        filename:event?.filename||'',
        lineno:event?.lineno||0,
        colno:event?.colno||0
      });
      if(timeout)clearTimeout(timeout);
      readyReject(e);
    };
    worker.addEventListener('message',onMessage);
    worker.addEventListener('error',onError);
  }).catch(error=>{
    if(timeout)clearTimeout(timeout);
    lastError=String(error?.message||error);
    diag('worker_creation_error',{error:lastError,file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
    readyReject(error);
  });
  return readyPromise;
}

export const shaynKokoroWebTTS={
  name:'Geode Ava-82M Persian int8',
  version:'2.0.4',
  async init(){return ensureWorker();},
  status(){return{
    name:this.name,
    version:this.version,
    ready:workerReady && !!worker && !lastError,
    diagnosticStage,
    diagnosticDetails,
    model:'Ava-82M Persian',
    precision:'int8',
    localOnly:true,
    sampleRate:24000,
    speakerId:0,
    error:lastError,
    codeLocation:{
      file:'js/shaynKokoroWebTTS.js',
      symbol:diagnosticStage==='worker_fetch_start'||diagnosticStage==='worker_fetch_failed'?'createWorker':'ensureWorker',
      stage:diagnosticStage
    }
  };},
  async process({text,options={}}={}){
    diag('synthesis_start',{textLength:String(text||'').trim().length,file:'js/shaynKokoroWebTTS.js',symbol:'process'});
    const value=String(text||'').trim();
    if(!value){diag('synthesis_failed',{error:'empty_text',file:'js/shaynKokoroWebTTS.js',symbol:'process'});return{ok:false,error:'empty_text'};}
    await ensureWorker();
    diag('synthesis_worker_ready',{file:'js/shaynKokoroWebTTS.js',symbol:'process'});
    const sid=0;
    const speed=Math.max(.5,Math.min(1.8,Number(options.rate||options.speed||.92)));
    return new Promise((resolve,reject)=>{
      const onMessage=(event)=>{
        const d=event.data||{};
        if(d.type==='sherpa-onnx-tts-result'){
          worker.removeEventListener('message',onMessage);
          const samples=Float32Array.from(d.samples||[]);
          if(!samples.length){
            const e=fault('generate_empty','kokoro_empty_audio',{file:'js/shaynKokoroWebTTS.js',symbol:'process'});
            reject(e); return;
          }
          diag('generate_success',{samples:samples.length,sampleRate:Number(d.sampleRate||24000),file:'js/shaynKokoroWebTTS.js',symbol:'process'});
          resolve({ok:true,samples,sampleRate:Number(d.sampleRate||24000),backend:'sherpa-onnx-kokoro-geode-fa-int8',model:'Ava-82M Persian int8',durationSec:samples.length/Number(d.sampleRate||24000)});
        }else if(d.type==='error'){
          worker.removeEventListener('message',onMessage);
          const e=fault('generate_failed',d.message||'kokoro_generation_failed',{file:'js/shaynKokoroWebTTS.js',symbol:'process',workerEvent:d});
          reject(e);
        }
      };
      worker.addEventListener('message',onMessage);
      try{worker.postMessage({type:'generate',text:value,sid,speed});diag('generate_sent',{speakerId:sid,speed,file:'js/shaynKokoroWebTTS.js',symbol:'process'});}
      catch(error){const e=fault('generate_post_failed',error,{file:'js/shaynKokoroWebTTS.js',symbol:'process'});worker.removeEventListener('message',onMessage);reject(e);}
    });
  },
  dispose(){
    try{worker?.terminate();}catch(_){}
    worker=null;readyPromise=null;lastError=null;workerReady=false;diagnosticStage='idle';diagnosticDetails={};
  }
};
if(typeof window!=='undefined')window.ShaynKokoroWebTTS=shaynKokoroWebTTS;
