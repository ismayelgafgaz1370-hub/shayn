import { accessManager } from './accessManager.js';
import { securityGuard } from './securityGuard.js';
import { userApprovalCenter } from './userApprovalCenter.js';
import { emergencyStop } from './emergencyStop.js';
import { activityMonitor } from './activityMonitor.js';
import { retryFallbackEngine } from './retryFallbackEngine.js';
import { shaynCore, webSearchEngine } from './shaynCoreServices.js';

export class MultiAgentOrchestrator {
  constructor(){this.agents=new Map();this.executions=new Map();this.isInitialized=false;}
  registerAgent(name,agent){this.agents.set(name,agent);return true;}
  getAgent(name){return this.agents.get(name);}
  async delegateTask(requestData,capability){
    const taskId=Date.now().toString()+Math.random().toString(36).slice(2);
    const request=requestData?.text||requestData||'';
    if(emergencyStop.isEmergencyStopped()){
      activityMonitor.startActivity(taskId,{capability:capability?.name||'unknown',request,status:'stopped'});
      return {success:false,status:'stopped',error:'Emergency Stop is active.'};
    }
    activityMonitor.startActivity(taskId,{capability:capability?.name||'unknown',request});
    try{
      const security=await securityGuard.checkSecurity({capability:capability?.name,request,requiredAPI:capability?.requiredAPI});
      if(!security.allowed)return {success:false,status:'blocked',error:security.error};
      if(capability?.requiredPermissions?.length){
        const p=await accessManager.checkPermission(capability.requiredPermissions);
        if(!p.granted)return {success:false,status:'requires_permission',error:'Missing permissions: '+p.missing.join(', ')};
      }
      const sensitive=capability?.sensitive||/خرید|پرداخت|انتقال|ارسال پول|حذف/i.test(request);
      if(sensitive){
        const approval=await userApprovalCenter.requestApproval({operation:capability?.name||'operation',sensitive:true,requestData});
        if(!approval.granted)return {success:false,status:'requires_approval',error:approval.message,approvalId:approval.approvalId};
      }
      const agent=this.agents.get(capability?.name);
      if(!agent) return {success:false,status:'unsupported',error:'No agent registered for '+capability?.name};
      const result=await retryFallbackEngine.executeWithRetry(()=>agent.execute(requestData,capability),3);
      if(result==null)throw new Error('Agent returned no result.');
      activityMonitor.updateActivityStatus(taskId,'completed',{result});
      this.executions.set(taskId,{status:'completed',result});
      return {success:true,status:'success',response:result,taskId};
    }catch(error){
      activityMonitor.updateActivityStatus(taskId,'failed',{error:error.message});
      this.executions.set(taskId,{status:'failed',error:error.message});
      return {success:false,status:'error',error:error.message,taskId};
    }
  }
  getExecutionStatus(taskId){return this.executions.get(taskId)||{status:'unknown'};}
  async initialize(){
    if(this.isInitialized)return true;
    const apiAgent={async execute(requestData){const apiKey=window.GROQ_API_KEY||localStorage.getItem('shayn.groq_api_key');if(!apiKey)throw new Error('GROQ_API_KEY is not set.');const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'llama-3.1-8b-instant',messages:[{role:'system',content:'تو شاین هستی. زبان پیش‌فرض و اصلی پاسخ‌ها فارسی روان و طبیعی است. پاسخ را با دقت و سلیقه بنویس؛ جمله‌ها کامل، منظم، روشن و متناسب با موضوع باشند. تا وقتی کاربر صریحاً زبان دیگری نخواسته، از واژه‌ها و جمله‌های انگلیسی استفاده نکن. از ایموجی، استیکر، شکلک، هشتگ، علامت‌های تزئینی، فلش، بولت‌های شلوغ و نشانه‌های اضافی استفاده نکن. فقط نشانه‌گذاری معمول فارسی مثل نقطه، ویرگول، دو نقطه و علامت سؤال را در حد لازم به کار ببر. پاسخ‌ها نه خشک و رباتی باشند و نه پرزرق‌وبرق؛ باوقار، خوش‌خوان، دقیق و طبیعی باشند. اگر موضوع نیاز به توضیح دارد، آن را مرحله‌به‌مرحله و با تیترهای ساده توضیح بده. اگر کاربر زبان دیگری خواست، همان زبان را رعایت کن.'},{role:'user',content:requestData.text||requestData}],temperature:.55,max_tokens:1000})});if(!r.ok)throw new Error('Groq API error ('+r.status+')');const d=await r.json();return d.choices?.[0]?.message?.content||'No response.';}};
    this.registerAgent('Chat',apiAgent);
    this.registerAgent('Translation',{async execute(d){return apiAgent.execute({text:'Translate to the requested language, preserving meaning and tone:\n'+(d.text||d)})}});
    this.registerAgent('Writing',{async execute(d){return apiAgent.execute({text:'Write, rewrite, or correct this text as requested, in Persian unless another language is specified:\n'+(d.text||d)})}});
    this.registerAgent('Voice',{async execute(d){if(!('SpeechSynthesisUtterance'in window))throw new Error('Speech synthesis unavailable.');const u=new SpeechSynthesisUtterance(d.text||d);u.lang='fa-IR';speechSynthesis.speak(u);return 'پخش صدا شروع شد.';}});
    this.registerAgent('Vision',{async execute(d){const apiKey=window.GROQ_API_KEY||localStorage.getItem('shayn.groq_api_key');if(!apiKey)throw new Error('GROQ_API_KEY is not set.');const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'qwen/qwen3-32b',messages:[{role:'user',content:d.text||d}],temperature:.2,max_tokens:1000})});if(!r.ok)throw new Error('Vision API error ('+r.status+')');const x=await r.json();return x.choices?.[0]?.message?.content||'No vision result.';}});
    this.registerAgent('TXT',{async execute(d){return String(d.text||d);}});
    this.registerAgent('Location',{async execute(){
      const readBrowserLocation=()=>new Promise((resolve,reject)=>{
        if(!navigator.geolocation)return reject(new Error('Geolocation API unavailable.'));
        navigator.geolocation.getCurrentPosition(
          p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,source:'device'}),
          e=>reject(e),
          {enableHighAccuracy:true,maximumAge:0,timeout:12000}
        );
      });
      const readIpLocation=async()=>{
        const endpoints=['https://ipapi.co/json/','https://ipwho.is/'];
        for(const endpoint of endpoints){
          try{
            const r=await fetch(endpoint,{cache:'no-store'});
            if(!r.ok)continue;
            const d=await r.json();
            const lat=Number(d.latitude??d.lat),lon=Number(d.longitude??d.lon);
            if(Number.isFinite(lat)&&Number.isFinite(lon))return {latitude:lat,longitude:lon,accuracy:null,source:'ip'};
          }catch(_){}
        }
        throw new Error('IP geolocation unavailable.');
      };
      try{
        return JSON.stringify(await readBrowserLocation());
      }catch(deviceError){
        try{
          return JSON.stringify(await readIpLocation());
        }catch(ipError){
          const code=deviceError?.code;
          const detail=code===1
            ? 'دسترسی موقعیت مکانی دستگاه رد شده است. لطفاً Location را برای شاین فعال کن تا دوباره تلاش کنم.'
            : 'نتوانستم موقعیت را به‌طور خودکار پیدا کنم. اگر اجازه بدهی، از موقعیت مکانی دستگاه دوباره تلاش می‌کنم.';
          throw new Error(detail);
        }
      }
    }});
    this.registerAgent('ShaynCoreAgent',shaynCore);
    this.registerAgent('WebSearch',{async execute(data){return webSearchEngine.search(data?.text||data,{max_results:7,cacheTtlMs:0});}});
    this.isInitialized=true;return true;
  }
}
export const multiAgentOrchestrator=new MultiAgentOrchestrator();