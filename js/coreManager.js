// Shayn Core Manager — unified routing across all core types.
// This layer describes and selects the execution path without claiming an action was performed.

const normalize = (value) => String(value || '')
  .normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/\s+/g, ' ').trim();

const CORE_TYPES = Object.freeze({
  CLOUD: 'cloud',
  LOCAL: 'local',
  HYBRID: 'hybrid',
  MULTI_MODEL: 'multi-model',
  AGENT: 'agent',
  SPECIALIZED: 'specialized'
});

export class ShaynCoreManager {
  constructor() {
    this.version = '1.0.0';
    this.types = [
      { id: CORE_TYPES.CLOUD, name: 'هسته ابری', description: 'پردازش با مدل‌های آنلاین و سرویس‌های ابری.' },
      { id: CORE_TYPES.LOCAL, name: 'هسته محلی', description: 'پردازش روی دستگاه و بدون وابستگی مستقیم به ابر.' },
      { id: CORE_TYPES.HYBRID, name: 'هسته ترکیبی', description: 'تحلیل محلی و استفاده از ابر فقط در صورت نیاز.' },
      { id: CORE_TYPES.MULTI_MODEL, name: 'هسته چندمدلی', description: 'انتخاب و جابه‌جایی بین چند مدل یا ارائه‌دهنده.' },
      { id: CORE_TYPES.AGENT, name: 'هسته عامل‌محور', description: 'تقسیم هدف به مراحل و اجرای ابزارها با کنترل و تأیید.' },
      { id: CORE_TYPES.SPECIALIZED, name: 'هسته تخصصی', description: 'مسیریابی به موتورهای تخصصی مثل بینایی، صدا، مکان و جستجو.' }
    ];
  }

  list() {
    return this.types.map(item => ({ ...item }));
  }

  wantsMoreEffort(text) {
    const value = normalize(text);
    return /(?:بیشتر تلاش کن|بیشتر تلاش کن|تلاش بیشتر|دوباره تلاش کن|هرطور شده|تا آخر تلاش کن|جدی(?:تر)? تلاش کن|عمیق(?:تر)? بررسی کن|دقیق(?:تر)? بررسی کن|موشکاف(?:ی)? کن|حرفه(?:ای)? بررسی کن|از ایجنت|با ایجنت|ایجنت(?:ها)? رو|چند ایجنت|چند عامل|خودت برو دنبال|خودت پیگیری کن|ولش نکن|تسلیم نشو|راه دیگه(?:ای)? پیدا کن)/.test(value);
  }

  choose(text, { cloudAvailable = false, cloudCount = 0 } = {}) {
    const value = normalize(text);
    const specialized = /(?:عکس|تصویر|دوربین|بینایی|صدا|صوت|میکروفون|لوکیشن|موقعیت|مکان|جستجو|وب)/.test(value);
    const explicitAgent = this.wantsMoreEffort(value);
    const complex = value.length > 180 || /(?:تحلیل|بررسی|مقایسه|چرا|چگونه|از صفر|سپس|بعدش|همزمان)/.test(value);

    // Shayn itself is always the first executor. Agents are an escalation layer,
    // never the default path merely because a request is complex or actionable.
    if (explicitAgent) return { primary: CORE_TYPES.AGENT, reason: 'کاربر صریحاً تلاش بیشتر/ایجنت را درخواست کرده است.', escalated: true };
    if (specialized) return { primary: CORE_TYPES.SPECIALIZED, reason: 'ابتدا موتور تخصصی خود شاین استفاده می‌شود.', escalated: false };
    if (cloudAvailable && cloudCount > 1) return { primary: CORE_TYPES.MULTI_MODEL, reason: 'شاین خودش بین مدل‌های در دسترس انتخاب می‌کند.', escalated: false };
    if (cloudAvailable && complex) return { primary: CORE_TYPES.HYBRID, reason: 'شاین ابتدا خودش درخواست پیچیده را پردازش می‌کند.', escalated: false };
    if (cloudAvailable) return { primary: CORE_TYPES.CLOUD, reason: 'پردازش اصلی توسط خود شاین انجام می‌شود.', escalated: false };
    return { primary: CORE_TYPES.LOCAL, reason: 'پردازش اصلی توسط هسته محلی خود شاین انجام می‌شود.', escalated: false };
  }

  status() {
    return {
      version: this.version,
      cores: this.list(),
      count: this.types.length
    };
  }
}

export const shaynCoreManager = new ShaynCoreManager();

if (typeof window !== 'undefined') {
  window.shaynCoreManager = {
    list: () => shaynCoreManager.list(),
    choose: (text, options) => shaynCoreManager.choose(text, options),
    status: () => shaynCoreManager.status()
  };
}
