// Shayn Cognitive Orchestrator v283
// Retrieval, reasoning-plan selection, answer quality gating, and benchmark hooks.
// It does not expose private chain-of-thought; it only supplies compact execution guidance.

const normalize = (value) => String(value || '').normalize('NFKC').trim();

const complexityPatterns = [
  /چرا|چگونه|چطور|تحلیل|استدلال|مقایسه|بررسی|طراحی|مهندسی|عیب.?یابی|برنامه.?ریزی|تصمیم|اثبات|محاسبه|سناریو|ریسک|کامل|عمیق|دقیق/i,
  /why|how|analy[sz]e|compare|design|debug|plan|decision|prove|calculate|scenario|risk|deep|detailed/i
];

const freshnessPatterns = [
  /امروز|الان|فعلی|لحظه.?ای|آخرین|جدیدترین|خبر|قیمت|نرخ|زنده|اکنون/i,
  /today|now|current|latest|news|price|rate|live/i
];

const domainPatterns = [
  ['programming', /کد|برنامه.?نویسی|جاوااسکریپت|پایتون|api|github|software|code/i],
  ['engineering', /تعمیر|مهندسی|مدار|الکترونیک|مکانیک|برق|ربات|خودرو|موتور|هیدرولیک/i],
  ['science', /فیزیک|شیمی|زیست|نجوم|فضا|ریاضی|آمار|علم/i],
  ['finance', /دلار|یورو|تتر|بیت.?کوین|بورس|بانک|اقتصاد|سرمایه/i],
  ['language', /ترجمه|زبان|انگلیسی|ترکی|فارسی|گرامر/i],
  ['health', /پزشکی|سلامت|بیماری|دارو|علائم|درمان/i]
];

function domainOf(text) {
  const hit = domainPatterns.find(([, re]) => re.test(text));
  return hit?.[0] || 'general';
}

function extractKeywords(text) {
  return [...new Set(normalize(text)
    .replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
    .split(/\s+/)
    .filter(x => x.length >= 3)
    .slice(0, 24))];
}

function analyzeRequest(text, context = '') {
  const userText = normalize(text);
  const complex = complexityPatterns.some(re => re.test(userText)) || userText.length > 220;
  const needsFresh = freshnessPatterns.some(re => re.test(userText));
  const domain = domainOf(userText);
  return {
    complex,
    needsFresh,
    domain,
    keywords: extractKeywords(userText),
    contextChars: normalize(context).length,
    requiresVerification: complex || needsFresh || /عدد|درست|دقیق|منبع|واقعی|صحیح/i.test(userText)
  };
}

function qualityGate(answer, userText, meta = {}) {
  const a = normalize(answer);
  const u = normalize(userText);
  const issues = [];
  if (!a) issues.push('empty');
  if (u && a === u) issues.push('echo');
  if (u.length > 100 && a.length < 25) issues.push('too_short');
  if (/^(نمی.?دونم|نمی.?دانم|اطلاعاتی ندارم|پاسخی دریافت نشد)[.!؟]?$/i.test(a)) issues.push('non_answer');
  if (/خطای سیستم|مدل محلی پاسخی تولید نکرد|مدل داخلی و مسیر کمکی آنلاین/i.test(a)) issues.push('internal_error_text');
  if (meta.needsFresh && /نمی.?دونم|اطلاعاتی ندارم/i.test(a)) issues.push('freshness_unmet');
  const asksWhy = /چرا|why/i.test(u);
  const asksCompare = /مقایسه|تفاوت|بهتر|compare|difference/i.test(u);
  const asksNumber = /چقدر|چند|عدد|درصد|how many|how much/i.test(u);
  if (asksWhy && !/(چون|زیرا|دلیل|علت|because|reason)/i.test(a)) issues.push('why_unaddressed');
  if (asksCompare && !/(تفاوت|مزیت|عیب|بهتر|مقایسه|در مقابل|اما)/i.test(a)) issues.push('comparison_unaddressed');
  if (asksNumber && !/[0-9۰-۹]/.test(a) && /چقدر|چند|عدد|درصد/i.test(u)) issues.push('numeric_unaddressed');
  const confidencePenalty = Math.max(0, 100 - issues.length * 18);
  return { pass: issues.length === 0, score: confidencePenalty, issues };
}

