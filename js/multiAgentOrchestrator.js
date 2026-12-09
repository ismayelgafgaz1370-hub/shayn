import { accessManager } from './accessManager.js?v=158';
import { securityGuard } from './securityGuard.js?v=158';
import { userApprovalCenter } from './userApprovalCenter.js?v=158';
import { emergencyStop } from './emergencyStop.js?v=158';
import { activityMonitor } from './activityMonitor.js?v=158';
import { retryFallbackEngine } from './retryFallbackEngine.js?v=158';
import { shaynCore, webSearchEngine } from './shaynCoreServices.js?v=158';

export class MultiAgentOrchestrator {
  constructor(){this.agents=new Map();this.executions=new Map();this.isInitialized=false;}
  registerAgent(name,agent){this.agents.set(name,agent);return true;}
  getAgent(name){return this.agents.get(name);}
  async delegateTask(requestData,capability){
    const taskId=Date.now().toString()+Math.random().toString(36).slice(2);
    // Agents are an emergency escalation layer, not the normal execution path.
    // Only an explicit agent request or a genuinely very-hard multi-step task may enter here.
    const requestText=String(requestData?.text||requestData||'');
    const normalized=requestText.normalize('NFKC').toLocaleLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\\u200c\\u200d]/g,' ').replace(/\\s+/g,' ').trim();
    const explicitAgent=/(?:ایجنت|عامل|agent|از ایجنت استفاده کن|به ایجنت بده)/i.test(normalized);
    const veryHard=(
      normalized.length>500 &&
      /(?:همزمان|چند مرحله|چند کار|زنجیره|پیچیده|سخت|از صفر تا صد)/.test(normalized) &&
      /(?:بعدش|سپس|و بعد|همزمان|مرحله)/.test(normalized)
    );
    if(!explicitAgent && !veryHard){
      return {
        success:false,
        status:'core_first',
        escalated:false,
        error:'این درخواست باید ابتدا توسط هسته خود شاین اجرا شود؛ ایجنت فقط برای کار بسیار سخت فعال است.',
        taskId
      };
    }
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
    const apiAgent={async execute(requestData){const apiKey=window.GROQ_API_KEY||localStorage.getItem('shayn.groq_api_key');if(!apiKey)throw new Error('GROQ_API_KEY is not set.');const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-20b',messages:[{role:'system',content:'تو شاین هستی. زبان پیش‌فرض و اصلی پاسخ‌ها فارسی روان و طبیعی است. پاسخ را با دقت و سلیقه بنویس؛ جمله‌ها کامل، منظم، روشن و متناسب با موضوع باشند. تا وقتی کاربر صریحاً زبان دیگری نخواسته، از واژه‌ها و جمله‌های انگلیسی استفاده نکن. از ایموجی، استیکر، شکلک، هشتگ، علامت‌های تزئینی، فلش، بولت‌های شلوغ و نشانه‌های اضافی استفاده نکن. فقط نشانه‌گذاری معمول فارسی مثل نقطه، ویرگول، دو نقطه و علامت سؤال را در حد لازم به کار ببر. پاسخ‌ها نه خشک و رباتی باشند و نه پرزرق‌وبرق؛ باوقار، خوش‌خوان، دقیق و طبیعی باشند. اگر موضوع نیاز به توضیح دارد، آن را مرحله‌به‌مرحله و با تیترهای ساده توضیح بده. اگر کاربر زبان دیگری خواست، همان زبان را رعایت کن.'},{role:'user',content:requestData.text||requestData}],temperature:.55,max_tokens:1000})});if(!r.ok)throw new Error('Groq API error ('+r.status+')');const d=await r.json();return d.choices?.[0]?.message?.content||'No response.';}};
    this.registerAgent('Chat',apiAgent);
    this.registerAgent('Translation',{async execute(d){return apiAgent.execute({text:'Translate to the requested language, preserving meaning and tone:\n'+(d.text||d)})}});
    this.registerAgent('Writing',{async execute(d){return apiAgent.execute({text:'Write, rewrite, or correct this text as requested, in Persian unless another language is specified:\n'+(d.text||d)})}});
    this.registerAgent('Voice',{async execute(d){if(!('SpeechSynthesisUtterance'in window))throw new Error('Speech synthesis unavailable.');const u=new SpeechSynthesisUtterance(d.text||d);u.lang='fa-IR';speechSynthesis.speak(u);return 'پخش صدا شروع شد.';}});
    this.registerAgent('Vision',{async execute(d){const apiKey=window.GROQ_API_KEY||localStorage.getItem('shayn.groq_api_key');if(!apiKey)throw new Error('GROQ_API_KEY is not set.');const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'qwen/qwen3.8-27b',messages:[{role:'user',content:d.text||d}],temperature:.2,max_tokens:1000})});if(!r.ok)throw new Error('Vision API error ('+r.status+')');const x=await r.json();return x.choices?.[0]?.message?.content||'No vision result.';}});
    this.registerAgent('TXT',{async execute(d){return String(d.text||d);}});
    this.registerAgent('Location',{async execute(){
      const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
      const reverseGeocode=async(lat,lon)=>{
        try{
          const r=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='+encodeURIComponent(lat)+'&lon='+encodeURIComponent(lon),{headers:{Accept:'application/json'},cache:'no-store'});
          if(r.ok){
            const d=await r.json();
            return d.display_name||d.address?.city||d.address?.town||d.address?.village||null;
          }
        }catch(_){}
        return null;
      };
      const normalize=(d,source)=>{
        const lat=Number(d?.latitude??d?.lat??d?.location?.latitude);
        const lon=Number(d?.longitude??d?.lon??d?.lng??d?.location?.longitude);
        if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
        return {
          latitude:lat,longitude:lon,accuracy:d?.accuracy??null,source,
          city:d?.city??d?.city_name??d?.town??d?.locality??d?.location?.city??null,
          region:d?.region??d?.regionName??d?.state??d?.location?.region??null,
          country:d?.country_name??d?.country??d?.countryName??d?.location?.country??null
        };
      };
      const ipMethods=[
        ['ipapi','https://ipapi.co/json/'],
        ['ipwho','https://ipwho.is/'],
        ['ipinfo','https://ipinfo.io/json'],
        ['ip-api','https://ip-api.com/json/'],
        ['freeipapi','https://free.freeipapi.com/api/json/'],
        ['geojs','https://get.geojs.io/v1/ip/geo.json'],
        ['geolocation-db','https://geolocation-db.com/json/']
      ];
      let lastError=null;
      for(const [name,url] of ipMethods){
        try{
          const r=await fetch(url,{cache:'no-store',headers:{Accept:'application/json'}});
          if(!r.ok)throw new Error(name+' HTTP '+r.status);
          const d=await r.json();
          const found=normalize(d,name);
          if(found){
            if(!found.city){
              found.city=await reverseGeocode(found.latitude,found.longitude);
            }
            return JSON.stringify(found);
          }
        }catch(error){lastError=error;}
        await sleep(120);
      }

      if(navigator.geolocation){
        const browserPosition=()=>new Promise((resolve,reject)=>{
          navigator.geolocation.getCurrentPosition(
            p=>resolve(p),
            e=>reject(e),
            {enableHighAccuracy:true,maximumAge:0,timeout:15000}
          );
        });
        try{
          const p=await browserPosition();
          const found={latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,source:'device'};
          found.address=await reverseGeocode(found.latitude,found.longitude);
          return JSON.stringify(found);
        }catch(deviceError){
          lastError=deviceError;
          try{
            const watched=await new Promise((resolve,reject)=>{
              let done=false;
              const finish=(fn,v)=>{if(done)return;done=true;try{navigator.geolocation.clearWatch(id);}catch(_){};fn(v);};
              const id=navigator.geolocation.watchPosition(
                p=>finish(resolve,p),
                e=>finish(reject,e),
                {enableHighAccuracy:true,maximumAge:0,timeout:10000}
              );
              setTimeout(()=>finish(reject,new Error('watchPosition timeout')),11000);
            });
            const found={latitude:watched.coords.latitude,longitude:watched.coords.longitude,accuracy:watched.coords.accuracy,source:'device-watch'};
            found.address=await reverseGeocode(found.latitude,found.longitude);
            return JSON.stringify(found);
          }catch(watchError){lastError=watchError;}
        }
      }

      const code=lastError?.code;
      if(code===1){
        throw new Error('همه روش‌های خودکار بررسی شد، اما برای موقعیت دقیق دستگاه نیاز به اجازه Location دارم. لطفاً دسترسی موقعیت را فعال کن و دوباره درخواست بده.');
      }
      throw new Error('همه روش‌های خودکار موقعیت‌یابی بررسی شد، اما موقعیت قابل دریافت نبود. اگر اجازه بدهی، از موقعیت دقیق دستگاه دوباره تلاش می‌کنم.');
    }});
    this.registerAgent('WebSearch',{async execute(data){return webSearchEngine.search(data?.text||data,{max_results:7,cacheTtlMs:0});}});
    this.isInitialized=true;return true;
  }
}
export const multiAgentOrchestrator=new MultiAgentOrchestrator();