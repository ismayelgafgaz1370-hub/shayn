// Shayn Core Manager — unified routing across all core types.
// This layer selects the execution path without claiming an action was performed.

import { chooseSpecializedCore, getSpecializedCoreStatus, shaynSpecializedCores } from './shaynSpecializedCores.js?v=258';
import { shaynReasoningCore } from './shaynReasoningCore.js?v=5';

const normalize = (value) => String(value ?? '')
  .normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/\s+/g, ' ').trim();

const CORE_TYPES = Object.freeze({ CLOUD: 'cloud', LOCAL: 'local', HYBRID: 'hybrid', MULTI_MODEL: 'multi-model', AGENT: 'agent', SPECIALIZED: 'specialized' });
const WEB_PATTERN = /(?:آخرین|امروز|الان|قیمت|خبر|اخبار|جستجو|وب|آنلاین|جدیدترین|منبع|لینک)/;
const COMPLEX_PATTERN = /(?:تحلیل|بررسی|مقایسه|چرا|چگونه|از صفر|سپس|بعدش|همزمان)/;
const MEDIA_PATTERN = /(?:عکس|تصویر|فیلم|ویدئو|ویدیو|صدا|صوت|میکروفون|میکروفن|ویس|فایل|pdf|word|docx|excel|xlsx|powerpoint|pptx|csv|نمودار|چارت|chart|گراف)/i;
const AGENT_PATTERN = /(?:ایجنت|عامل|agent|از ایجنت استفاده کن|به ایجنت بده)/i;

export class ShaynCoreManager {
  constructor() {
    this.version = '1.4.0';
    this.reasoning = shaynReasoningCore;
    this.types = [
      { id: CORE_TYPES.CLOUD, name: 'هسته ابری', description: 'پردازش با مدل‌های آنلاین و سرویس‌های ابری.' },
      { id: CORE_TYPES.LOCAL, name: 'هسته محلی', description: 'پردازش روی دستگاه و بدون وابستگی مستقیم به ابر.' },
      { id: CORE_TYPES.HYBRID, name: 'هسته ترکیبی', description: 'تحلیل محلی و استفاده از ابر فقط در صورت نیاز.' },
      { id: CORE_TYPES.MULTI_MODEL, name: 'هسته چندمدلی', description: 'انتخاب و جابه‌جایی بین چند مدل یا ارائه‌دهنده.' },
      { id: CORE_TYPES.AGENT, name: 'هسته عامل‌محور', description: 'تقسیم هدف به مراحل و اجرای ابزارها با کنترل و تأیید.' },
      { id: CORE_TYPES.SPECIALIZED, name: 'هسته تخصصی', description: 'مسیریابی به هسته مستقل تصویر، فیلم، چت، صدا، فایل و نمودار.' }
    ];
  }
  list() { return this.types.map(item => ({ ...item })); }
  specializedCores() { return getSpecializedCoreStatus(); }
  reasoningStatus() { return this.reasoning.status(); }
  isReasoningTask(text) { return this.reasoning.isReasoningTask(text); }
  getSpecializedCore(id) { return shaynSpecializedCores[id] || null; }
  isValidCoreType(id) { return this.types.some(item => item.id === id); }

  rankProviders(providers = [], { complex = false, needsWeb = false } = {}) {
    const safeProviders = Array.isArray(providers) ? providers : [];
    return safeProviders.map((provider, index) => {
      const quality = Number.isFinite(Number(provider?.quality)) ? Number(provider.quality) : 70;
      const speed = Number.isFinite(Number(provider?.speed)) ? Number(provider.speed) : 70;
      const stability = Number.isFinite(Number(provider?.stability)) ? Number(provider.stability) : 70;
      const cost = Number.isFinite(Number(provider?.cost)) ? Number(provider.cost) : 50;
      const web = needsWeb && provider?.web ? 18 : 0;
      const reasoning = complex && provider?.reasoning ? 14 : 0;
      const score = quality * 0.34 + speed * 0.20 + stability * 0.28 + (100 - cost) * 0.18 + web + reasoning;
      return { provider, score, originalIndex: index };
    }).sort((a, b) => b.score - a.score || a.originalIndex - b.originalIndex).map(item => item.provider);
  }

