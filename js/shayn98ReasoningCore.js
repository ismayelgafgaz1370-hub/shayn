// Shayn 98 Reasoning Core v285
// Explicit reasoning, evidence, contradiction, verification and uncertainty controls.
// It never exposes private chain-of-thought; it returns compact execution directives only.

const clean = v => String(v ?? '').normalize('NFKC').trim();
const has = (s,re) => re.test(clean(s));

const DOMAIN_HINTS = [
  ['math', /ریاضی|حساب|معادله|احتمال|آمار|درصد|محاسبه|math|equation|probability|statistics/i],
  ['science', /فیزیک|شیمی|زیست|نجوم|علم|آزمایش|physics|chemistry|biology|astronomy|science/i],
  ['programming', /کد|برنامه.?نویسی|جاوااسکریپت|پایتون|api|github|software|debug|code|programming/i],
  ['engineering', /مهندسی|مدار|الکترونیک|مکانیک|برق|ربات|خودرو|موتور|هیدرولیک|engineering|repair/i],
  ['finance', /دلار|یورو|تتر|بیت.?کوین|بورس|بانک|اقتصاد|سرمایه|finance|market/i],
  ['law', /قانون|حقوق|دادگاه|قرارداد|مقررات|law|legal|contract/i],
  ['health', /پزشکی|سلامت|بیماری|دارو|درمان|health|medical|medicine/i],
  ['ai', /هوش مصنوعی|مدل هوش|یادگیری ماشین|شبکه عصبی|gpt|gemini|claude|grok|llama|qwen|deepseek|mistral|ai|model/i]
];

function domain(text){
  const hit = DOMAIN_HINTS.find(([,re]) => re.test(text));
  return hit?.[0] || 'general';
}

function analyze(text, context=''){
  const q = clean(text);
  const asksWhy = has(q,/چرا|علت|دلیل|why|reason/i);
  const asksCompare = has(q,/مقایسه|تفاوت|بهتر|بدتر|مزیت|عیب|compare|difference|better/i);
  const asksNumber = has(q,/چقدر|چند|درصد|عدد|حساب|how many|how much|calculate|percent/i);
  const asksCausal = has(q,/باعث|منجر|اثر|تأثیر|سبب|cause|effect|impact/i);
  const asksDecision = has(q,/انتخاب|تصمیم|بهترین|کدام|گزینه|خرید|تصمیم بگیر|choose|decision|best|option/i);
  const needsFresh = has(q,/امروز|الان|فعلی|آخرین|جدیدترین|خبر|قیمت|نرخ|زنده|current|latest|today|news|price|live/i);
  const complex = q.length > 180 || [asksWhy,asksCompare,asksNumber,asksCausal,asksDecision].filter(Boolean).length >= 2;
  return {domain:domain(q), asksWhy, asksCompare, asksNumber, asksCausal, asksDecision, needsFresh, complex, contextChars:clean(context).length};
}

function buildEvidencePlan(a){
  const steps = [
    'هدف و قیود را استخراج کن.',
    'ادعاهای کلیدی را از نتیجه‌گیری جدا کن.',
    'برای هر ادعای مهم، منبع/داده/محاسبه مناسب تعیین کن.',
    'اطلاعات قدیمی، نامطمئن و جدید را با تاریخ و منبع تفکیک کن.',
    'حداقل یک راه آزمون مخالف یا مثال نقض برای نتیجه اصلی در نظر بگیر.'
  ];
  if(a.asksCausal) steps.push('برای رابطه علّی، علت‌های جایگزین و همبستگی کاذب را بررسی کن.');
  if(a.asksCompare) steps.push('معیارهای مقایسه را ثابت کن و مزایا، معایب و شرایط برتری هر گزینه را جدا بنویس.');
  if(a.asksNumber) steps.push('واحدها، فرمول، مرتبه بزرگی و نتیجه نهایی را دوباره کنترل کن.');
  if(a.asksDecision) steps.push('ریسک، برگشت‌پذیری، هزینه و حساسیت تصمیم را بررسی کن.');
  if(a.needsFresh) steps.push('برای داده تازه، منبع زنده را الزامی کن و حدس را جایگزین داده نکن.');
  return steps;
}

