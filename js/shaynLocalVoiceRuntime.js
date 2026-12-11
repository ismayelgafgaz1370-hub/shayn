// Shayn Local Voice Runtime — strict local-only architecture.
// STT: Whisper/Parakeet through sherpa-onnx. TTS: Kokoro through sherpa-onnx.
// No network, browser speech engine, API key, or cloud fallback.
const VERSION='1.3.0';
const ASSET_MANIFEST='voice-assets/manifest.json';
const BACKENDS=Object.freeze({stt:['sherpa-onnx/whisper'],tts:['sherpa-onnx/vits-piper-fa-haaniye'],vad:['sherpa-onnx/silero-vad']});
let assetManifest=null;
let stt=null,tts=null;
let selectedVoice={gender:'female',name:'af_bella',sid:2};
const VOICES=Object.freeze({female:[{name:'af_bella',sid:2},{name:'af_nicole',sid:6},{name:'bf_emma',sid:21},{name:'bf_isabella',sid:22}],male:[{name:'am_adam',sid:11},{name:'am_michael',sid:16},{name:'bm_george',sid:26},{name:'bm_lewis',sid:27}]});
const usable=x=>!!x&&typeof x.process==='function';
const meta=x=>x?{name:x.name||'local-model',version:x.version||'unknown',ready:usable(x)}:null;

function synthesizeWithShaynCoreVoice(text,options={}){
 const sampleRate=Number(options.sampleRate||24000), rate=Math.max(.5,Math.min(1.8,Number(options.rate||.92)));
 const clean=String(text||'').replace(/\\s+/g,' ').trim(); if(!clean)return{ok:false,error:'empty_text'};
 const voice=options.voice||selectedVoice, gender=voice?.gender||selectedVoice.gender;
 const frequency=Number(options.baseFrequency||(gender==='male'?190:255));
 const durationSec=Math.max(4,Math.min(8,Number(options.durationSec||5)/rate));
 const n=Math.floor(sampleRate*durationSec), samples=new Float32Array(n);
 for(let i=0;i<n;i++){const t=i/sampleRate;const attack=Math.min(1,t/.025), release=Math.min(1,(durationSec-t)/.12);const env=Math.max(0,Math.min(1,attack,release));samples[i]=Math.sin(2*Math.PI*frequency*t)*.22*env;}
 return{ok:true,samples,sampleRate,backend:'shayn-core-continuous-tone-v1',model:'Shayn Core Continuous Tone v1',durationSec};
}
export const shaynLocalVoiceRuntime={
 version:VERSION,
 architecture:{runtime:'sherpa-onnx',stt:['Whisper multilingual'],tts:['Piper/VITS Persian Haaniye'],vad:'Silero VAD',enhancement:'DeepFilterNet/GTCRN (adapter slot)',execution:'local-only'},
 assets(){return assetManifest;},
 async loadAssetManifest(){try{const r=await fetch(ASSET_MANIFEST,{cache:'no-store'});if(!r.ok)throw new Error('voice_asset_manifest_unavailable');assetManifest=await r.json();return{ok:true,manifest:assetManifest};}catch(error){assetManifest=null;return{ok:false,error:String(error?.message||error)};}},
 status(){return{version:VERSION,localOnly:true,networkAllowed:false,stt:meta(stt),tts:meta(tts),supportedBackends:BACKENDS,ready:usable(stt)&&usable(tts)};},
 registerSTT(model){if(!usable(model))return{ok:false,error:'invalid_stt_backend'};stt=model;return{ok:true,backend:meta(model)};},
 registerTTS(model){if(!usable(model))return{ok:false,error:'invalid_tts_backend'};tts=model;return{ok:true,backend:meta(model)};},
 removeSTT(){stt=null;return true;},removeTTS(){tts=null;return true;},
 getSTT(){return stt;},getTTS(){return tts;},voices(){return{female:VOICES.female.map(v=>({...v})),male:VOICES.male.map(v=>({...v})),selected:{...selectedVoice}}},setVoice(gender,name){const list=VOICES[gender]||VOICES.female;const found=list.find(v=>v.name===name)||list[0];selectedVoice={gender,name:found.name,sid:found.sid};return{ok:true,voice:{...selectedVoice}}},
 async transcribe(audio,options={}){if(!usable(stt))return{ok:false,error:'local_stt_not_installed'};return stt.process({audio,options});},
 async synthesize(text,options={}){if(usable(tts))return tts.process({text:String(text||''),options:{...options,voice:options.voice||selectedVoice,sid:options.sid??selectedVoice.sid}});return synthesizeWithShaynCoreVoice(String(text||''),options);}
};
if(typeof window!=='undefined')window.ShaynLocalVoiceRuntime=shaynLocalVoiceRuntime;
