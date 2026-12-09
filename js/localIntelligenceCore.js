// Shayn Hybrid Intelligence Core
// Local-first cognition and cloud escalation. This module plans and routes;
// it never claims that an external action happened unless an executor verifies it.
import { memoryManager } from './memoryManager.js?v=158';
import { learningEngine } from './learningEngine.js?v=158';

const normalize = (value) => String(value || '')
  .normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/\s+/g, ' ').trim();

const EXECUTION_SEMANTICS = [
  { intent: 'finance', operation: /(?:بخر|خرید|خریداری کن|بفروش|فروش|پرداخت|واریز|انتقال)/, target: /(?:تتر|usdt|دلار|usd|یورو|eur|پوند|gbp|بیت\s*کوین|btc|اتریوم|eth|ارز)/ },
  { intent: 'travel', operation: /(?:بگیر|رزرو|ثبت|درخواست|سفارش)/, target: /(?:اسنپ|تاکسی|اوبر|uber|snapp|پرواز|بلیط|بلیت|هتل)/ },
  { intent: 'communication', operation: /(?:پیام بده|ارسال کن|ایمیل بزن|تماس بگیر|منتشر کن)/, target: /.+/ },
  { intent: 'device_control', operation: /(?:باز کن|اجرا کن|روشن کن|خاموش کن|فعال کن|غیرفعال کن)/, target: /.+/ }
];

function extractExecutionSemantics(text) {
  const value = normalize(text);
  for (const rule of EXECUTION_SEMANTICS) {
    if (rule.operation.test(value) && rule.target.test(value)) {
      let target = '';
      if (rule.intent === 'finance') {
        if (/(?:تتر|usdt)/.test(value)) target = 'usdt';
        else if (/(?:دلار|usd)/.test(value)) target = 'usd';
        else if (/(?:یورو|eur)/.test(value)) target = 'eur';
        else if (/(?:پوند|gbp)/.test(value)) target = 'gbp';
        else if (/(?:بیت\s*کوین|btc)/.test(value)) target = 'btc';
        else if (/(?:اتریوم|eth)/.test(value)) target = 'eth';
        else target = 'currency';
      } else if (rule.intent === 'travel') {
        target = /(?:اسنپ|تاکسی|اوبر|uber|snapp)/.test(value) ? 'ride' : 'travel';
      } else {
        target = value;
      }
      return {
        intent: rule.intent,
        operation: rule.intent === 'finance' && /(?:بفروش|فروش)/.test(value) ? 'sell' : 'execute',
        target,
        isExecutable: true,
        requiresApproval: true
      };
    }
  }
  return { intent: null, operation: null, target: null, isExecutable: false, requiresApproval: false };
}

const INTENT_PATTERNS = [
  ['device_control', /(?:باز کن|بازش کن|اجرا کن|برنامه|تنظیمات گوشی|بلوتوث|وای.?فای|چراغ قوه)/],
  ['transaction', /(?:بخر|خرید|پرداخت|واریز|انتقال وجه|فروش|رزرو کن|سفارش بده|ثبت نام کن)/],
  ['communication', /(?:پیام بده|ارسال کن|ایمیل بزن|تماس بگیر|منتشر کن|پست کن)/],
  ['research', /(?:تحقیق|بررسی کن|مقایسه کن|پیدا کن|جستجو کن|جست.?وجو کن|آخرین|امروز|قیمت|نرخ)/],
  ['planning', /(?:برنامه.?ریزی|برنامه بچین|مرحله به مرحله|مراحل|از صفر|پروژه|طراحی کن|بساز)/],
  ['creative', /(?:بنویس|ایده بده|طراحی|شعر|داستان|متن|سناریو|تصویر)/]
];

const HIGH_RISK = /(?:بخر|خرید|پرداخت|واریز|انتقال وجه|فروش|رزرو نهایی|سفارش نهایی|حذف کن|پاک کن|ارسال پیام|ایمیل بزن|منتشر کن|پست کن|ثبت نام نهایی)/;
const COMPLEX = /(?:و بعد|سپس|همزمان|مرحله به مرحله|از صفر تا صد|خودت انجام بده|تا وقتی|اگر .* نشد|اول .* بعد)/;

export class ShaynHybridIntelligence {
  constructor() {
    this.version = '1.2.0';
    this.lastDecision = null;
    this.ready = memoryManager.ready.then(() => ({ ready: true, memoryBackend: memoryManager.backend }));
  }

  classify(text) {
    const value = normalize(text);
    for (const [intent, pattern] of INTENT_PATTERNS) {
      if (pattern.test(value)) return intent;
    }
    if (/^(سلام|درود|خوبی|چه خبر|ممنون|مرسی|خداحافظ)/.test(value)) return 'conversation';
    return 'general';
  }

  assessRisk(text, intent = this.classify(text)) {
    const value = normalize(text);
    if (HIGH_RISK.test(value) || intent === 'transaction') {
      return { level: 'high', requiresApproval: true, reason: 'عملیات مالی یا اقدام بیرونیِ حساس' };
    }
    if (intent === 'communication' || intent === 'device_control') {
      return { level: 'medium', requiresApproval: intent === 'communication', reason: 'تعامل با برنامه یا سرویس بیرونی' };
    }
    return { level: 'low', requiresApproval: false, reason: 'پردازش اطلاعاتی یا محلی' };
  }