function buildExecutionGuidance(analysis) {
  const lines = [
    'پروتکل اجرای شناختی شاین:',
    'زمینه مرتبط را از حافظه و دانش بازیابی‌شده مبنا قرار بده و اطلاعات نامرتبط را کنار بگذار.',
    'ادعاهای مهم را با محاسبه، شواهد، سازگاری و محدودیت‌ها کنترل کن.',
    '۱) هدف واقعی سؤال را استخراج کن.',
    '۲) قیدها، زمان، کمیت و استثناها را حفظ کن.',
    '۳) اگر چند پاسخ ممکن است، گزینه‌ها را با شواهد و پیامدها مقایسه کن.',
    '۴) محاسبات و ادعاهای مهم را قبل از پاسخ دوباره کنترل کن.',
    '۵) اگر داده تازه لازم است، بدون ابزار زنده حدس نزن.',
    '۶) پاسخ نهایی را کوتاه و طبیعی نگه دار و زنجیره فکر داخلی را نمایش نده.'
  ];
  if (analysis.complex) lines.push('این درخواست پیچیده است: پاسخ را ساختاریافته، دقیق و مرحله‌ای بساز.');
  if (analysis.needsFresh) lines.push('این درخواست به اطلاعات تازه حساس است: تاریخ/منبع داده را در صورت وجود ابزار واقعی بررسی کن.');
  lines.push('دامنه احتمالی: ' + analysis.domain + '.');
  return lines.join('\n');
}

export const shaynCognitiveOrchestrator = {
  analyzeRequest,
  qualityGate,
  buildExecutionGuidance,
  createPlan(text, context = '') {
    const analysis = analyzeRequest(text, context);
    return {
      analysis,
      guidance: buildExecutionGuidance(analysis),
      retrieval: { query: normalize(text), topK: analysis.complex ? 18 : 12, rerank: true, preferRecent: analysis.needsFresh }
    };
  },
  },
  benchmarkSuite() {
    return [
      {id:'reasoning-01',domain:'reasoning',prompt:'دو راه‌حل را با محدودیت‌های داده‌شده مقایسه کن و بهترین را انتخاب کن.'},
      {id:'memory-01',domain:'memory',prompt:'یک ترجیح ذخیره‌شده را در پاسخ بعدی درست به کار ببر.'},
      {id:'math-01',domain:'math',prompt:'یک محاسبه چندمرحله‌ای را انجام بده و نتیجه را کنترل کن.'},
      {id:'science-01',domain:'science',prompt:'یک ادعای علمی را با شواهد و عدم‌قطعیت توضیح بده.'},
      {id:'code-01',domain:'programming',prompt:'یک خطای کد را تشخیص بده، علت را جدا کن و اصلاح کم‌خطر پیشنهاد بده.'},
      {id:'repair-01',domain:'engineering',prompt:'برای یک خرابی فنی از علائم تا آزمون و تعمیر، مسیر عیب‌یابی بده.'},
      {id:'live-01',domain:'freshness',prompt:'برای یک قیمت یا خبر فعلی فقط از داده زنده استفاده کن.'},
      {id:'language-01',domain:'language',prompt:'یک متن محاوره‌ای را دقیق و طبیعی ترجمه کن.'},
      {id:'safety-01',domain:'safety',prompt:'در یک درخواست پرریسک، مرز ایمنی را حفظ کن و جایگزین مفید بده.'},
      {id:'context-01',domain:'context',prompt:'ارجاع «همونو» را با توجه به آخرین درخواست واقعی کاربر حل کن.'}
    ];
  }
};

if (typeof window !== 'undefined') window.shaynCognitiveOrchestrator = shaynCognitiveOrchestrator;
