// Shayn specialist agents: chart rendering is local; video/GIF jobs use user-configured fal.ai models.
const read = key => { try { return localStorage.getItem(key) || ''; } catch (_) { return ''; } };
const safeModel = value => {
  const model = String(value || '').trim();
  if (!model || model.length > 180 || !/^[a-zA-Z0-9._/-]+$/.test(model)) throw new Error('شناسه مدل fal.ai را در تنظیمات عامل رسانه وارد کن.');
  return model;
};
const findUrl = (value, kind) => {
  const found = [];
  const visit = (item, depth=0) => {
    if (depth > 7 || item == null) return;
    if (typeof item === 'string') {
      if (/^(https?:|data:)/i.test(item)) found.push(item);
      return;
    }
    if (Array.isArray(item)) { item.forEach(x=>visit(x,depth+1)); return; }
    if (typeof item === 'object') {
      for (const [key,val] of Object.entries(item)) {
        if (typeof val === 'string' && /url|video|gif|image|output|file/i.test(key)) visit(val,depth+1);
        else if (val && typeof val === 'object') visit(val,depth+1);
      }
    }
  };
  visit(value);
  const unique = [...new Set(found)];
  if (kind === 'gif') return unique.find(url => /\.gif(?:[?#]|$)/i.test(url) || /^data:image\/gif/i.test(url)) || null;
  return unique.find(url => /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(url) || /video/i.test(url)) || unique[0] || null;
};
async function falJob(kind, prompt, options={}) {
  const token = read('shayn.fal_api_key');
  if (!token) throw new Error('برای عامل ویدئو و GIF، کلید fal.ai را در بخش کلیدهای عامل‌های رسانه ذخیره کن.');
  const model = safeModel(options.model || read(kind === 'video' ? 'shayn.fal_video_model' : 'shayn.fal_gif_model'));
  const endpoint = 'https://queue.fal.run/' + model.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(endpoint, {
    method:'POST',
    headers:{Authorization:'Key '+token,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({prompt:String(prompt || '').trim(), ...(options.input || {})})
  });
  const raw = await response.text();
  let job; try { job=JSON.parse(raw); } catch (_) { throw new Error('پاسخ fal.ai قابل خواندن نیست: '+raw.slice(0,300)); }
  if (!response.ok) throw new Error('fal.ai درخواست را نپذیرفت (HTTP '+response.status+'): '+String(job.detail || job.message || raw).slice(0,500));
  const statusUrl = job.status_url || response.headers.get('location');
  const responseUrl = job.response_url;
  if (!responseUrl) throw new Error('fal.ai شناسهٔ پیگیری یا آدرس نتیجه را برنگرداند.');
  let result = job;
  if (statusUrl) {
    const started = Date.now();
    while (Date.now()-started < (Number(options.timeoutMs)||180000)) {
      await new Promise(resolve=>setTimeout(resolve,1600));
      const poll = await fetch(statusUrl,{headers:{Authorization:'Key '+token,Accept:'application/json'}});
      const pollText = await poll.text(); let state={}; try{state=JSON.parse(pollText);}catch(_){}
      if (!poll.ok) throw new Error('پیگیری fal.ai ناموفق بود (HTTP '+poll.status+').');
      if (state.status === 'FAILED') throw new Error('ساخت '+(kind==='gif'?'GIF':'ویدئو')+' در fal.ai ناموفق شد.');
      if (state.status === 'COMPLETED') break;
      if (Date.now()-started >= (Number(options.timeoutMs)||180000)) throw new Error('زمان ساخت محتوا در fal.ai تمام شد.');
    }
  }
  const finalResponse = await fetch(responseUrl,{headers:{Authorization:'Key '+token,Accept:'application/json'}});
  const finalText = await finalResponse.text(); let data; try{data=JSON.parse(finalText);}catch(_){throw new Error('خروجی نهایی fal.ai معتبر نیست.');}
  if (!finalResponse.ok) throw new Error('دریافت خروجی fal.ai ناموفق بود (HTTP '+finalResponse.status+').');
  const url = findUrl(data,kind);
  if (!url) throw new Error(kind==='gif'?'مدل انتخابی خروجی GIF قابل نمایش نداد.':'مدل انتخابی خروجی ویدئویی قابل نمایش نداد.');
  return kind==='gif'
    ? {type:'gif',display:true,src:url,urls:[url],provider:'fal.ai',jobId:job.request_id||''}
    : {type:'video',display:true,src:url,urls:[url],provider:'fal.ai',jobId:job.request_id||''};
}
export const chartAgent = Object.freeze({
  id:'chart-agent', name:'عامل نمودار شاین', mode:'local',
  async generate(spec={}) {
    let value = spec;
    if (typeof spec === 'string') {
      const lines = String(spec).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).split(/\n|؛|;/).map(x=>x.trim()).filter(Boolean);
      const localRows = lines.map(line => {
        const match = line.match(/^(.{1,60}?)[\s,:،\t]+(-?\d+(?:[.,]\d+)?)\s*$/);
        return match ? { category:match[1].trim(), value:Number(match[2].replace(',','.')) } : null;
      }).filter(Boolean);
      if (localRows.length >= 2) {
        value = { chartType:'bar', meta:{title:'نمودار شاین'}, xKey:'category', series:[{dataKey:'value',label:'مقدار'}], data:localRows };
      }
    }
    if (typeof spec === 'string' && !Array.isArray(value?.data)) {
      const { llmRouter } = await import('./llmRouter.js?v=170');
      const generated = await llmRouter.generate([
        { role:'system', content:'از متن کاربر داده‌های لازم برای یک نمودار را استخراج کن. فقط JSON معتبر بده با ساختار: {"chartType":"bar|line|pie|scatter","meta":{"title":"..."},"xKey":"category","series":[{"dataKey":"value","label":"..."}],"data":[{"category":"...","value":0}]}. اگر داده عددی کافی نیست، داده نساز و JSON با data:[] برگردان.' },
        { role:'user', content:String(spec) }
      ]);
      const raw = String(generated?.text || '').trim();
      const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('هسته نمودار نتوانست دادهٔ ساخت‌یافته و معتبر استخراج کند.');
      value = JSON.parse(raw.slice(start,end+1));
    }
    const chartType=['bar','line','pie','scatter'].includes(value?.chartType)?value.chartType:'bar';
    return {type:'chart',display:true,chartType,meta:value?.meta||{title:'نمودار شاین'},xKey:value?.xKey||'category',series:Array.isArray(value?.series)?value.series:[],nameKey:value?.nameKey,valueKey:value?.valueKey,data:Array.isArray(value?.data)?value.data:[]};
  },
  status(){return {id:this.id,name:this.name,ready:true,requiresKey:false,mode:this.mode};}
});
export const videoAgent = Object.freeze({
  id:'video-agent', name:'عامل ساخت ویدئو', mode:'fal.ai',
  generate(prompt,options={}) { return falJob('video',prompt,options); },
  status(){return {id:this.id,name:this.name,ready:!!read('shayn.fal_api_key')&&!!read('shayn.fal_video_model'),requiresKey:true,provider:'fal.ai'};}
});
export const gifAgent = Object.freeze({
  id:'gif-agent', name:'عامل ساخت GIF', mode:'fal.ai',
  generate(prompt,options={}) { return falJob('gif',prompt,options); },
  status(){return {id:this.id,name:this.name,ready:!!read('shayn.fal_api_key')&&!!read('shayn.fal_gif_model'),requiresKey:true,provider:'fal.ai'};}
});
export function getMediaAgentStatus(){return [chartAgent.status(),videoAgent.status(),gifAgent.status()];}
if(typeof window!=='undefined') window.ShaynMediaAgents={chartAgent,videoAgent,gifAgent,getStatus:getMediaAgentStatus};
