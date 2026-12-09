// Shayn Offline Core — local response path plus safe retrieval from learned online examples.
import { shaynOfflineLearning } from './offlineLearning.js?v=301';
import { memoryManager } from './memoryManager.js?v=222';
// Local-first, deterministic, and dependency-light. It never claims external actions happened.

const normalize = (value) => String(value || '')
  .normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/\s+/g, ' ').trim();

export class ShaynOfflineCore {
  constructor() {
    this.id = 'offline';
    this.name = 'هسته آفلاین شاین';
    this.version = '1.1.0';
    this.context = [];
  }

  async canAnswer(input) {
    const text = String(input || '').trim();
    const value = normalize(text);
    if (!text) return true;
    try {
      const learned = await shaynOfflineLearning.answer(text);
      if (learned?.answer) return true;
    } catch (_) {}
    return /^(سلام|درود|های|هلو|hello|hi|خوبی|خوبی شاین|حالت چطوره|حالت خوبه|مرسی|ممنون|چه خبر|خداحافظ|اسم من|اسمم|یادت هست|یادت میاد|چی میتونی|چه کارهایی|قابلیت)/.test(value)
      || /(?:\+|\-|\*|×|÷|ضرب|جمع|تفریق|منهای|تقسیم|چند میشه|حساب کن)/.test(value)
      || /(?:ساعت|تاریخ|امروز|فردا|دیروز)/.test(value)
      || /(?:کجا|لوکیشن|موقعیت|ایده|پروژه|برنامه.?ریزی)/.test(value);
  }

  async respond(input) {
    const text = String(input || '').trim();
    const value = normalize(text);
    let answer = '';
    try {
      const learned = await shaynOfflineLearning.answer(text);
      if (learned?.answer) answer = learned.answer;
    } catch (error) { console.warn('Offline learned retrieval unavailable:', error); }

    const remember = (reply) => {
      const clean = String(reply || '').trim();
      if (clean) {
        this.context = [...this.context, { user: text, assistant: clean }].slice(-8);
      }
      return clean;
    };

    // Deterministic local arithmetic: no cloud model is needed.
    const faDigits = s => String(s).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/,/g,'');
    const arithmetic = value.replace(/,/g,'').match(/(?:حساب کن\s*)?(-?[0-9]+(?:\.[0-9]+)?)\s*(\+|\-|\*|×|÷|\/)\s*(-?[0-9]+(?:\.[0-9]+)?)/);
    if (arithmetic) {
      const a=Number(faDigits(arithmetic[1])), b=Number(faDigits(arithmetic[3])), op=arithmetic[2];
      const result=op==='+'?a+b:op==='-'?a-b:op==='*'||op==='×'?a*b:b===0?'تقسیم بر صفر ممکن نیست.':a/b;
      if (typeof result === 'string') return remember(result);
      return remember('نتیجه: '+Number(result.toFixed(10)).toLocaleString('fa-IR'));
    }

    if (answer) return remember(answer);
    if (/^(سلام|درود|های|هلو|hello|hi)$/.test(value)) return remember('سلام! خود شاین اینجاست 😊 بگو چه کاری برات انجام بدم.');
    if (/^(خوبی|خوبی شاین|حالت چطوره|حالت خوبه)$/.test(value)) return remember('خوبم 😊 آماده‌ام؛ بگو از کجا شروع کنیم.');
    if (/(?:مرسی|ممنون)/.test(value)) return remember('خواهش می‌کنم ❤️');
    if (/(?:ساعت|تاریخ|امروز|فردا|دیروز)/.test(value)) {
      const now=new Date();
      return remember('الان '+now.toLocaleString('fa-IR',{dateStyle:'full',timeStyle:'short'})+' است.');
    }
    if (/(?:اسم من|اسمم)/.test(value)) {
      const match=text.match(/(?:اسم من|اسمم)\s+(?:است\s+)?(.+)/i);
      if(match?.[1]) {
        const name=match[1].trim().replace(/[.!؟?]+$/,'');
        await memoryManager.saveMemory('user_name', name, 'personal_knowledge', 'user', 10).catch(()=>{});
        return remember('باشه، اسمت '+name+' است؛ در حافظه شاین ثبتش کردم.');
      }
      try {
        const result=await memoryManager.searchMemory('user_name',null,null,3);
        const item=(result.results||[]).find(x=>x.key==='user_name');
        if(item?.value) return remember('اسمت '+String(item.value)+' است.');
      } catch (_) {}
      return remember('اگر اسمت را بگی، در حافظه شاین ثبتش می‌کنم.');
    }
    if (/(?:یادت هست|یادت میاد)/.test(value)) {
      try {
        const result=await memoryManager.searchMemory(text,null,null,5);
        const item=(result.results||[])[0];
        if(item?.value) return remember('بله، این مورد را از حافظه دارم: '+String(item.value).slice(0,300));
      } catch (_) {}
      return remember(this.context.length ? 'بله؛ از همین گفت‌وگوی محلی این زمینه را دارم: '+this.context.at(-1).user : 'از این گفت‌وگوی محلی هنوز زمینه‌ای ذخیره نشده است.');
    }
    if (/(?:کجا|لوکیشن|موقعیت)/.test(value)) return remember('برای موقعیت مکانی، شاین باید از قابلیت Location دستگاه استفاده کند؛ هسته محلی به‌تنهایی موقعیت را حدس نمی‌زند.');
    if (/(?:ایده|پروژه)/.test(value)) return remember('یک ایده: «مدیر هوشمند کارهای روزانه»؛ درخواست را به هدف، چند مرحله، اولویت و وضعیت اجرا تقسیم می‌کند و برای خرابی سرویس‌ها مسیر جایگزین دارد.');
    if (/(?:برنامه|برنامه ریزی|برنامه‌ریزی)/.test(value)) return remember('درخواست را می‌توانم محلی به هدف، مراحل، اولویت و وضعیت اجرا تبدیل کنم؛ برای اطلاعات بیرونی یا دانش گسترده‌تر فقط در صورت نیاز موتور آنلاین را صدا می‌زنم.');
    if (/(?:چی میتونی|چه کارهایی|قابلیت)/.test(value)) return remember('اول خود شاین تلاش می‌کند؛ گفت‌وگو، حافظه محلی، محاسبات و تصمیم‌گیری‌های ساده را خودش انجام می‌دهد و فقط وقتی توان محلی کافی نباشد سراغ موتور آنلاین می‌رود.');
    return remember('برای این درخواست به دانش یا پردازش بیشتری نیاز دارم؛ می‌توانم آن را به موتور آنلاین بسپارم.');
  }

  status() {
    return { id: this.id, name: this.name, version: this.version, available: true, mode: 'core-first', contextSize: this.context.length };
  }
  }
}

export const shaynOfflineCore = new ShaynOfflineCore();
if (typeof window !== 'undefined') {
  window.shaynOfflineCore = {
    respond: (text) => shaynOfflineCore.respond(text),
    canAnswer: (text) => shaynOfflineCore.canAnswer(text),
    status: () => shaynOfflineCore.status()
  };
}
