// Shayn Action/Brain Bridge
import { Router } from './router.js?v=20261203-108';
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { shaynBrain } from './shaynBrain.js?v=20261204-brain7';
import { MultiAgentOrchestrator } from './multiAgentOrchestrator.js?v=20261204-live-search-fix1';
import { shaynFeaturePermissions } from './featurePermissions.js?v=20261204-permissions1';
import { shayn70Hub } from './capabilityHub.js?v=20261204-gpsfix4';

const router=new Router();
const registry=getCapabilityRegistry();
const orchestrator=new MultiAgentOrchestrator();
await orchestrator.initialize();

const intentToCapability={
  chat:'Chat',
  web_search:'Action',
  action:'Action',
  image_generation:'ImageGeneration',
  vision:'Vision',
  translation:'Translation',
  writing:'Writing',
  voice:'Voice',
  file:'TXT',
  location:'Location'
};

window.shaynAgentBridgeReady=Promise.resolve({
  async execute({text='',history=[],imageDataUrl=null}={}) {
    const request={text:String(text),history:Array.isArray(history)?history:[],imageDataUrl};
    // High-confidence local capabilities are resolved immediately, before the remote brain,
    // so simple requests such as location do not wait for or depend on an AI/API response.
    const locationText=request.text.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f]/g,' ').replace(/\s+/g,' ').trim();
    // GPS intent has a dedicated high-priority route, including common Persian typos.
    const explicitLocation=/(?:موقعیت|موقیعت|وقعیت|لوکیشن|لوکیش|مکان).{0,22}(?:من|م کج|کجاست|کجا|پیدا|بگیر|نشون|نشان|مختصات|gps)|(?:کجایم|کجا هستم|من کجام|الان کجام|وقعیت من|موقیعت من|لوکیشنم)|(?:where am i|my location)/i.test(locationText);
    if(explicitLocation){
      if(!shaynFeaturePermissions.enabled(73)) return shaynFeaturePermissions.denied(73);
      const locationResult=await shayn70Hub.executeLocal('Location',request.text);
      if(locationResult) return {...locationResult,intent:'Location'};
    }
    const hubKind=shayn70Hub.detectKind(request.text);
    if(hubKind==='Location' && !shaynFeaturePermissions.enabled(73)) return shaynFeaturePermissions.denied(73);
    if(hubKind && shayn70Hub.localCapability(hubKind)){
      const localResult=await shayn70Hub.executeLocal(hubKind,request.text);
      if(localResult) return {...localResult,intent:hubKind};
    }

    // Deterministic casual-chat routing: short greetings and everyday check-ins
    // must never be misclassified as translation, dictionary, or another tool.
    const casualChatText=request.text.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[؟?!،؛,:.]/g,' ').replace(/\s+/g,' ').trim();
    const isCasualChat=/^(?:سلام|سلام خوبی|خوبی|خوبی شاین|چطوری|چطوری شاین|چه خبر|چه خبر شاین|ممنون|مرسی|دمت گرم|خسته نباشی|صبح بخیر|شب بخیر|عصر بخیر|سلام عشقم|خوبی عشقم|hello|hi|how are you|thanks)$/i.test(casualChatText);
    if(isCasualChat){
      const casualReplies={
        'سلام':'سلام عشقم ❤️ خوبی؟',
        'سلام خوبی':'سلام عشقم ❤️ مرسی، خوبم. تو خوبی؟',
        'خوبی':'مرسی عشقم ❤️ خوبم، تو خوبی؟',
        'خوبی شاین':'مرسی عشقم ❤️ خوبم، تو خوبی؟',
        'چطوری':'مرسی عشقم ❤️ خوبم، تو چطوری؟',
        'چطوری شاین':'مرسی عشقم ❤️ خوبم، تو چطوری؟',
        'چه خبر':'همه‌چی خوبه عشقم ❤️ تو چه خبر؟',
        'چه خبر شاین':'همه‌چی خوبه عشقم ❤️ تو چه خبر؟',
        'ممنون':'خواهش می‌کنم عشقم ❤️',
        'مرسی':'خواهش می‌کنم عشقم ❤️',
        'دمت گرم':'قربونت عشقم ❤️',
        'خسته نباشی':'مرسی عشقم ❤️ تو هم خسته نباشی.',
        'صبح بخیر':'صبح بخیر عشقم ❤️',
        'شب بخیر':'شب بخیر عشقم ❤️ خواب‌های خوب ببینی.',
        'عصر بخیر':'عصر بخیر عشقم ❤️'
      };
      const reply=casualReplies[casualChatText] || 'سلام عشقم ❤️ خوبی؟';
      return {success:true,status:'success',intent:'chat',response:reply};
    }

    // Deterministic live-data routing: current prices, exchange rates and news must
    // reach the real search agent even if the language model misclassifies the intent.
    const liveSearchRequest=/(?:قیمت|نرخ|دلار|یورو|پوند|طلا|سکه|بورس|ارز|بیت ?کوین|اتریوم|امروز|الان|لحظه.?ای|آخرین|جدیدترین|اخبار|خبر|current price|exchange rate|latest|breaking news|today)/i.test(request.text);
    if(liveSearchRequest && registry.Action?.enabled){
      const liveResult=await orchestrator.delegateTask(request,registry.Action);
      return {
        ...liveResult,
        intent:'web_search',
        response:typeof liveResult?.response==='string'
          ? liveResult.response
          : (liveResult?.response?.message||liveResult?.response?.response||liveResult?.error||'نتیجه جستجوی زنده دریافت نشد.')
      };
    }

    const decision=await shaynBrain.decide(request);


    // Direct UI capability: the brain decides that "تصویری بیا" means live video,
    // never image generation. The existing video UI remains the executor.
    if(decision.intent==='video_call'){
      if(typeof window.shaynDirectVideo==='function'){
        await window.shaynDirectVideo();
        return {success:true,status:'success',response:'تماس تصویری باز شد.',intent:'video_call'};
      }
      return {success:false,status:'unsupported',error:'قابلیت تماس تصویری در این صفحه در دسترس نیست.',intent:'video_call'};
    }

    const featureForDecision={chat:1,web_search:3,image_generation:6,vision:5,translation:13,writing:14,voice:12,file:7,location:73,video_call:51};
    const requiredFeature=featureForDecision[decision.intent];
    if(requiredFeature && !shaynFeaturePermissions.enabled(requiredFeature)) return shaynFeaturePermissions.denied(requiredFeature);

    const capabilityName=intentToCapability[decision.intent] || 'Chat';
    let capability=registry[capabilityName];

    // Safety fallback: if the brain produces an unknown capability, use the
    // existing deterministic Router instead of inventing an execution path.
    if(!capability){
      const routed=router.routeRequest(request);
      if(!routed.success) return routed;
      capability=routed.capability;
    }

    if(!capability?.enabled){
      return {success:false,status:'requires_configuration',error:`قابلیت «${capabilityName}» در دسترس نیست.`,intent:decision.intent};
    }

    const result=await orchestrator.delegateTask(request,capability);
    if(!result || (result.success===false && !result.response && result.error)){
      return {...result,response:result.error||'مأموریت اجرا نشد.',intent:decision.intent};
    }
    return {
      ...result,
      intent:decision.intent,
      response:typeof result.response==='string'
        ? result.response
        : (result.response?.message||result.response?.response||result.error||'مأموریت اجرا نشد.')
    };
  }
});
