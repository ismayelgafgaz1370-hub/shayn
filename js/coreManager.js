// Shayn Core Manager — unified routing across all core types.
// This layer describes and selects the execution path without claiming an action was performed.

import { chooseSpecializedCore, getSpecializedCoreStatus, shaynSpecializedCores } from './shaynSpecializedCores.js?v=301';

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
    this.version = '1.2.0';
    this.types = [
      { id: CORE_TYPES.CLOUD, name: 'هسته ابری', description: 'پردازش با مدل‌های آنلاین و سرویس‌های ابری.' },
      { id: CORE_TYPES.LOCAL, name: 'هسته محلی', description: 'پردازش روی دستگاه و بدون وابستگی مستقیم به ابر.' },
      { id: CORE_TYPES.HYBRID, name: 'هسته ترکیبی', description: 'تحلیل محلی و استفاده از ابر فقط در صورت نیاز.' },
      { id: CORE_TYPES.MULTI_MODEL, name: 'هسته چندمدلی', description: 'انتخاب و جابه‌جایی بین چند مدل یا ارائه‌دهنده.' },
      { id: CORE_TYPES.AGENT, name: 'هسته عامل‌محور', description: 'تقسیم هدف به مراحل و اجرای ابزارها با کنترل و تأیید.' },
      { id: CORE_TYPES.SPECIALIZED, name: 'هسته تخصصی', description: 'مسیریابی به هسته مستقل تصویر، فیلم، چت، صدا، فایل و نمودار.' }
    ];
  }

  list() {
    return this.types.map(item => ({ ...item }));
  }

  specializedCores() {
    return getSpecializedCoreStatus();
  }

  getSpecializedCore(id) {
    return shaynSpecializedCores[id] || null;
  }

  rankProviders(providers = [], { complex = false, needsWeb = false } = {}) {
    return [...providers].map((provider, index) => {
      const quality = Number(provider.quality ?? 70);
      const speed = Number(provider.speed ?? 70);
      const stability = Number(provider.stability ?? 70);
      const cost = Number(provider.cost ?? 50);
      const web = needsWeb && provider.web ? 18 : 0;
      const reasoning = complex && provider.reasoning ? 14 : 0;
      const score = quality * 0.34 + speed * 0.20 + stability * 0.28 + (100 - cost) * 0.18 + web + reasoning;
      return { provider, score, originalIndex: index };
    }).sort((a, b) => b.score - a.score).map(item => item.provider);
  }

  executionPlan(text, { configuredProviders = [], keylessAvailable = true } = {}) {
    const value = normalize(text);
    const simple = /^(?:سلام|درود|صبح بخیر|شب بخیر|خوبی|چطوری|چه خبر|سلام عشقم|مرسی|ممنون)(?:[!！؟?.,، ]*)$/i.test(value);
    const needsWeb = /(?:آخرین|امروز|الان|قیمت|خبر|اخبار|جستجو|وب|آنلاین|جدیدترین)/.test(value);
    const complex = value.length > 180 || /(?:تحلیل|بررسی|مقایسه|چرا|چگونه|از صفر|سپس|بعدش|همزمان)/.test(value);
    const steps = [];
    if (keylessAvailable && simple) steps.push({ tier: 'keyless-local', reason: 'درخواست ساده است و بدون اینترنت پاسخ‌پذیر است.' });
    if (configuredProviders.length) steps.push({ tier: 'cloud-ranked', reason: 'هسته‌های دارای کلید بر اساس کیفیت، سرعت، پایداری و هزینه رتبه‌بندی می‌شوند.' });
    steps.push({ tier: 'local-fallback', reason: 'اگر مسیرهای بالاتر شکست بخورند، هسته محلی پاسخ می‌دهد.' });
    return { simple, complex, needsWeb, steps };
  }

  choose(text, { cloudAvailable = false, cloudCount = 0 } = {}) {
    const value = normalize(text);
    const mediaCore = chooseSpecializedCore(value);
    const mediaRequest = /(?:عکس|تصویر|فیلم|ویدئو|ویدیو|گیف|گیفت|gif|صدا|صوت|میکروفون|میکروفن|ویس|فایل|pdf|word|docx|excel|xlsx|powerpoint|pptx|csv|نمودار|چارت|chart|گراف)/i.test(value);
    const agent = /(?:انجام بده|خودت انجام|بخر|رزرو|سفارش|پرداخت|ارسال کن|باز کن|اجرا کن|روشن کن|خاموش کن|مرحله به مرحله)/.test(value);
    const complex = value.length > 180 || /(?:تحلیل|بررسی|مقایسه|چرا|چگونه|از صفر|سپس|بعدش|همزمان)/.test(value);

    if (mediaRequest) {
      return {
        primary: CORE_TYPES.SPECIALIZED,
        core: mediaCore,
        coreName: shaynSpecializedCores[mediaCore]?.name || 'هسته تخصصی',
        reason: 'درخواست مستقیماً به هسته مستقل تخصصی همان نوع محتوا واگذار می‌شود.'
      };
    }
    if (agent) return { primary: CORE_TYPES.AGENT, reason: 'درخواست ماهیت اجرایی و عامل‌محور دارد.' };
    if (cloudAvailable && cloudCount > 1) return { primary: CORE_TYPES.MULTI_MODEL, reason: 'چند موتور ابری در دسترس است.' };
    if (cloudAvailable && complex) return { primary: CORE_TYPES.HYBRID, reason: 'تحلیل محلی و پردازش ابری برای درخواست پیچیده مناسب است.' };
    if (cloudAvailable) return { primary: CORE_TYPES.CLOUD, reason: 'پردازش ابری برای این درخواست در دسترس است.' };
    return { primary: CORE_TYPES.LOCAL, reason: 'موتور ابری در دسترس نیست؛ مسیر محلی انتخاب شد.' };
  }

  status() {
    return {
      version: this.version,
      cores: this.list(),
      specializedCores: this.specializedCores(),
      count: this.types.length,
      specializedCount: 6
    };
  }
}

export const shaynCoreManager = new ShaynCoreManager();

if (typeof window !== 'undefined') {
  window.shaynCoreManager = {
    list: () => shaynCoreManager.list(),
    choose: (text, options) => shaynCoreManager.choose(text, options),
    status: () => shaynCoreManager.status(),
    specializedCores: () => shaynCoreManager.specializedCores(),
    getSpecializedCore: (id) => shaynCoreManager.getSpecializedCore(id)
  };
}