  buildPlan(text, intent, risk) {
    const value = String(text || '').trim();
    const parts = value.split(/\s*(?:؛|\n| سپس | بعدش | و بعد | بعد از آن | همچنین )\s*/).filter(Boolean);
    const isComplex = parts.length > 1 || COMPLEX.test(normalize(value)) || value.length > 180;
    if (!isComplex) return [];
    const steps = parts.length > 1 ? parts.slice(0, 8) : [
      'فهم دقیق هدف و محدودیت‌های درخواست',
      'جمع‌آوری اطلاعات و بررسی ابزارهای واقعاً در دسترس',
      'انتخاب مسیر اجرا و مشخص‌کردن وابستگی‌ها',
      risk.requiresApproval ? 'گرفتن تأیید صریح کاربر پیش از اقدام حساس' : 'اجرای مرحله‌های مجاز',
      'بررسی نتیجه و گزارش صادقانه وضعیت'
    ];
    return steps.map((description, index) => ({
      id: 'step_' + (index + 1),
      description: description.trim(),
      status: 'planned',
      order: index + 1
    }));
  }

  async retrieveRelevantMemory(text, limit = 6) {
    await this.ready;
    try {
      const result = await memoryManager.searchMemory(text, null, null, Math.max(1, Math.min(12, limit)));
      return (result.results || [])
        .filter(item => ['personal_knowledge', 'learning_correction', 'fact', 'preference', 'goal'].includes(item.type))
        .slice(0, limit)
        .map(item => ({
          type: item.type,
          key: String(item.key || '').slice(0, 120),
          value: typeof item.value === 'string'
            ? item.value.slice(0, 500)
            : JSON.stringify(item.value).slice(0, 500)
        }));
    } catch (error) {
      console.warn('Shayn local memory retrieval failed:', error?.message || error);
      return [];
    }
  }

  async analyze(text) {
    await this.ready;
    const normalizedText = normalize(text);
    const semantics = extractExecutionSemantics(text);
    const intent = semantics.intent || this.classify(text);
    const risk = this.assessRisk(text, intent);
    const plan = this.buildPlan(text, intent, risk);
    const isConversation = intent === 'conversation';
    const needsWeb = !isConversation && (
      intent === 'research' ||
      /(?:آخرین|امروز|الان|لحظه.?ای|جدیدترین|خبر|اخبار|قیمت|نرخ|وضعیت فعلی|در حال حاضر|این هفته|این ماه|جستجو|جست.?وجو|روی وب|اینترنت)/.test(normalizedText) ||
      /(?:پیدا کن|بررسی کن|مقایسه کن|منبع|منابع|اطلاعات به.?روز|اطلاعات تازه)/.test(normalizedText)
    );
    const needsCloud = !isConversation && (
      ['general', 'research', 'creative'].includes(intent) ||
      plan.length > 0 ||
      needsWeb ||
      /(?:چرا|چگونه|توضیح بده|تحلیل کن|بهترین راه|اطلاعات دقیق)/.test(normalizedText)
    );
    const route = isConversation && !needsWeb ? 'local_first' : (needsWeb ? 'online_research' : (needsCloud ? 'hybrid' : 'local_first_cloud_fallback'));
    const decision = {
      version: this.version,
      intent,
      normalizedText,
      route,
      cloudRecommended: needsCloud,
      webRecommended: needsWeb,
      localAnalysis: true,
      commandSemantics: semantics,
      risk,
      plan,
      secondCoreInstruction: 'منظور کاربر را از متن اصلی استخراج کن؛ پاسخ را بر اساس نیت ساختاریافته تولید کن و اگر داده زنده لازم است فقط از نتایج جست‌وجوی ارائه‌شده استفاده کن.',
      createdAt: new Date().toISOString()
    };
    this.lastDecision = decision;
    return decision;
  }

  async buildContext(text, decision = this.lastDecision) {
    const memories = await this.retrieveRelevantMemory(text, 6);
    const compact = {
      decision: decision ? {
        intent: decision.intent,
        normalizedText: decision.normalizedText,
        route: decision.route,
        webRecommended: decision.webRecommended,
        risk: decision.risk,
        plan: decision.plan
      } : null,
      relevantLocalMemory: memories
    };
    return 'تحلیل مغز محلی شاین (این بخش راهنمای تصمیم‌گیری است، نه مدرک اجرای عملیات):\n' +
      JSON.stringify(compact, null, 2) +
      '\nقواعد: برای اقدام مالی، ارسال، حذف، رزرو یا هر اثر بیرونی، پیش از مرحله نهایی تأیید صریح کاربر را بگیر. ابزار واقعی و نتیجه قابل‌بررسی را از برنامه‌ریزی یا شبیه‌سازی جدا کن. اگر اینترنت یا ابزار در دسترس نیست، شفاف بگو. برنامه را مرحله‌ای دنبال کن و پس از هر اقدام نتیجه را راستی‌آزمایی کن.';
  }

  async recordOutcome(decision, outcome = {}) {
    if (!decision) return { success: false, error: 'decision_required' };
    try {
      return await learningEngine.registerOutcome({
        intent: decision.intent,
        success: !!outcome.success,
        attempts: outcome.attempts || 1,
        durationMs: outcome.durationMs || 0,
        fallbackUsed: !!outcome.fallbackUsed,
        errorCategory: outcome.errorCategory || ''
      });
    } catch (error) {
      return { success: false, error: error?.message || String(error) };
    }
  }

  getStatus() {
    return {
      version: this.version,
      mode: 'online-capable core + cloud-assisted',
      lastDecision: this.lastDecision,
      memoryBackend: memoryManager.backend
    };
  }
}

export const localIntelligenceCore = new ShaynHybridIntelligence();
if (typeof window !== 'undefined') {
  window.shaynIntelligence = {
    analyze: (text) => localIntelligenceCore.analyze(text),
    status: () => localIntelligenceCore.getStatus()
  };
}