function buildVerificationPlan(a){
  const checks = ['سازگاری داخلی پاسخ','سازگاری با داده بازیابی‌شده','بررسی واحدها و اعداد','جست‌وجوی مثال نقض','بررسی عدم‌قطعیت'];
  if(a.asksWhy) checks.push('آیا علت واقعاً توضیح داده شده یا فقط بازگویی شده؟');
  if(a.asksCompare) checks.push('آیا همه گزینه‌ها با معیار یکسان مقایسه شده‌اند؟');
  if(a.needsFresh) checks.push('آیا ادعای فعلی واقعاً از داده تازه آمده است؟');
  return checks;
}

function scoreRubric(answer, request, meta={}){
  const a=clean(answer), q=clean(request);
  if(!a) return {score:0, passed:false, reasons:['empty']};
  let score=100, reasons=[];
  if(q && a===q){score-=40; reasons.push('echo');}
  if(q.length>100 && a.length<30){score-=20; reasons.push('too_short');}
  if(meta.asksWhy && !/چون|زیرا|دلیل|علت|because|reason/i.test(a)){score-=12; reasons.push('why_missing');}
  if(meta.asksCompare && !/مزیت|عیب|تفاوت|مقایسه|بهتر|بدتر|در مقابل|فرق/i.test(a)){score-=12; reasons.push('comparison_missing');}
  if(meta.asksNumber && !/[0-9۰-۹]/.test(a) && /چقدر|چند|درصد|عدد/i.test(q)){score-=15; reasons.push('numeric_missing');}
  if(meta.needsFresh && /حدس|شاید|فکر کنم|نمی.?دانم|اطلاعاتی ندارم/i.test(a)){score-=18; reasons.push('freshness_unmet');}
  if(/به طور قطع|صددرصد|قطعاً/i.test(a) && /احتمال|تقریب|ممکن|نامطمئن/i.test(q)){score-=5; reasons.push('overconfidence');}
  return {score:Math.max(0,score), passed:score>=85, reasons};
}

export const shayn98ReasoningCore = {
  id:'shayn-98-reasoning-core',
  version:285,
  analyze,
  plan(request,context=''){
    const a=analyze(request,context);
    return {
      analysis:a,
      evidencePlan:buildEvidencePlan(a),
      verificationPlan:buildVerificationPlan(a),
      directives:[
        'اول مسئله را تعریف کن، سپس پاسخ را بساز.',
        'واقعیت، استنباط و فرض را از هم جدا نگه دار.',
        'اگر شواهد ناکافی است، سطح اطمینان را پایین بیاور.',
        'اگر دو منبع متعارض‌اند، تاریخ، نسخه، روش و اعتبار منبع را مقایسه کن.',
        'در تصمیم‌های پرریسک، اقدام برگشت‌پذیر و کم‌خطر را مقدم بدان.',
        'زنجیره فکر خصوصی را نمایش نده؛ فقط نتیجه و دلایل لازم را ارائه کن.'
      ]
    };
  },
  scoreRubric,
  benchmarkDimensions:[
    'factual_knowledge','grounding','multi_step_reasoning','causal_reasoning','counterexample',
    'math_verification','coding_diagnostics','decision_making','uncertainty','freshness',
    'memory_retrieval','cross_domain_synthesis'
  ],
  target:98,
  status(){
    return {
      target:98,
      measured:false,
      rule:'تا وقتی آزمون مستقل و تکرارپذیر امتیاز واقعی >= 98 ندهد، وضعیت 98 تایید نمی‌شود.',
      dimensions:this.benchmarkDimensions
    };
  }
};

if(typeof window!=='undefined') window.shayn98ReasoningCore=shayn98ReasoningCore;
