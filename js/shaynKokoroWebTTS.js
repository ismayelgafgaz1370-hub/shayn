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
const READY_TIMEOUT_MS=180000;
function diag(stage,details={}){
  diagnosticStage=stage; diagnosticDetails={...details};
  try{window.dispatchEvent(new CustomEvent('shayn:tts-diagnostic-stage',{detail:{stage,...details}}));}catch(_){}
}

async function createWorker(){
  diag('worker_fetch_start',{url:WORKER_SOURCE_URL});
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  let response;
  try{
    response=await fetch(WORKER_SOURCE_URL,{cache:'no-store',mode:'cors',signal:controller.signal});
  }catch(error){
    const message=error?.name==='AbortError'?'kokoro_worker_fetch_timeout_15000ms':String(error?.message||error);
    diag('worker_fetch_failed',{error:message,url:WORKER_SOURCE_URL});
    throw new Error(message);
  }finally{clearTimeout(timeout);}
  if(!response.ok){diag('worker_fetch_failed',{httpStatus:response.status});throw new Error('kokoro_worker_http_'+response.status);}
  let source=await response.text();
  diag('worker_source_loaded',{bytes:source.length});
  const base=MODEL_DIR.replace(/\\/g,'\\\\')+'/';
  const baseLiteral=JSON.stringify(base);
  const voiceLiteral=JSON.stringify(MODEL_DIR+'/voices.bin');
  source=source
    .replace(/onRuntimeInitialized: function \(\) \{/,
      'onRuntimeInitialized: async function () {')
    .replace(/console\.log\("Initializing tts \.\.\.\."\);\s*try \{/,
      'console.log("Initializing tts ......");\n    try {\n      const vr=await fetch('+voiceLiteral+',{cache:"force-cache"});\n      if(!vr.ok) throw new Error("kokoro_voice_http_"+vr.status);\n      const vb=new Uint8Array(await vr.arrayBuffer());\n      if(!vb.length) throw new Error("kokoro_voice_empty");\n      if(!self.Module?.FS?.writeFile) throw new Error("kokoro_voice_fs_unavailable");\n      self.Module.FS.writeFile("/voices.bin",vb);')
    .replace(/importScripts\("sherpa-onnx-wasm-main-tts\.js"\)/g,
      'importScripts('+baseLiteral+'+"sherpa-onnx-wasm-main-tts.js")')
    .replace(/importScripts\("sherpa-onnx-tts\.js"\)/g,
      'importScripts('+baseLiteral+'+"sherpa-onnx-tts.js")')
    .replace(/return scriptDirectory \+ path;/,
      'return '+baseLiteral+'+path;');
  const blob=new Blob([source],{type:'application/javascript'});
  const url=URL.createObjectURL(blob);
  try{
    diag('worker_create_start');
    const w=new Worker(url);
    return w;
  }finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
function ensureWorker(){
  if(worker) return readyPromise;
  diag('worker_waiting_ready');
  readyPromise=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const timeout=setTimeout(()=>{
    if(workerReady)return;
    lastError='kokoro_tts_ready_timeout_180000ms';
    try{worker?.terminate();}catch(_){}
    worker=null;
    readyReject(new Error(lastError));
  },READY_TIMEOUT_MS);
  createWorker().then(w=>{
    worker=w;
    diag('worker_handlers_attached');
    const onMessage=(event)=>{
      const d=event.data||{};
      if(d.type==='sherpa-onnx-tts-progress') diag('worker_progress',{status:String(d.status||'')});
      else if(d.type==='sherpa-onnx-tts-ready'){
        workerReady=true; diag('tts_ready',{numSpeakers:d.numSpeakers||1,lang:d.lang||'fa'});
        clearTimeout(timeout);
        readyResolve({ok:true,numSpeakers:d.numSpeakers||1,lang:d.lang||'fa'});
      }else if(d.type==='error'){
        clearTimeout(timeout);
        lastError=String(d.message||'kokoro_tts_error'); diag('worker_reported_error',{error:lastError});
        readyReject(new Error(lastError));
      }
    };
    const onError=(event)=>{
      clearTimeout(timeout);
      lastError=String(event?.message||'kokoro_worker_error'); diag('worker_error',{error:lastError});
      readyReject(new Error(lastError));
    };
    worker.addEventListener('message',onMessage);
    worker.addEventListener('error',onError);
  }).catch(error=>{
    clearTimeout(timeout);
    lastError=String(error?.message||error); diag('worker_creation_error',{error:lastError});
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
    error:lastError
  };},
  async process({text,options={}}={}){
    diag('synthesis_start',{textLength:String(text||'').trim().length});
    const value=String(text||'').trim();
    if(!value){diag('synthesis_failed',{error:'empty_text'});return{ok:false,error:'empty_text'};}
    await ensureWorker();
    diag('synthesis_worker_ready');
    const sid=0;
    const speed=Math.max(.5,Math.min(1.8,Number(options.rate||options.speed||.92)));
    return new Promise((resolve,reject)=>{
      const onMessage=(event)=>{
        const d=event.data||{};
        if(d.type==='sherpa-onnx-tts-result'){
          worker.removeEventListener('message',onMessage);
          const samples=Float32Array.from(d.samples||[]);
          if(!samples.length){ diag('generate_empty',{error:'kokoro_empty_audio'});
            reject(new Error('kokoro_empty_audio'));
            return;
          }
          diag('generate_success',{samples:samples.length,sampleRate:Number(d.sampleRate||24000)});
          resolve({
            ok:true,
            samples,
            sampleRate:Number(d.sampleRate||24000),
            backend:'sherpa-onnx-kokoro-geode-fa-int8',
            model:'Ava-82M Persian int8',
            durationSec:samples.length/Number(d.sampleRate||24000)
          });
        }else if(d.type==='error'){
          worker.removeEventListener('message',onMessage);
          lastError=String(d.message||'kokoro_generation_failed'); diag('generate_failed',{error:lastError});
          reject(new Error(lastError));
        }
      };
      worker.addEventListener('message',onMessage);
      worker.postMessage({type:'generate',text:value,sid,speed}); diag('generate_sent',{speakerId:sid,speed});
    });
  },
  dispose(){
    try{worker?.terminate();}catch(_){}
    worker=null;readyPromise=null;lastError=null;workerReady=false;
  }
};
if(typeof window!=='undefined') window.ShaynKokoroWebTTS=shaynKokoroWebTTS;