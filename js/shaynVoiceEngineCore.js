// Shayn Voice Engine Core
// Owns voice orchestration and keeps cloud providers out of the basic voice path.
// It uses a native Shayn/Android host when available and browser speech primitives as
// a local device fallback. It never claims an offline neural STT/TTS model exists
// unless a real backend registers one.

const VERSION = '1.0.0';

let recognition = null;
let speaking = false;
let listening = false;
const history = [];

function now(){ return new Date().toISOString(); }
function push(event, data={}) {
  const item={event, ...data, at:now()};
  history.push(item);
  if(history.length>50) history.shift();
  try { window.dispatchEvent(new CustomEvent('shayn:voice-engine',{detail:item})); } catch(_){}
  return item;
}

function getRecognitionCtor(){
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function browserTtsAvailable(){ return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined'; }
function browserSttAvailable(){ return !!getRecognitionCtor(); }
function nativeAvailable(){ return !!window.ShaynAndroidVoice || !!window.ShaynAndroid?.voice; }

export const shaynVoiceEngineCore = {
  version: VERSION,

  status(){
    return {
      version: VERSION,
      independentCore: true,
      cloudRequired: false,
      nativeHost: nativeAvailable(),
      localBrowserTTS: browserTtsAvailable(),
      localBrowserSTT: browserSttAvailable(),
      active: speaking || listening,
      speaking,
      listening,
      nativeNeuralModelsInstalled: false,
      note: 'هسته مستقل است؛ موتور عصبی آفلاین STT/TTS فقط در صورت نصب مدل واقعی فعال می‌شود.'
    };
  },

  capabilities(){ return this.status(); },

  async speak(text, options={}) {
    const value=String(text||'').trim();
    if(!value) return {ok:false,error:'empty_text'};
    if(nativeAvailable()){
      const fn=window.ShaynAndroidVoice?.speak || window.ShaynAndroid?.voice?.speak;
      if(typeof fn==='function'){
        speaking=true; push('tts_start',{backend:'native'});
        try {
          const result=await Promise.resolve(fn.call(window.ShaynAndroidVoice || window.ShaynAndroid.voice,value,options));
          speaking=false; push('tts_end',{backend:'native',ok:true});
          return {ok:true,backend:'native',result};
        } catch(error){ speaking=false; push('tts_error',{backend:'native',error:String(error?.message||error)}); }
      }
    }
    if(!browserTtsAvailable()) return {ok:false,error:'tts_unavailable'};
    const synth=window.speechSynthesis;
    synth.cancel();
    const u=new SpeechSynthesisUtterance(value);
    u.lang=options.lang || 'fa-IR';
    u.rate=Number(options.rate)||1;
    u.pitch=Number(options.pitch)||1;
    u.volume=Number.isFinite(Number(options.volume)) ? Number(options.volume) : 1;
    speaking=true; push('tts_start',{backend:'browser',lang:u.lang});
    return await new Promise(resolve=>{
      u.onend=()=>{speaking=false;push('tts_end',{backend:'browser',ok:true});resolve({ok:true,backend:'browser'});};
      u.onerror=e=>{speaking=false;push('tts_error',{backend:'browser',error:e?.error||'speech_error'});resolve({ok:false,backend:'browser',error:e?.error||'speech_error'});};
      synth.speak(u);
    });
  },

  stopSpeaking(){
    try { window.speechSynthesis?.cancel(); } catch(_){}
    speaking=false; push('tts_stop');
    return true;
  },

  createRecognition(options={}) {
    const Ctor=getRecognitionCtor();
    if(!Ctor) return null;
    if(recognition) return recognition;
    recognition=new Ctor();
    recognition.lang=options.lang || 'fa-IR';
    recognition.continuous=options.continuous !== false;
    recognition.interimResults=options.interimResults !== false;
    recognition.maxAlternatives=options.maxAlternatives || 1;
    return recognition;
  },

  startListening(options={}) {
    const rec=this.createRecognition(options);
    if(!rec) return {ok:false,error:'stt_unavailable'};
    try {
      rec.lang=options.lang || rec.lang || 'fa-IR';
      rec.continuous=options.continuous !== false;
      rec.interimResults=options.interimResults !== false;
      rec.start();
      listening=true; push('stt_start',{backend:'browser',lang:rec.lang});
      return {ok:true,backend:'browser',recognition:rec};
    } catch(error) {
      push('stt_error',{backend:'browser',error:String(error?.message||error)});
      return {ok:false,error:String(error?.message||error)};
    }
  },

  stopListening(){
    try { recognition?.stop(); } catch(_){}
    listening=false; push('stt_stop');
    return true;
  },

  getRecognition(){ return recognition; },
  getHistory(){ return history.slice(); }
};

if(typeof window!=='undefined') window.ShaynVoiceEngineCore=shaynVoiceEngineCore;
