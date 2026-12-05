import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';

export class Router {
  constructor(){this.capabilityRegistry=getCapabilityRegistry();this.taskManager=taskManager;}
  _extractText(request){if(typeof request==='string')return request;if(request&&typeof request==='object')return request.text||request.message||request.input||String(request);return String(request);}
  understandRequest(request){
    const t=this._extractText(request).toLowerCase().trim();
    if(/ترجمه|ترجم/.test(t))return 'translation';
    if(/نوشتن|نویس|بازنویسی|اصلاح متن/.test(t))return 'writing';
    if(/صدا|بلند بخوان/.test(t))return 'voice';
    if(/عکس|تصویر/.test(t))return 'vision';
    if(/فایل/.test(t))return 'file';
    if(/موقعیت|لوکیشن|location/.test(t))return 'location';
    if(/جستجو|وب|اینترنت|خبر|latest|search/.test(t))return 'websearch';
    return 'chat';
  }
  _findCapability(type){
    const map={chat:'Chat',translation:'Translation',writing:'Writing',voice:'Voice',vision:'Vision',file:'TXT',location:'Location',websearch:'WebSearch',shaynCore:'ShaynCoreAgent'};
    return this.capabilityRegistry[map[type]]||{name:map[type]||'ShaynCoreAgent',enabled:true,requiredPermissions:[]};
  }
  routeRequest(request){
    const type=this.understandRequest(request),capability=this._findCapability(type);
    if(!capability||capability.enabled===false)return {success:false,error:'Capability is disabled.'};
    return {success:true,taskId:this.taskManager.createTask(request,type),capability};
  }
}