  executionPlan(text, { configuredProviders = [], keylessAvailable = true, cloudAvailable = false, cloudCount = 0 } = {}) {
    const value = normalize(text);
    const providers = Array.isArray(configuredProviders) ? configuredProviders : [];
    const simple = /^(?:سلام|درود|صبح بخیر|شب بخیر|خوبی|چطوری|چه خبر|سلام عشقم|مرسی|ممنون)(?:[!！؟?.,، ]*)$/i.test(value);
    const needsWeb = WEB_PATTERN.test(value);
    const needsReasoning = this.reasoning.isReasoningTask(value);
    const complex = value.length > 180 || COMPLEX_PATTERN.test(value);
    const reasoningTask = this.reasoning.isReasoningTask(value);
    const countingTask = this.reasoning.solveCountingTask(value);
    const selection = this.choose(value, { cloudAvailable, cloudCount });
    const steps = [];
    if (needsReasoning) steps.push({ tier: 'reasoning-core', reason: 'هسته استدلال شاین قبل از پاسخ، منطق گزاره‌ای، زنجیره استدلال، بررسی حالت‌ها، قیود و شمارش قطعی را اعمال می‌کند.', structuredResult: countingTask });
    if (selection.primary === CORE_TYPES.SPECIALIZED) steps.push({ tier: 'specialized-core', core: selection.core, reason: 'ابتدا هسته تخصصی خود شاین اجرا می‌شود.' });
    else steps.push({ tier: 'local-core', reason: 'هسته محلی شاین همیشه اولین مسیر اجرای درخواست عادی است.' });
    if (needsWeb) steps.push({ tier: 'local-web', reason: 'درخواست داده زنده است؛ ابتدا مسیر جستجوی داخلی شاین امتحان می‌شود.' });
    if (providers.length) steps.push({ tier: 'cloud-ranked', reason: 'فقط در صورت نیاز یا ناتوانی مسیر داخلی، موتورهای دارای کلید رتبه‌بندی می‌شوند.' });
    if (selection.agentFallback) steps.push({ tier: 'agent-fallback', reason: 'ایجنت فقط پس از ناتوانی هسته شاین و برای کار پیچیده فعال می‌شود.' });
    steps.push({ tier: 'local-fallback', reason: 'در صورت شکست مسیرهای بالاتر، پاسخ محلی امن باقی می‌ماند.' });
    return { simple, complex, needsWeb, needsReasoning, countingTask, selected: selection, steps, configuredProviderCount: providers.length };
  }

  choose(text, { cloudAvailable = false, cloudCount = 0 } = {}) {
    const value = normalize(text);
    const mediaCore = chooseSpecializedCore(value);
    const mediaRequest = MEDIA_PATTERN.test(value);
    const explicitAgent = AGENT_PATTERN.test(value);
    const veryHard = value.length > 500 && /(?:همزمان|چند مرحله|چند کار|زنجیره|پیچیده|سخت|از صفر تا صد)/.test(value) && /(?:بعدش|سپس|و بعد|همزمان|مرحله)/.test(value);
    const complex = value.length > 180 || COMPLEX_PATTERN.test(value);
    const reasoningTask = this.reasoning.isReasoningTask(value);
    if (reasoningTask && !explicitAgent) {
      return { primary: CORE_TYPES.LOCAL, useAgent: false, agentFallback: veryHard, complex, reasoning: true, cloudAvailable: Boolean(cloudAvailable), cloudCount: Number(cloudCount) || 0, reason: 'مسیر استدلال داخلی شاین فعال است: گزاره‌ها، زنجیره استنتاج، حالت‌های ممکن، قیود و سازگاری پیش از پاسخ بررسی می‌شوند.' };
    }
    if (explicitAgent) return { primary: CORE_TYPES.AGENT, useAgent: true, agentFallback: false, reason: 'کاربر صریحاً ایجنت را خواسته است.' };
    if (mediaRequest) {
      const core = shaynSpecializedCores[mediaCore] ? mediaCore : 'chat';
      return { primary: CORE_TYPES.SPECIALIZED, core, coreName: shaynSpecializedCores[core]?.name || 'هسته تخصصی', useAgent: false, agentFallback: veryHard, complex, cloudAvailable: Boolean(cloudAvailable), cloudCount: Number(cloudCount) || 0, reason: 'ابتدا هسته تخصصی خود شاین اجرا می‌شود؛ ایجنت فقط در صورت ناتوانی مسیر داخلی و پیچیدگی بالا مجاز است.' };
    }
    return { primary: CORE_TYPES.LOCAL, useAgent: false, agentFallback: veryHard, complex, cloudAvailable: Boolean(cloudAvailable), cloudCount: Number(cloudCount) || 0, reason: veryHard ? 'هسته محلی شاین ابتدا تلاش می‌کند؛ برای کار بسیار پیچیده، ایجنت فقط مسیر پشتیبان است.' : 'سیاست Core-First: هسته خود شاین اولویت دارد؛ ایجنت فقط برای درخواست صریح یا پس از ناتوانی مسیر داخلی فعال می‌شود.' };
  }

  status() {
    const specialized = this.specializedCores();
    return { version: this.version, reasoning: this.reasoning.status(), cores: this.list(), specializedCores: specialized, count: this.types.length, specializedCount: specialized.length };
  }
}

export const shaynCoreManager = new ShaynCoreManager();

if (typeof window !== 'undefined') {
  window.shaynCoreManager = {
    list: () => shaynCoreManager.list(),
    choose: (text, options) => shaynCoreManager.choose(text, options),
    executionPlan: (text, options) => shaynCoreManager.executionPlan(text, options),
    status: () => shaynCoreManager.status(),
    specializedCores: () => shaynCoreManager.specializedCores(),
    reasoningStatus: () => shaynCoreManager.reasoningStatus(),
    isReasoningTask: (text) => shaynCoreManager.isReasoningTask(text),
    getSpecializedCore: (id) => shaynCoreManager.getSpecializedCore(id),
    isValidCoreType: (id) => shaynCoreManager.isValidCoreType(id)
  };
}
