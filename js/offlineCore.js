// Shayn Offline Core — local response path plus safe retrieval from learned online examples.
import { shaynOfflineLearning } from './offlineLearning.js?v=301';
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
    this.version = '1.0.0';
  }

  async respond(input) {
    const text = String(input || '').trim();
    const value = normalize(text);
    try {
      const learned = await shaynOfflineLearning.answer(text);
      if (learned?.answer) return learned.answer;
    } catch (error) { console.warn('Offline learned retrieval unavailable:', error); }

    if (/^(سلام|درود|های|هلو|hello|hi)$/.test(value)) return 'سلام! هسته آفلاین شاین فعاله و بدون موتور ابری هم می‌تونم بهت پاسخ بدم.';
    if (/^(خوبی|خوبی شاین|حالت چطوره|حالت خوبه)$/.test(value)) return 'خوبم 😊 هسته آفلاین فعاله و آماده‌ام.';
    if (/(?:کجا|لوکیشن|موقعیت)/.test(value)) return 'برای موقعیت مکانی، شاین باید از قابلیت Location دستگاه استفاده کند؛ هسته آفلاین به‌تنهایی موقعیت را حدس نمی‌زند.';
    if (/(?:ایده|پروژه)/.test(value)) return 'یک ایده: «مدیر هوشمند کارهای روزانه»؛ درخواستت را به چند مرحله تقسیم کند، وضعیت هر مرحله را ذخیره کند و اگر یک سرویس از کار افتاد، مسیر جایگزین انتخاب کند.';
    if (/(?:برنامه|برنامه ریزی|برنامه‌ریزی)/.test(value)) return 'هسته آفلاین می‌تواند درخواست را به هدف، مراحل، اولویت و وضعیت اجرا تقسیم کند. برای برنامه‌ریزی پیچیده‌تر، هسته آنلاین در صورت دسترس بودن وارد عمل می‌شود.';
    if (/(?:چی میتونی|چه کارهایی|قابلیت)/.test(value)) return 'الان دو مسیر پاسخ دارم: هسته آنلاین برای کارهای سنگین و هسته آفلاین برای پاسخ‌های محلی و ادامه کار هنگام خطای سرویس‌های ابری.';
    if (text) return 'هسته آنلاین در دسترس نبود، اما هسته آفلاین شاین فعال است. این درخواست را می‌توانم در حالت محلی بررسی کنم؛ برای پاسخ دقیق‌تر ممکن است به موتور آنلاین نیاز باشد.';
    return 'هسته آفلاین شاین فعاله.';
  }

  status() {
    return { id: this.id, name: this.name, version: this.version, available: true };
  }
}

export const shaynOfflineCore = new ShaynOfflineCore();
if (typeof window !== 'undefined') {
  window.shaynOfflineCore = {
    respond: (text) => shaynOfflineCore.respond(text),
    status: () => shaynOfflineCore.status()
  };
}
