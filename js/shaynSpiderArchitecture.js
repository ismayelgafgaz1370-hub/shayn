// Shayn Spider Architecture v286
// Central-hub architecture: Shayn Core is the single decision hub.
// Only translatorCore is user-facing; every other core is reached through Shayn Core.

const clean=v=>String(v??'').trim();

const RINGS = Object.freeze({
  core: ['shayn-core'],
  interface: ['translator-core'],
  language: ['persian-language-core'],
  cognitive: ['reasoning-98','knowledge-98','memory','learning','planning','verification'],
  intelligence: ['knowledge-retrieval','ai-ecosystem','global-knowledge','archive-memory'],
  capabilities: ['web','news','vision','image-generation','files','documents','voice','translation','coding','tools'],
  external: ['live-data','cloud-models','approved-agents','services']
});

const NODES = Object.freeze([
 {id:'shayn-core',label:'هسته شماره یک',ring:'core',kind:'core',role:'مرکز تصمیم‌گیری و هماهنگی'},
 {id:'translator-core',label:'هسته مترجم شاین',ring:'interface',kind:'interface',role:'تنها درگاه ارتباط با کاربر؛ تبدیل محاوره به دستور برای هسته اصلی و تبدیل پاسخ هسته اصلی به فارسی محاوره‌ای'},
 {id:'persian-language-core',label:'هسته ادبیات و زبان فارسی',ring:'language',kind:'language',role:'ادبیات، دستور زبان، نگارش، فارسی محاوره‌ای، لحن و قواعد ترجمه'},
 {id:'reasoning-98',label:'استدلال ۹۸',ring:'cognitive',kind:'cognitive',role:'تحلیل، مقایسه، علیت، مثال نقض و راستی‌آزمایی'},
 {id:'knowledge-98',label:'دانش ۹۸',ring:'cognitive',kind:'cognitive',role:'اعتبار، تازگی، پوشش و provenance'},
 {id:'memory',label:'حافظه',ring:'cognitive',kind:'memory',role:'حافظه گفتگو و دانش'},
 {id:'learning',label:'یادگیری',ring:'cognitive',kind:'learning',role:'اصلاح و یادگیری از بازخورد'},
 {id:'planning',label:'برنامه‌ریزی',ring:'cognitive',kind:'cognitive',role:'شکستن هدف به زیرمسئله'},
 {id:'verification',label:'کنترل کیفیت',ring:'cognitive',kind:'cognitive',role:'بررسی پاسخ پیش از تحویل'},
 {id:'knowledge-retrieval',label:'بازیابی دانش',ring:'intelligence',kind:'retrieval',role:'بازیابی و rerank'},
 {id:'ai-ecosystem',label:'دانش مدل‌های AI',ring:'intelligence',kind:'knowledge',role:'مستندات و مدل‌کارت‌های عمومی'},
 {id:'global-knowledge',label:'دانش جهانی',ring:'intelligence',kind:'knowledge',role:'منابع عمومی معتبر'},
 {id:'archive-memory',label:'حافظه آرشیوی',ring:'intelligence',kind:'memory',role:'حافظه حجیم و شاردشده'},
 {id:'web',label:'وب',ring:'capabilities',kind:'tool',role:'جستجوی اینترنت'},
 {id:'news',label:'اخبار',ring:'capabilities',kind:'tool',role:'اطلاعات زمان‌مند'},
 {id:'vision',label:'بینایی',ring:'capabilities',kind:'modality',role:'درک تصویر'},
 {id:'image-generation',label:'تولید تصویر',ring:'capabilities',kind:'modality',role:'تولید تصویر'},
 {id:'files',label:'فایل',ring:'capabilities',kind:'tool',role:'تحلیل فایل'},
 {id:'documents',label:'اسناد',ring:'capabilities',kind:'tool',role:'PDF/Word/Excel/PowerPoint'},
 {id:'voice',label:'صوت',ring:'capabilities',kind:'modality',role:'STT/TTS/تماس'},
 {id:'translation',label:'ترجمه',ring:'capabilities',kind:'capability',role:'ترجمه چندزبانه'},
 {id:'coding',label:'کدنویسی',ring:'capabilities',kind:'capability',role:'تحلیل و تولید کد'},
 {id:'tools',label:'ابزارها',ring:'capabilities',kind:'tool',role:'اجرای عملیات واقعی'},
 {id:'live-data',label:'داده زنده',ring:'external',kind:'external',role:'منابع جاری'},
 {id:'cloud-models',label:'مدل‌های ابری',ring:'external',kind:'external',role:'مسیر کمکی مدل‌ها'},
 {id:'approved-agents',label:'Agentهای مجاز',ring:'external',kind:'external',role:'ایزوله و تحت کنترل هسته'},
 {id:'services',label:'سرویس‌ها',ring:'external',kind:'external',role:'API و خدمات خارجی'}
]);

const LINKS = Object.freeze([
  ['shayn-core','reasoning-98'],['shayn-core','knowledge-98'],['shayn-core','memory'],['shayn-core','learning'],
  ['shayn-core','planning'],['shayn-core','verification'],['shayn-core','knowledge-retrieval'],['shayn-core','ai-ecosystem'],
  ['shayn-core','global-knowledge'],['shayn-core','archive-memory'],['shayn-core','web'],['shayn-core','news'],
  ['shayn-core','vision'],['shayn-core','image-generation'],['shayn-core','files'],['shayn-core','documents'],
  ['shayn-core','voice'],['shayn-core','translation'],['shayn-core','coding'],['shayn-core','tools'],
  ['shayn-core','live-data'],['shayn-core','cloud-models'],['shayn-core','approved-agents'],['shayn-core','services'],['translator-core','shayn-core'],['persian-language-core','shayn-core']
]);

export const shaynSpiderArchitecture = {
 id:'shayn-spider-architecture',
 version:289,
 center:'shayn-core',
 userGateway:'translator-core',
 userFacingCores:['translator-core'],
 rings:RINGS,
 nodes:NODES,
 links:LINKS,
 getNode(id){ return NODES.find(n=>n.id===clean(id)) || null; },
 neighbors(id){
   const key=clean(id);
   return LINKS.flatMap(([a,b])=>a===key?[b]:b===key?[a]:[]);
 },
 status(){
   return {
     version:this.version, center:this.center,
     nodeCount:NODES.length, linkCount:LINKS.length,
     rings:Object.fromEntries(Object.entries(RINGS).map(([k,v])=>[k,v.length])),
     centralControl:true, starTopology:true, secondaryPeerLinks:false, userGatewayOnly:true, translatorGateway:true, agentIsolation:true, memoryConnected:true,
     reasoningConnected:true, knowledgeConnected:true
   };
 }
};

if(typeof window!=='undefined') window.shaynSpiderArchitecture=shaynSpiderArchitecture;
