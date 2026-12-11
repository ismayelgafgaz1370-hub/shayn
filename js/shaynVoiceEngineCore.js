// Shayn Voice Engine Core — strict local-only mode.
// No browser SpeechRecognition/SpeechSynthesis, no cloud API, no external voice provider.
// A real offline STT/TTS model must be registered locally before the engine will process audio.

const VERSION = '2.0.0';
let speaking=false, listening=false;
let localSTTModel=null, localTTSModel=null;
const history=[];

function now(){return new Date().toISOString();}
function push(event,data={}){const item={event,...data,at:now()};history.push(item);if(history.length>50)history.shift();try{window.dispatchEvent(new CustomEvent('shayn:voice-engine',{detail:item}));}catch(_){}return item;}

function validModel(model){return !!model && typeof model==='object' && typeof model.process==='function';}

export const shaynVoiceEngineCore = {
  version: VERSION,

  status(){
    return {
      version: VERSION,
      independentCore:true,
      strictLocalOnly:true,
      cloudRequired:false,
      browserSpeechUsed:false,
      externalEngineUsed:false,
      localSTTReady:validModel(localSTTModel),
      localTTSReady:validModel(localTTSModel),
      active:speaking||listening,
      speaking,listening,
      message:(validModel(localSTTModel)||validModel(localTTSModel))
        ? 'موتور فقط از مدل‌های محلی ثبت‌شده استفاده می‌کند.'
        : 'مدل آفلاین STT/TTS هنوز داخل شاین نصب نشده است.'
    };
  },

  capabilities(){return this.status();},

  registerLocalModel(type,model){
    if(!['stt','tts'].includes(type)) return {ok:false,error:'invalid_model_type'};
    if(!validModel(model)) return {ok:false,error:'invalid_local_model'};
    if(type==='stt') localSTTModel=model; else localTTSModel=model;
    push('model_registered',{type});
    return {ok:true,type};
  },

  removeLocalModel(type){
    if(type==='stt') localSTTModel=null;
    if(type==='tts') localTTSModel=null;
    push('model_removed',{type});
    return true;
  },

  async speak(text,options={}){
    const value=String(text||'').trim();
    if(!value) return {ok:false,error:'empty_text'};
    if(!validModel(localTTSModel)){
      push('tts_unavailable',{reason:'no_local_model'});
      return {ok:false,error:'local_tts_model_missing',backend:'none',
        message:'هیچ موتور خارجی یا موتور مرورگر استفاده نمی‌شود؛ مدل TTS آفلاین محلی شاین نصب نشده است.'};
    }
    speaking=true;push('tts_start',{backend:'shayn-local-model'});
    try{
      const result=await localTTSModel.process({text:value,options});
      speaking=false;push('tts_end',{backend:'shayn-local-model',ok:true});
      return {ok:true,backend:'shayn-local-model',result};
    }catch(error){
      speaking=false;push('tts_error',{error:String(error?.message||error)});
      return {ok:false,error:String(error?.message||error),backend:'shayn-local-model'};
    }
  },

  stopSpeaking(){speaking=false;push('tts_stop');return true;},

  createRecognition(){
    if(!validModel(localSTTModel)) return null;
    return {
      start:()=>this.startListening(),
      stop:()=>this.stopListening()
    };
  },

  async startListening(options={}){
    if(!validModel(localSTTModel)){
      push('stt_unavailable',{reason:'no_local_model'});
      return {ok:false,error:'local_stt_model_missing',backend:'none',
        message:'هیچ موتور خارجی یا SpeechRecognition مرورگر استفاده نمی‌شود؛ مدل STT آفلاین محلی شاین نصب نشده است.'};
    }
    listening=true;push('stt_start',{backend:'shayn-local-model'});
    try{
      const result=await localSTTModel.process({options});
      listening=false;push('stt_end',{backend:'shayn-local-model',ok:true});
      return {ok:true,backend:'shayn-local-model',result};
    }catch(error){
      listening=false;push('stt_error',{error:String(error?.message||error)});
      return {ok:false,error:String(error?.message||error),backend:'shayn-local-model'};
    }
  },

  stopListening(){listening=false;push('stt_stop');return true;},
  getRecognition(){return this.createRecognition();},
  getHistory(){return history.slice();}
};

if(typeof window!=='undefined') window.ShaynVoiceEngineCore=shaynVoiceEngineCore;
