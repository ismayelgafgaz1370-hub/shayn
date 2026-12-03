// js/router.js
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';

export class Router {
  constructor() {
    this.capabilityRegistry = getCapabilityRegistry();
    this.taskManager = taskManager;
  }
  _extractText(request) {
    if (typeof request === 'string') return request;
    if (request && typeof request === 'object') return request.text || request.message || request.input || String(request);
    return String(request);
  }
  understandRequest(request) {
    const t=this._extractText(request).toLowerCase().trim();
    if(this._isActionRequest(t)) return 'action';
    if(t.includes('chat')||t.includes('سلام')||t.includes('معرفی')) return 'chat';
    if(t.includes('ترجمه')||t.includes('ترجم')) return 'translation';
    if(t.includes('نوشتن')||t.includes('نویس')||t.includes('متن')) return 'writing';
    if(t.includes('صدا')) return 'voice';
    if(this._isImageGenerationRequest(t)) return 'image_generation';
    if(t.includes('تصویر')||t.includes('عکس')) return 'vision';
    if(t.includes('فایل')) return 'file';
    if(t.includes('موقعیت')||t.includes('location')) return 'location';
    return 'unsupported';
  }
  _findCapability(type) {
    const map={action:'Action',chat:'Chat',translation:'Translation',writing:'Writing',voice:'Voice',vision:'Vision',image_generation:'ImageGeneration',file:'TXT',location:'Location'};
    const name=map[type];
    return name&&this.capabilityRegistry[name]?this.capabilityRegistry[name]:null;
  }
  _isImageGenerationRequest(t) {
    return /(?:عکس|تصویر|پوستر|لوگو|آواتار|image|picture|photo|poster|logo|avatar).*(?:بساز|بسازش|ایجاد کن|تولید کن|درست کن|بده|بفرست|ارسال کن|generate|create|make|draw|give|send)|(?:بساز|تولید کن|ایجاد کن|درست کن|draw|generate|create|make).*(?:عکس|تصویر|image|picture|photo)/i.test(t);
  }
  _isActionRequest(t) {
    return ['بخر','بخرش','خرید','خریدش','رزرو','رزروش','ثبت کن','انجام بده','انجامش بده','پیدا کن','مقایسه کن','سفارش بده','در بیار','درآر','درآور','جستجو کن','جست‌وجو کن','قیمت','هتل','hotel','اقامتگاه','book','buy','purchase','order','reserve','checkout','search']
      .some(w=>t.includes(w));
  }
  routeRequest(request) {
    const type=this.understandRequest(request);
    if(type==='unsupported') return {success:false,error:'این درخواست هنوز مسیر عامل مشخصی ندارد.'};
    const capability=this._findCapability(type);
    if(!capability||!capability.enabled) return {success:false,error:`قابلیت «${type}» در دسترس نیست.`};
    return {success:true,taskId:this.taskManager.createTask(request,type),capability};
  }
}
