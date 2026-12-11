// Real Persian Kokoro/Ava-82M TTS adapter for Shayn Core 1.
// GitHub Pages hosts the WASM runtime and model. The worker is created
// from a same-origin Blob so browsers do not reject a cross-origin Worker.
const MODEL_DIR="https://huggingface.co/shaynnnnnn1234/shayneeeee/resolve/main/";
const WORKER_SOURCE_URL='embedded-sherpa-onnx-kokoro-fa-worker';
let worker=null;
let readyPromise=null;
let readyResolve=null;
let readyReject=null;
let lastError=null;
let workerReady=false;
let diagnosticStage='idle';
let diagnosticDetails={};
const READY_TIMEOUT_MS=120000;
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
  diag('worker_source_loaded',{source:'embedded',runtime:"https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/resolve/main/wasm-kokoro/",model:"https://huggingface.co/shaynnnnnn1234/shayneeeee/resolve/main/",file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  const source="\nself.onerror=function(message,source,lineno,colno,error){self.postMessage({type:"error",message:"Worker error: "+String(message||error||"unknown")+" @ "+String(source||"")+" :"+String(lineno||0)+":"+String(colno||0)});};\nlet tts=null;\nconst RUNTIME_DIR=\"https://huggingface.co/datasets/jiangzhuo9357/sherpa-onnx-tts-models/resolve/main/wasm-kokoro/\";\nconst MODEL_DIR=\"https://huggingface.co/shaynnnnnn1234/shayneeeee/resolve/main/\";\nconst MODEL_FILES=[\n  [\"model.int8.onnx\",MODEL_DIR+\"model.int8.onnx\"],\n  [\"voices.bin\",MODEL_DIR+\"voices.bin\"],\n  [\"tokens.txt\",MODEL_DIR+\"tokens.txt\"],\n  [\"lexicon.txt\",MODEL_DIR+\"lexicon.txt\"]\n];\nself.Module={\n  locateFile:function(path,scriptDirectory=\"\"){return RUNTIME_DIR+path;},\n  setStatus:function(status){self.postMessage({type:\"sherpa-onnx-tts-progress\",status:String(status||\"\")});},\n  onRuntimeInitialized:async function(){\n    try{\n      self.postMessage({type:\"sherpa-onnx-tts-progress\",status:\"runtime_ready\"});\n      for(const [name,url] of MODEL_FILES){\n        const res=await fetch(url,{cache:\"force-cache\",mode:\"cors\"});\n        if(!res.ok) throw new Error(\"asset_http_\"+res.status+\"_\"+name);\n        const bytes=new Uint8Array(await res.arrayBuffer());\n        if(!bytes.length) throw new Error(\"asset_empty_\"+name);\n        if(self.Module.FS_analyzePath && self.Module.FS_analyzePath(\"/\"+name).exists){\n          try{self.Module.FS_unlink(\"/\"+name);}catch(_){}\n        }\n        if(self.Module.FS?.writeFile){self.Module.FS.writeFile(\"/\"+name,bytes);}else if(self.Module.FS_createDataFile){self.Module.FS_createDataFile(\"/\",name,bytes,true,true,true);}else{throw new Error(\"emscripten_fs_unavailable\");}\n        self.postMessage({type:\"sherpa-onnx-tts-progress\",status:\"asset_ready:\"+name+\":\"+bytes.byteLength});\n      }\n      const cfg={\n        offlineTtsModelConfig:{\n          offlineTtsKokoroModelConfig:{\n            model:\"./model.int8.onnx\",\n            voices:\"./voices.bin\",\n            tokens:\"./tokens.txt\",\n            dataDir:\"\",\n            lengthScale:1.0,\n            lexicon:\"./lexicon.txt\",\n            lang:\"fa\"\n          },\n          numThreads:1,\n          debug:1,\n          provider:\"cpu\"\n        },\n        ruleFsts:\"\",\n        ruleFars:\"\",\n        maxNumSentences:1\n      };\n      tts=createOfflineTts(self.Module,cfg);\n      self.postMessage({\n        type:\"sherpa-onnx-tts-ready\",\n        modelType:8,\n        usePhonemize:false,\n        numSpeakers:tts.numSpeakers,\n        lang:\"fa\"\n      });\n    }catch(e){\n      self.postMessage({type:\"error\",message:\"TTS Initialization failed: \"+(e?.message||String(e))});\n    }\n  }\n};\nimportScripts(RUNTIME_DIR+\"sherpa-onnx-wasm-main-tts.js\");\nimportScripts(RUNTIME_DIR+\"sherpa-onnx-tts.js\");\nfunction getErrorMessage(err){\n  if(err instanceof Error){return err.stack?err.message+\"\\n\"+err.stack:err.message;}\n  return String(err);\n}\nself.onmessage=async(e)=>{\n  const d=e.data||{};\n  if(d.type===\"generate\"){\n    if(!tts)return;\n    try{\n      const audio=tts.generate({text:String(d.text||\"\"),sid:Number.isFinite(d.sid)?d.sid:0,speed:Number.isFinite(d.speed)?d.speed:1});\n      const samples=audio.samples;\n      self.postMessage({type:\"sherpa-onnx-tts-result\",samples,sampleRate:audio.sampleRate||tts.sampleRate},[samples.buffer]);\n    }catch(err){\n      self.postMessage({type:\"error\",message:\"Generation failed: \"+getErrorMessage(err)});\n    }\n  }\n};\n";
  diag('runtime_script_fetch_start',{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  const runtimeUrls=[
    RUNTIME_DIR+'sherpa-onnx-wasm-main-tts.js',
    RUNTIME_DIR+'sherpa-onnx-tts.js'
  ];
  const runtimeResponses=await Promise.all(runtimeUrls.map(async(url)=>{
    const res=await fetch(url,{cache:'force-cache',mode:'cors'});
    if(!res.ok) throw new Error('runtime_http_'+res.status+'_'+url.split('/').pop());
    const code=await res.text();
    if(!code.trim()) throw new Error('runtime_empty_'+url.split('/').pop());
    return code;
  }));
  diag('runtime_script_fetch_ready',{files:['sherpa-onnx-wasm-main-tts.js','sherpa-onnx-tts.js'],bytes:runtimeResponses.map(x=>x.length),file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  const embeddedSource=source.replace(/importScripts\(RUNTIME_DIR\+"sherpa-onnx-wasm-main-tts\.js"\);\nimportScripts\(RUNTIME_DIR\+"sherpa-onnx-tts\.js"\);/,'');
  const blob=new Blob([embeddedSource,'\n',runtimeResponses[0],'\n',runtimeResponses[1]],{type:'application/javascript'});
  const url=URL.createObjectURL(blob);
  try{
    diag('worker_create_start',{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
    return new Worker(url);
  }catch(error){
    throw fault('worker_create_failed',error,{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker'});
  }finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
async function ensureWorker(){
  if(worker && readyPromise) return readyPromise;
  diag('worker_waiting_ready',{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
  readyPromise=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  try{
    const w=await createWorker();
    worker=w;
  }catch(error){
    const e=fault('worker_creation_error',error,{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
    readyReject(e);
    return readyPromise;
  }
  const timeout=READY_TIMEOUT_MS>0?setTimeout(()=>{
    if(workerReady)return;
    const e=fault('worker_timeout',`kokoro_tts_ready_timeout_${READY_TIMEOUT_MS}ms`,{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
    try{worker?.terminate();}catch(_){}
    worker=null;
    readyReject(e);
  },READY_TIMEOUT_MS):null;
  diag('worker_handlers_attached',{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
  const timeout=READY_TIMEOUT_MS>0?setTimeout(()=>{
    if(workerReady)return;
    const e=fault('worker_timeout',`kokoro_tts_ready_timeout_${READY_TIMEOUT_MS}ms`,{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
    try{worker?.terminate();}catch(_){}
    worker=null;
    readyReject(e);
  },READY_TIMEOUT_MS):null;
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
    const e=fault('worker_runtime_error',message,{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker',filename:event?.filename||'',lineno:event?.lineno||0,colno:event?.colno||0});
    if(timeout)clearTimeout(timeout);
    readyReject(e);
  };
  worker.addEventListener('message',onMessage);
  worker.addEventListener('error',onError);

  return readyPromise;
}

export const shaynKokoroWebTTS={
  name:'Geode Ava-82M Persian int8',
  version:'1.13.9-wasm-kokoro-fa-2254',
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
