// Shayn Local Voice Runtime — strict local-only architecture.
// STT: Whisper/Parakeet through sherpa-onnx. TTS: Kokoro through sherpa-onnx.
// No network, browser speech engine, API key, or cloud fallback.
const VERSION='1.0.0';
const BACKENDS=Object.freeze({stt:['sherpa-onnx/whisper','sherpa-onnx/parakeet'],tts:['sherpa-onnx/kokoro']});
let stt=null,tts=null;
const usable=x=>!!x&&typeof x.process==='function';
const meta=x=>x?{name:x.name||'local-model',version:x.version||'unknown',ready:usable(x)}:null;
export const shaynLocalVoiceRuntime={
 version:VERSION,
 architecture:{runtime:'sherpa-onnx',stt:['Whisper','Parakeet'],tts:['Kokoro'],vad:'Silero VAD (adapter slot)',enhancement:'DeepFilterNet/GTCRN (adapter slot)',execution:'local-only'},
 status(){return{version:VERSION,localOnly:true,networkAllowed:false,stt:meta(stt),tts:meta(tts),supportedBackends:BACKENDS,ready:usable(stt)&&usable(tts)};},
 registerSTT(model){if(!usable(model))return{ok:false,error:'invalid_stt_backend'};stt=model;return{ok:true,backend:meta(model)};},
 registerTTS(model){if(!usable(model))return{ok:false,error:'invalid_tts_backend'};tts=model;return{ok:true,backend:meta(model)};},
 removeSTT(){stt=null;return true;},removeTTS(){tts=null;return true;},
 getSTT(){return stt;},getTTS(){return tts;},
 async transcribe(audio,options={}){if(!usable(stt))return{ok:false,error:'local_stt_not_installed'};return stt.process({audio,options});},
 async synthesize(text,options={}){if(!usable(tts))return{ok:false,error:'local_tts_not_installed'};return tts.process({text:String(text||''),options});}
};
if(typeof window!=='undefined')window.ShaynLocalVoiceRuntime=shaynLocalVoiceRuntime;
