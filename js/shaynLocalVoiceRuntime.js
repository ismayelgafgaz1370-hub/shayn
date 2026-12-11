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
 const chars=Array.from(clean); const samples=[]; const base=Number(options.baseFrequency||170); const voice=options.voice||selectedVoice;
 const gender=voice?.gender||selectedVoice.gender; const f0=gender==='male'?base:base*1.35;
 const isPause=ch=>/[\\s،؛,:.!؟?]/.test(ch), isVowel=ch=>/[اَُِآاوُیيئه]/u.test(ch);
 const charFreq=ch=>f0+((ch.codePointAt(0)||0)%19)*9+(isVowel(ch)?70:0);
 const pushTone=(freq,dur,amp)=>{const n=Math.max(1,Math.floor(sampleRate*dur/rate));for(let i=0;i<n;i++){const t=i/sampleRate,env=Math.min(1,i/Math.max(1,n*.07))*Math.min(1,(n-i)/Math.max(1,n*.14));const vibr=.018*Math.sin(2*Math.PI*5*t);const s=Math.sin(2*Math.PI*freq*(1+vibr)*t)*.62+Math.sin(2*Math.PI*(freq*2.01)*t)*.23+Math.sin(2*Math.PI*(freq*.5)*t)*.15;samples.push(s*amp*env);}};
 const pushChime=(freq)=>{pushTone(freq,.065,.16);pushTone(freq*1.5,.045,.11);};
 for(const ch of chars){if(isPause(ch)){const n=Math.floor(sampleRate*(ch===' '?0.045:0.095)/rate);for(let i=0;i<n;i++)samples.push(0);continue;}const f=charFreq(ch);pushChime(f);pushTone(f*(isVowel(ch)?1.08:.94),isVowel(ch)?.085:.055,isVowel(ch)?.20:.13);}
 return{ok:true,samples:Float32Array.from(samples),sampleRate,backend:'shayn-core-native-synth-v2',model:'Shayn Core Native Voice Synth v2',durationSec:samples.length/sampleRate};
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
 getSTT(){return stt;},getTTS(){return tts;},
 async transcribe(audio,options={}){if(!usable(stt))return{ok:false,error:'local_stt_not_installed'};return stt.process({audio,options});},
 async synthesize(text,options={}){if(usable(tts))return tts.process({text:String(text||''),options:{...options,voice:options.voice||selectedVoice,sid:options.sid??selectedVoice.sid}});return synthesizeWithShaynCoreVoice(String(text||''),options);}
};
if(typeof window!=='undefined')window.ShaynLocalVoiceRuntime=shaynLocalVoiceRuntime;
