// Real Persian Kokoro/Ava-82M TTS adapter for Shayn Core 1.
const MODEL_DIR="https://huggingface.co/shaynnnnnn1234/shayneeeee/resolve/main/", RUNTIME_DIR="https://cdn.jsdelivr.net/gh/willwade/js-tts-wrapper-assets@main/sherpaonnx/tts/vocoder-models/";
let worker=null,readyPromise=null,readyResolve=null,readyReject=null,lastError=null,workerReady=false,diagnosticStage='idle',diagnosticDetails={};
const READY_TIMEOUT_MS=180000;
function diag(stage,details={}){diagnosticStage=stage;diagnosticDetails={...details};try{window.dispatchEvent(new CustomEvent('shayn:tts-diagnostic-stage',{detail:{stage,...details}}));}catch(_){}}
function fault(stage,error,details={}){const message=String(error?.message||error||'unknown');lastError=message;diag(stage,{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker',error:message,...details});return new Error(message);}
async function fetchRuntimeText(runtimeUrl){
  const startedAt=Date.now();
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),30000);
  try{
    const response=await fetch(runtimeUrl,{cache:'no-store',mode:'cors',signal:controller.signal});
    const contentType=response.headers.get('content-type')||'';
    const contentLength=response.headers.get('content-length')||'';
    diag('network_runtime_response',{url:runtimeUrl,status:response.status,statusText:response.statusText||'',contentType,contentLength,elapsedMs:Date.now()-startedAt});
    if(!response.ok) throw fault('runtime_fetch_failed','runtime_http_'+response.status,{url:runtimeUrl,status:response.status,statusText:response.statusText||'',contentType,contentLength,elapsedMs:Date.now()-startedAt});
    const code=await Promise.race([response.text(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('runtime_body_timeout_30000ms')),30000))]);
    if(!String(code).trim()) throw fault('runtime_empty','runtime_empty',{url:runtimeUrl,elapsedMs:Date.now()-startedAt,contentType,contentLength});
    return {code:String(code),elapsedMs:Date.now()-startedAt,status:response.status,contentType,contentLength};
  }catch(error){
    const reason=error?.name==='AbortError'?'timeout_30000ms':String(error?.message||error||'unknown');
    const stage=reason==='runtime_body_timeout_30000ms'?'runtime_body_timeout':'runtime_fetch_error';
    throw fault(stage,reason,{url:runtimeUrl,errorName:error?.name||'',elapsedMs:Date.now()-startedAt,networkCause:stage==='runtime_body_timeout'?'response_body_stalled':'fetch_failed'});
  }finally{clearTimeout(timer);}
}
async function createWorker(){
const runtimeUrls=[RUNTIME_DIR+"sherpa-onnx-wasm-main-tts.js",RUNTIME_DIR+"sherpa-onnx-tts.js"];
const runtimeBlobs=[];
for(const runtimeUrl of runtimeUrls){
  diag('runtime_fetch_start',{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker',url:runtimeUrl});
  const result=await fetchRuntimeText(runtimeUrl);
  runtimeBlobs.push(URL.createObjectURL(new Blob([result.code],{type:'application/javascript'})));
  diag('runtime_fetched',{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker',url:runtimeUrl,bytes:result.code.length,status:result.status,contentType:result.contentType||'',contentLength:result.contentLength||'',elapsedMs:result.elapsedMs});
}
const source=`
self.onerror=function(message,source,lineno,colno,error){self.postMessage({type:"error",message:"Worker error: "+String(message||error||"unknown")+" @ "+String(source||"")+" :"+String(lineno||0)+":"+String(colno||0)});};
let tts=null;
const RUNTIME_DIR="https://cdn.jsdelivr.net/gh/willwade/js-tts-wrapper-assets@main/sherpaonnx/tts/vocoder-models/",MODEL_DIR="https://huggingface.co/shaynnnnnn1234/shayneeeee/resolve/main/";
const MODEL_FILES=[["model.int8.onnx",MODEL_DIR+"model.int8.onnx?download=true"],["voices.bin",MODEL_DIR+"voices.bin?download=true"],["tokens.txt",MODEL_DIR+"tokens.txt?download=true"],["lexicon.txt",MODEL_DIR+"lexicon.txt?download=true"]];
var Module=self.Module={locateFile:function(path){return RUNTIME_DIR+path;},setStatus:function(status){self.postMessage({type:"sherpa-onnx-tts-progress",status:String(status||"")});},monitorRunDependencies:function(left){self.postMessage({type:"sherpa-onnx-tts-progress",status:"dependencies:"+String(left)});},onRuntimeInitialized:async function(){
try{
self.postMessage({type:"sherpa-onnx-tts-progress",status:"runtime_ready"});
for(const pair of MODEL_FILES){const name=pair[0],url=pair[1];const started=Date.now();self.postMessage({type:"sherpa-onnx-tts-progress",status:"asset_fetch:"+name});const res=await fetch(url,{cache:"no-store",mode:"cors"});const contentType=res.headers.get("content-type")||"";const contentLength=res.headers.get("content-length")||"";self.postMessage({type:"sherpa-onnx-tts-progress",status:"asset_http:"+name+":"+res.status+":"+contentType+":"+contentLength+":"+String(Date.now()-started)+"ms"});if(!res.ok)throw new Error("asset_http_"+res.status+"_"+name);const bytes=new Uint8Array(await res.arrayBuffer());if(!bytes.length)throw new Error("asset_empty_"+name);if(Module.FS_analyzePath&&Module.FS_analyzePath("/"+name).exists){try{Module.FS_unlink("/"+name);}catch(_){}}if(Module.FS?.writeFile)Module.FS.writeFile("/"+name,bytes);else if(Module.FS_createDataFile)Module.FS_createDataFile("/",name,bytes,true,true,true);else throw new Error("emscripten_fs_unavailable");self.postMessage({type:"sherpa-onnx-tts-progress",status:"asset_ready:"+name+":"+bytes.byteLength});}
const cfg={offlineTtsModelConfig:{offlineTtsKokoroModelConfig:{model:"./model.int8.onnx",voices:"./voices.bin",tokens:"./tokens.txt",dataDir:"",lengthScale:1.0,lexicon:"./lexicon.txt",lang:"fa"},numThreads:1,debug:1,provider:"cpu"},ruleFsts:"",ruleFars:"",maxNumSentences:1};
self.postMessage({type:"sherpa-onnx-tts-progress",status:"creating_tts"});tts=createOfflineTts(Module,cfg);self.postMessage({type:"sherpa-onnx-tts-ready",modelType:8,usePhonemize:false,numSpeakers:tts.numSpeakers,lang:"fa"});
}catch(e){self.postMessage({type:"error",message:"TTS Initialization failed: "+(e?.message||String(e))});}}};
self.postMessage({type:"sherpa-onnx-tts-progress",status:"worker_boot"});
importScripts("RUNTIME_BLOB_0");
self.postMessage({type:"sherpa-onnx-tts-progress",status:"wasm_glue_loaded"});
importScripts("RUNTIME_BLOB_1");
self.postMessage({type:"sherpa-onnx-tts-progress",status:"tts_api_loaded"});
self.onmessage=function(e){const d=e.data||{};if(d.type==="generate"){if(!tts){self.postMessage({type:"error",message:"tts_not_ready"});return;}try{const audio=tts.generate({text:String(d.text||""),sid:Number.isFinite(d.sid)?d.sid:0,speed:Number.isFinite(d.speed)?d.speed:1});const samples=audio.samples;self.postMessage({type:"sherpa-onnx-tts-result",samples,sampleRate:audio.sampleRate||tts.sampleRate},[samples.buffer]);}catch(err){self.postMessage({type:"error",message:"Generation failed: "+String(err?.message||err)});}}};
`;
diag('worker_create_start',{file:'js/shaynKokoroWebTTS.js',symbol:'createWorker',runtime:RUNTIME_DIR});
const sourceWithRuntime=source.replaceAll('RUNTIME_BLOB_0',runtimeBlobs[0]).replaceAll('RUNTIME_BLOB_1',runtimeBlobs[1]);const blob=new Blob([sourceWithRuntime],{type:'application/javascript'});const url=URL.createObjectURL(blob);try{return new Worker(url);}catch(error){throw fault('worker_create_failed',error,{symbol:'createWorker'});}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
async function ensureWorker(){
if(worker&&readyPromise)return readyPromise;
diag('worker_waiting_ready',{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});
readyPromise=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
try{worker=await createWorker();}catch(error){const e=fault('worker_creation_error',error);readyReject(e);return readyPromise;}
const timeout=setTimeout(()=>{if(workerReady)return;const e=fault('worker_timeout',`kokoro_tts_ready_timeout_${READY_TIMEOUT_MS}ms`);try{worker?.terminate();}catch(_){}worker=null;readyReject(e);},READY_TIMEOUT_MS);
worker.addEventListener('message',event=>{const d=event.data||{};if(d.type==='sherpa-onnx-tts-progress')diag('worker_progress',{status:String(d.status||''),file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});else if(d.type==='sherpa-onnx-tts-ready'){workerReady=true;clearTimeout(timeout);diag('tts_ready',{numSpeakers:d.numSpeakers||1,lang:d.lang||'fa',file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker'});readyResolve({ok:true,numSpeakers:d.numSpeakers||1,lang:d.lang||'fa'});}else if(d.type==='error'){clearTimeout(timeout);readyReject(fault('worker_reported_error',d.message||'kokoro_tts_error',{workerEvent:d}));}});
worker.addEventListener('error',event=>{clearTimeout(timeout);readyReject(fault('worker_runtime_error',event?.message||'kokoro_worker_error',{filename:event?.filename||'',lineno:event?.lineno||0,colno:event?.colno||0}));});
return readyPromise;
}
export const shaynKokoroWebTTS={name:'Geode Ava-82M Persian int8',version:'1.13.26-wasm-kokoro-fa-236',async init(){return ensureWorker();},status(){return{name:this.name,version:this.version,ready:workerReady&&!!worker&&!lastError,diagnosticStage,diagnosticDetails,model:'Ava-82M Persian',precision:'int8',localOnly:true,sampleRate:24000,speakerId:0,error:lastError,codeLocation:{file:'js/shaynKokoroWebTTS.js',symbol:'ensureWorker',stage:diagnosticStage}};},async process({text,options={}}={}){const value=String(text||'').trim();if(!value)return{ok:false,error:'empty_text'};await ensureWorker();const speed=Math.max(.5,Math.min(1.8,Number(options.rate||options.speed||.92)));return new Promise((resolve,reject)=>{const onMessage=event=>{const d=event.data||{};if(d.type==='sherpa-onnx-tts-result'){worker.removeEventListener('message',onMessage);const samples=Float32Array.from(d.samples||[]);if(!samples.length){reject(fault('generate_empty','kokoro_empty_audio'));return;}resolve({ok:true,samples,sampleRate:Number(d.sampleRate||24000),backend:'sherpa-onnx-kokoro-geode-fa-int8',model:'Ava-82M Persian int8',durationSec:samples.length/Number(d.sampleRate||24000)});}else if(d.type==='error'){worker.removeEventListener('message',onMessage);reject(fault('generate_failed',d.message||'kokoro_generation_failed',{workerEvent:d}));}};worker.addEventListener('message',onMessage);try{worker.postMessage({type:'generate',text:value,sid:0,speed});diag('generate_sent',{speakerId:0,speed,file:'js/shaynKokoroWebTTS.js',symbol:'process'});}catch(error){worker.removeEventListener('message',onMessage);reject(fault('generate_post_failed',error));}});},dispose(){try{worker?.terminate();}catch(_){}worker=null;readyPromise=null;lastError=null;workerReady=false;diagnosticStage='idle';diagnosticDetails={};}};
if(typeof window!=='undefined')window.ShaynKokoroWebTTS=shaynKokoroWebTTS;