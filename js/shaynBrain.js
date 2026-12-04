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

  _fallback(text) {
    const t=String(text||'').toLowerCase().trim();
    if (/(تماس|مکالمه|صحبت|بیا|بیای).*?(تصویری|ویدیویی|دوربین)|(?:تصویری|ویدیویی).*(?:بیا|صحبت|تماس|مکالمه)|video call|video chat/i.test(t))
      return {intent:'video_call',confidence:.98,tool:'video_call',needs_clarification:false,reply:''};
    if (/(عکس|تصویر|پوستر|لوگو|آواتار).*(بساز|تولید|ایجاد|درست)|(?:بساز|تولید|ایجاد|درست).*(عکس|تصویر|پوستر|لوگو|آواتار)/i.test(t))
      return {intent:'image_generation',confidence:.95,tool:'ImageGeneration',needs_clarification:false,reply:''};
    if (/(جستجو|سرچ|اینترنت|وب|خبر|قیمت|نرخ|آخرین|پیدا کن|search|latest|news|price|find)/i.test(t))
      return {intent:'web_search',confidence:.85,tool:'Action',needs_clarification:false,reply:''};
    if (/(بخر|خرید|رزرو|سفارش|ثبت کن|انجام بده|مقایسه کن|book|buy|order|reserve)/i.test(t))
      return {intent:'action',confidence:.85,tool:'Action',needs_clarification:false,reply:''};
    return {intent:'chat',confidence:.5,tool:'Chat',needs_clarification:false,reply:''};
  }

  async decide({text='',history=[]}={}) {
    const key=this._apiKey();
    if(!key) return this._fallback(text);

    const system = `تو مغز مرکزی شاین هستی. منظور واقعی کاربر را از متن و تاریخچه بفهم و فقط JSON معتبر برگردان.
ساختار: {"intent":"chat|video_call|image_generation|vision|web_search|action|translation|writing|voice|file|location","confidence":0.0,"tool":"Chat|Action|ImageGeneration|Vision|Translation|Writing|Voice|TXT|Location|video_call","needs_clarification":false,"reply":""}
قواعد:
«می‌تونی بیای تصویری؟»، «بیا تصویری»، «می‌خوام تصویری باهات صحبت کنم»، «با دوربین بیا» یعنی video_call، نه ساخت تصویر.
«عکس بساز»، «تصویر تولید کن» یعنی image_generation.
«این عکس رو بررسی کن» همراه تصویر یعنی vision.
«صحبت صوتی» یا درخواست مکالمه صوتی یعنی voice.
قیمت، خبر و اطلاعات تازه اینترنتی یعنی web_search.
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
      return this._fallback(text);
    }
  }
}
export const shaynBrain=new ShaynBrain();
