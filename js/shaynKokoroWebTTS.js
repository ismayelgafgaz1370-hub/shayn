// Real Persian Kokoro/Ava-82M TTS adapter for Shayn Core 1.
// The GitHub Pages build packages the sherpa-onnx WASM runtime and the
// Geode Persian model locally. After the first page load, inference is local.
const MODEL_DIR='https://ismayelgafgaz1370-hub.github.io/shayn-image-lab/voice-assets/tts/kokoro-fa';
let worker=null;
let readyPromise=null;
let readyResolve=null;
let readyReject=null;
let lastError=null;

function ensureWorker(){
  if(worker) return readyPromise;
  readyPromise=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  try{
    worker=new Worker(new URL(MODEL_DIR+'/sherpa-onnx-tts.worker.js',import.meta.url));
    worker.onmessage=(event)=>{
      const d=event.data||{};
      if(d.type==='sherpa-onnx-tts-ready'){
        readyResolve({ok:true,numSpeakers:d.numSpeakers||1,lang:d.lang||'fa'});
      }else if(d.type==='error'){
        lastError=String(d.message||'kokoro_tts_error');
        readyReject(new Error(lastError));
      }
    };
    worker.onerror=(event)=>{
      lastError=String(event?.message||'kokoro_worker_error');
      readyReject(new Error(lastError));
    };
  }catch(error){
    lastError=String(error?.message||error);
    readyReject(error);
  }
  return readyPromise;
}

export const shaynKokoroWebTTS={
  name:'Geode Ava-82M Persian int8',
  version:'2.0.4',
  async init(){return ensureWorker();},
  status(){return{
    name:this.name,
    version:this.version,
    ready:!!worker && !lastError,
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
    worker=null;readyPromise=null;lastError=null;
  }
};
