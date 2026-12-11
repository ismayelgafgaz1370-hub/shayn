// Shayn Voice Engine Core — strict local-only voice.
// No SpeechRecognition, SpeechSynthesis, Google TTS, LiveKit, cloud API, or external fallback.
import { shaynLocalVoiceRuntime } from './shaynLocalVoiceRuntime.js?v=1.4.1';
let shaynKokoroWebTTS=null;
let kokoroLoadPromise=null;
async function loadKokoro(){
 if(shaynKokoroWebTTS)return shaynKokoroWebTTS;
 if(!kokoroLoadPromise){kokoroLoadPromise=import('./shaynKokoroWebTTS.js?v=209-kokoro').then(m=>{shaynKokoroWebTTS=m.shaynKokoroWebTTS;return shaynKokoroWebTTS;});}
 return kokoroLoadPromise;
}
const VERSION='3.4.3';
let localTTSInitPromise=null;
async function ensureLocalTTS(){
 const kokoro=await loadKokoro();
 if(shaynLocalVoiceRuntime.getTTS?.()===kokoro) return kokoro.status();
 if(!localTTSInitPromise){
  localTTSInitPromise=(async()=>{
   try{
    const init=await kokoro.init();
    const registered=shaynLocalVoiceRuntime.registerTTS(kokoro);
    if(!registered?.ok) throw new Error(registered.error||'tts_register_failed');
    return init;
   }catch(error){
    push('tts_init_error',{error:String(error?.message||error)});
    throw error;
   }
  })();
 }
 return localTTSInitPromise;
}
let speaking=false,listening=false,mediaStream=null,recognition=null;
const history=[]; const now=()=>new Date().toISOString();
function push(event,data={}){const item={event,...data,at:now()};history.push(item);if(history.length>100)history.shift();try{window.dispatchEvent(new CustomEvent('shayn:voice-engine',{detail:item}));}catch(_){}return item;}
function codeFault(file,symbol,error,stage='runtime'){return{file,symbol,stage,error:String(error||'unknown'),message:`مشکل در کد ${file} → ${symbol} | مرحله: ${stage} | خطا: ${String(error||'unknown')}`};}
async function playSamples(result){
 const samples=result?.samples||result?.audio?.samples;
 const sampleRate=Number(result?.sampleRate||result?.audio?.sampleRate||24000);
 if(!samples||!sampleRate)return{ok:false,error:'tts_audio_missing'};
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('web_audio_unavailable');
 const ctx=new AC();
 // Keep the model's real sample rate; never resample by assuming AudioContext's rate.
 const data=ctx.createBuffer(1,samples.length,sampleRate);
 data.copyToChannel(Float32Array.from(samples),0);
 const durationSec=samples.length/sampleRate;
 try{window.dispatchEvent(new CustomEvent('shayn:tts-diagnostic',{detail:{
   sampleRate,samples:samples.length,durationSec,audioContextRate:ctx.sampleRate
 }}));}catch(_){}
 const src=ctx.createBufferSource();src.buffer=data;src.connect(ctx.destination);
 await ctx.resume().catch(()=>{});
 await new Promise((resolve,reject)=>{src.onended=resolve;try{src.start(0);}catch(e){reject(e);}});
 await ctx.close().catch(()=>{});
 return{ok:true,sampleRate,samples:samples.length,durationSec,audioContextRate:ctx.sampleRate};
}
export const shaynVoiceEngineCore={
 version:VERSION,
 status(){const s=shaynLocalVoiceRuntime.status();return{version:VERSION,independentCore:true,strictLocalOnly:true,browserSpeechUsed:false,externalEngineUsed:false,networkAllowed:false,localSTTReady:!!s.stt?.ready,localTTSReady:!!s.tts?.ready,core1Connected:true,architecture:s.architecture||shaynLocalVoiceRuntime.architecture,active:speaking||listening,speaking,listening,runtime:s};},
 capabilities(){return {...this.status(),voices:shaynLocalVoiceRuntime.voices()};},
  getVoices(){return shaynLocalVoiceRuntime.voices();},
  setVoice(gender,name){return shaynLocalVoiceRuntime.setVoice(gender,name);},
 registerLocalModel(type,model){return type==='stt'?shaynLocalVoiceRuntime.registerSTT(model):type==='tts'?shaynLocalVoiceRuntime.registerTTS(model):{ok:false,error:'invalid_model_type'};},
 async speak(text,options={}){const value=String(text||'').trim();if(!value)return{ok:false,error:'empty_text'};speaking=true;try{await ensureLocalTTS();push('tts_start',{backend:'sherpa-onnx/kokoro'});const result=await shaynLocalVoiceRuntime.synthesize(value,{...options,voice:options.voice||shaynLocalVoiceRuntime.voices().selected});if(!result?.ok&&!(result?.samples||result?.audio))throw new Error(result?.error||'tts_failed');const played=await playSamples(result);speaking=false;push('tts_end',{backend:played.backend||result?.backend||'shayn-core-native-synth',ok:played.ok});return{ok:played.ok,backend:played.backend||result?.backend||'shayn-core-native-synth',result};}catch(e){speaking=false;push('tts_error',{error:String(e?.message||e),diagnostic:codeFault('js/shaynKokoroWebTTS.js','shaynKokoroWebTTS.process/worker',''+(e?.message||e),this.status().runtime?.tts?.diagnosticStage||'synthesis')});return{ok:false,error:String(e?.message||e)};}},
 stopSpeaking(){speaking=false;push('tts_stop');return true;},
 createRecognition(options={}){if(!this.status().localSTTReady)return null;if(recognition)return recognition;const self=this;recognition={lang:options.lang||'fa-IR',continuous:options.continuous!==false,interimResults:true,maxAlternatives:1,onstart:null,onresult:null,onerror:null,onend:null,async start(){if(listening)return;listening=true;this.onstart?.();try{const r=await self.startListening(options);if(r?.ok&&r.transcript)this.onresult?.({resultIndex:0,results:[{0:{transcript:r.transcript},isFinal:true}]});if(!r?.ok)this.onerror?.({error:r?.error||'stt_failed'});}catch(e){this.onerror?.({error:String(e?.message||e)});}finally{listening=false;this.onend?.();}},stop(){self.stopListening();this.onend?.();}};return recognition;},
 async startListening(options={}){if(!this.status().localSTTReady)return{ok:false,error:'local_stt_model_missing',message:'مدل Whisper/Parakeet محلی شاین نصب نشده است.'};try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('microphone_api_unavailable');mediaStream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});listening=true;push('stt_start',{backend:'sherpa-onnx/whisper-or-parakeet'});const result=await shaynLocalVoiceRuntime.transcribe(mediaStream,options);listening=false;mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;push('stt_end',{backend:'sherpa-onnx',ok:!!result?.ok});return result?.ok?{...result,backend:'sherpa-onnx'}:{ok:false,error:result?.error||'stt_failed'};}catch(e){listening=false;mediaStream?.getTracks?.().forEach(t=>t.stop());mediaStream=null;push('stt_error',{error:String(e?.message||e)});return{ok:false,error:String(e?.message||e)};}},
 stopListening(){mediaStream?.getTracks?.().forEach(t=>t.stop());mediaStream=null;listening=false;push('stt_stop');return true;},
 getRecognition(){return recognition;},getHistory(){return history.slice();},runtime(){return shaynLocalVoiceRuntime}
};
if(typeof window!=='undefined'){
  window.ShaynVoiceEngineCore=shaynVoiceEngineCore;
  window.dispatchEvent(new CustomEvent('shayn:voice-engine-ready',{detail:{version:VERSION}}));
}
