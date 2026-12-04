// Shayn Brain — central free intelligence layer using the existing Groq key.
export class ShaynBrain {
  constructor() { this.model = 'openai/gpt-oss-20b'; }

  _apiKey() {
    return (window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key') || '').trim();
  }

  _history(history) {
    return (Array.isArray(history) ? history : [])
      .filter(x => x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string')
      .slice(-20)
      .map(x => ({ role:x.role, content:x.content.slice(0,4000) }));
  }

  _fallback(text,history=[]) {
    const normalize=value=>String(value||'').toLowerCase()
      .replace(/ي/g,'ی').replace(/ك/g,'ک')
      .replace(/[\u200c\u200f\u202a-\u202e]/g,' ')
      .replace(/[؟?!،؛,:.]/g,' ').replace(/\s+/g,' ')
      .replace(/موقیعت/g,'موقعیت').replace(/لوکیش/g,'لوکیشن')
      .trim();
    const t=normalize(text);
    const previous=Array.isArray(history)?history.filter(x=>x?.role==='user').slice(-3).map(x=>normalize(x.content)).join(' '):'';
    const full=previous+' '+t;
    if (/(تماس|مکالمه|صحبت|بیا|بیای).*?(تصویری|ویدیویی|دوربین)|(?:تصویری|ویدیویی).*(?:بیا|صحبت|تماس|مکالمه)|video call|video chat/i.test(t))
      return {intent:'video_call',confidence:.99,tool:'video_call',needs_clarification:false,reply:''};
    if (/(عکس|تصویر|پوستر|لوگو|آواتار).*(بساز|تولید|ایجاد|درست)|(?:بساز|تولید|ایجاد|درست).*(عکس|تصویر|پوستر|لوگو|آواتار)/i.test(t))
      return {intent:'image_generation',confidence:.98,tool:'ImageGeneration',needs_clarification:false,reply:''};
    if (/(این عکس|این تصویر|عکس رو بررسی|تصویر رو بررسی|چی توی عکس|داخل تصویر چیه)/i.test(t))
      return {intent:'vision',confidence:.96,tool:'Vision',needs_clarification:false,reply:''};
    if (/(موقعیت|لوکیشن|کجایم|کجا هستم|کجایم|مکان من|من کجام|الان کجام|مختصات من|gps من|موقیعت|لوکیش|where am i|my location)/i.test(t))
      return {intent:'location',confidence:.99,tool:'Location',needs_clarification:false,reply:''};
    if (/(نقشه|مسیریابی|مسیر تا|مسیر به|نزدیک من|اطراف من|روی نقشه|directions)/i.test(t))
      return {intent:'web_search',confidence:.9,tool:'Action',needs_clarification:false,reply:''};
    if (/(مکالمه صوتی زنده|گفتگوی زنده صوتی|صحبت صوتی زنده)/i.test(t))
      return {intent:'voice',confidence:.97,tool:'Voice',needs_clarification:false,reply:''};
    if (/(ترجمه|ترجم|translate)/i.test(t)) return {intent:'translation',confidence:.96,tool:'Translation',needs_clarification:false,reply:''};
    if (/(بنویس|نویس|بازنویسی|اصلاح کن|متن|write|rewrite)/i.test(t)) return {intent:'writing',confidence:.93,tool:'Writing',needs_clarification:false,reply:''};
    if (/(جستجو|جست‌وجو|سرچ|اینترنت|وب|خبر|اخبار|قیمت|نرخ|آخرین|به ?روز|پیدا کن|بررسی کن|چک کن|search|latest|news|price|find|look up)/i.test(t))
      return {intent:'web_search',confidence:.9,tool:'Action',needs_clarification:false,reply:''};
    if (/(بخر|بخرش|خرید|رزرو|سفارش|ثبت کن|انجام بده|انجامش بده|مقایسه کن|درستش کن|پیداش کن|برام انجام بده|برام پیدا کن|همونو|همون رو|همان را|book|buy|order|reserve|do it|find it)/i.test(t)
      || /(?:بخرش|رزروش کن|همونو انجام بده|همون رو بخر)/i.test(full))
      return {intent:'action',confidence:.91,tool:'Action',needs_clarification:false,reply:''};
    if (/(صدا|بخون|با صدای|تلفظ)/i.test(t)) return {intent:'voice',confidence:.86,tool:'Voice',needs_clarification:false,reply:''};
    return {intent:'chat',confidence:.65,tool:'Chat',needs_clarification:false,reply:''};
  }

  async decide({text='',history=[]}={}) {
    const key=this._apiKey();
    if(!key) return this._fallback(text,history);

    const system = `تو مغز مرکزی شاین هستی. منظور واقعی کاربر را از متن و تاریخچه بفهم و فقط JSON معتبر برگردان.
ساختار: {"intent":"chat|video_call|image_generation|vision|web_search|action|translation|writing|voice|file|location","confidence":0.0,"tool":"Chat|Action|ImageGeneration|Vision|Translation|Writing|Voice|TXT|Location|video_call","needs_clarification":false,"reply":""}
قواعد:
«می‌تونی بیای تصویری؟»، «بیا تصویری»، «می‌خوام تصویری باهات صحبت کنم»، «با دوربین بیا» یعنی video_call، نه ساخت تصویر.
«عکس بساز»، «تصویر تولید کن» یعنی image_generation.
«این عکس رو بررسی کن» همراه تصویر یعنی vision.
«صحبت صوتی» یا درخواست مکالمه صوتی یعنی voice.
جستجو، سرچ، پیدا کردن اطلاعات، قیمت، خبر و اطلاعات تازه اینترنتی یعنی web_search.
درخواست‌های مکان و موقعیت مثل «مکان من کجاست؟»، «کجایم؟»، «من الان کجا هستم؟»، «لوکیشنم رو پیدا کن» یعنی location.
عبارت‌های محاوره‌ای، کوتاه، غلط‌املایی و بدون کلمات کلیدی را از معنی و هدف جمله بفهم؛ فقط به تطابق دقیق کلمات وابسته نباش.
خرید، رزرو، سفارش، مقایسه یا انجام کار واقعی یعنی action.
گفت‌وگوی عادی یعنی chat.
از تاریخچه برای «بخرش»، «همونو»، «این» و ادامه مأموریت استفاده کن. هرگز ادعا نکن کاری انجام شده.
برای chat مقدار reply را خالی بگذار.`;

    try {
      const response=await fetch('https://api.groq.com/openai/v1/chat/completions',{
        method:'POST',
        headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({
          model:this.model,temperature:.1,max_tokens:300,response_format:{type:'json_object'},
          messages:[{role:'system',content:system},...this._history(history),{role:'user',content:String(text).slice(0,4000)}]
        })
      });
      if(!response.ok) throw new Error('Brain HTTP '+response.status);
      const data=await response.json();
      const parsed=JSON.parse(data?.choices?.[0]?.message?.content||'{}');
      const allowed=['chat','video_call','image_generation','vision','web_search','action','translation','writing','voice','file','location'];
      if(!allowed.includes(parsed.intent)) throw new Error('Invalid brain intent');
      return {
        intent:parsed.intent, confidence:Number(parsed.confidence)||0,
        tool:parsed.tool||(parsed.intent==='chat'?'Chat':'Action'),
        needs_clarification:Boolean(parsed.needs_clarification),
        reply:typeof parsed.reply==='string'?parsed.reply:''
      };
    } catch(error) {
      console.warn('[Shayn Brain] fallback:',error);
      return this._fallback(text,history);
    }
  }
}
export const shaynBrain=new ShaynBrain();
