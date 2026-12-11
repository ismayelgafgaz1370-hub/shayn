// Real Persian Kokoro/Ava-82M TTS adapter for Shayn Core 1.
// GitHub Pages hosts the WASM runtime and model. The worker is created
// from a same-origin Blob so browsers do not reject a cross-origin Worker.
const MODEL_DIR='https://ismayelgafgaz1370-hub.github.io/shayn-image-lab/tts/kokoro-fa';
const WORKER_SOURCE_URL=MODEL_DIR+'/sherpa-onnx-tts.worker.js';
let worker=null;
let readyPromise=null;
let readyResolve=null;
let readyReject=null;
let lastError=null;
let workerReady=false;
const READY_TIMEOUT_MS=180000;

async function createWorker(){
  const voiceResponse=await fetch(MODEL_DIR+'/voices.bin',{cache:'force-cache'});
  if(!voiceResponse.ok) throw new Error('kokoro_voice_http_'+voiceResponse.status);
  const voiceBuffer=await voiceResponse.arrayBuffer();
  if(!voiceBuffer.byteLength) throw new Error('kokoro_voice_empty');
  const response=await fetch(WORKER_SOURCE_URL,{cache:'no-store'});
  if(!response.ok) throw new Error('kokoro_worker_http_'+response.status);
  let source=await response.text();
  const base=MODEL_DIR.replace(/\\/g,'\\\\')+'/';
  source=source
    .replace('let tts = null;',
      'let tts = null;\\nlet shaynVoiceBytes = null;\\nself.addEventListener("message", function(event) {\\n  const d = event.data || {};\\n  if (d.type === "shayn-load-voice") shaynVoiceBytes = new Uint8Array(d.bytes || []);\\n});')
    .replace(/onRuntimeInitialized: function \(\) \{/,'onRuntimeInitialized: async function () {')
    .replace(/console\.log\("Initializing tts \.\.\.\."\);\s*try \{/,
      'console.log("Initializing tts ......");\\n    try {\\n      if (!shaynVoiceBytes || !shaynVoiceBytes.length) throw new Error("kokoro_voice_not_loaded");\\n      if (!self.Module?.FS?.writeFile) throw new Error("kokoro_voice_fs_unavailable");\\n      self.Module.FS.writeFile("/voices.bin", shaynVoiceBytes);')
    .replace(/importScripts\("sherpa-onnx-wasm-main-tts\.js"\)/g,'importScripts("'+base+'sherpa-onnx-wasm-main-tts.js")')
    .replace(/importScripts\("sherpa-onnx-tts\.js"\)/g,'importScripts("'+base+'sherpa-onnx-tts.js")')
    .replace(/return scriptDirectory \+ path;/,'return "'+base+'"+path;');
  const blob=new Blob([source],{type:'application/javascript'});
  const url=URL.createObjectURL(blob);
  try{
    const w=new Worker(url);
    w.postMessage({type:'shayn-load-voice',bytes:voiceBuffer},[voiceBuffer]);
    return w;
  }finally{
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
}
function ensureWorker(){
  if(worker) return readyPromise;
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
    worker.onmessage=(event)=>{
      const d=event.data||{};
      if(d.type==='sherpa-onnx-tts-ready'){
        workerReady=true;
        clearTimeout(timeout);
        readyResolve({ok:true,numSpeakers:d.numSpeakers||1,lang:d.lang||'fa'});
      }else if(d.type==='error'){
        clearTimeout(timeout);
        lastError=String(d.message||'kokoro_tts_error');
        readyReject(new Error(lastError));
      }
    };
    worker.onerror=(event)=>{
      clearTimeout(timeout);
      lastError=String(event?.message||'kokoro_worker_error');
      readyReject(new Error(lastError));
    };
  }).catch(error=>{
    clearTimeout(timeout);
    lastError=String(error?.message||error);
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
    model:'Ava-82M Persian',
    precision:'int8',
    localOnly:true,
    sampleRate:24000,
    speakerId:0,
    error:lastError
  };},
  async process({text,options={}}={}){
    const value=String(text||'').trim();
    if(!value)return{ok:false,error:'empty_text'};
    await ensureWorker();
    const sid=0;
    const speed=Math.max(.5,Math.min(1.8,Number(options.rate||options.speed||.92)));
    return new Promise((resolve,reject)=>{
      const onMessage=(event)=>{
        const d=event.data||{};
        if(d.type==='sherpa-onnx-tts-result'){
          worker.removeEventListener('message',onMessage);
          const samples=Float32Array.from(d.samples||[]);
          if(!samples.length){
            reject(new Error('kokoro_empty_audio'));
            return;
          }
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
          lastError=String(d.message||'kokoro_generation_failed');
          reject(new Error(lastError));
        }
      };
      worker.addEventListener('message',onMessage);
      worker.postMessage({type:'generate',text:value,sid,speed});
    });
  },
  dispose(){
    try{worker?.terminate();}catch(_){}
    worker=null;readyPromise=null;lastError=null;workerReady=false;
  }
};