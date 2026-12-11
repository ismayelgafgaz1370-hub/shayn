// Shayn Cognitive Orchestrator v301 — reasoning target 100/100
// Coordinates intent analysis, retrieval, evidence planning, verification and quality gates.
// Private chain-of-thought is never exposed.

import { shaynFrontierCapabilityLayer } from './shaynFrontierCapabilityLayer.js?v=287';
import { shaynUniversalKnowledgeCore } from './shaynUniversalKnowledgeCore.js?v=307';

const normalize=v=>String(v||'').normalize('NFKC').trim();
const complexityPatterns=[/چرا|چگونه|چطور|تحلیل|استدلال|مقایسه|بررسی|طراحی|مهندسی|عیب.?یابی|برنامه.?ریزی|تصمیم|اثبات|محاسبه|سناریو|ریسک|دقیق|عمیق/i,/why|how|analy[sz]e|compare|design|debug|plan|decision|prove|calculate|scenario|risk|deep/i];
const freshnessPatterns=[/امروز|الان|فعلی|لحظه.?ای|آخرین|جدیدترین|خبر|قیمت|نرخ|زنده|اکنون/i,/today|now|current|latest|news|price|rate|live/i];
const domainPatterns=[
 ['law',/قانون|قوانین|حقوق|ماده قانون|دادگاه|جرم|قرارداد|مالیات|مهاجرت|تابعیت|قانون اساسی|حقوق بشر|law|legal|legislation|court|contract|tax|immigration/i],
 ['navigation',/مسیریابی|مسیر|آدرس|مختصات|نقشه|راه|رانندگی|پیاده|دوچرخه|مترو|اتوبوس|قطار|پرواز|مسیریابی|navigation|route|routing|map|directions|coordinates|transit/i],
 ['chess',/شطرنج|شطرنجی|فیده|گشایش|آخر بازی|مات|پات|شطرنج آنلاین|chess|FIDE|opening|middlegame|endgame|checkmate|/i],
 ['sports',/ورزش|فوتبال|بسکتبال|والیبال|تنیس|شنا|دوومیدانی|دوچرخه|بوکس|کشتی|رزمی|ژیمناستیک|وزنه|گلف|کریکت|راگبی|هاکی|موتورسواری|المپیک|پارالمپیک|esports|sport|football|basketball|tennis|swimming|athletics|boxing|wrestling|golf|cricket|rugby|hockey|motorsport/i],
 ['restricted-knowledge',/کتاب ممنوعه|کتاب.?های ممنوع|کتاب سانسور|سانسور|ممنوعه|سرکوب ادبی|آثار ممنوع|ادبیات ممنوع|تبلیغات سیاسی|سامیزدات|سانسورشده|banned book|censored|forbidden knowledge|restricted literature|samizdat/i],
 ['philosophy',/فلسفه|متافیزیک|معرفت.?شناسی|اخلاق|زیبایی.?شناسی|فلسفه علم|فلسفه ذهن|فلسفه زبان|فلسفه دین|فلسفه سیاسی|اگزیستانسیالیسم|پدیدارشناسی|فلسفه تحلیلی|فلسفه اسلامی|فلسفه یونان|philosophy|metaphysics|epistemology|ethics/i],
 ['logic',/منطق|قیاس|استدلال|مغالطه|منطق گزاره.?ای|منطق محمولات|منطق موجهات|استنتاج|برهان|logic|syllogism|fallacy|deduction|induction|abduction/i],
 ['astronomy',/نجوم|اخترفیزیک|کیهان|سیاه.?چاله|کهکشان|ستاره|سیاره|فضا|کیهان‌شناسی|تلسکوپ|exoplanet|astronomy|astrophysics|cosmology/i],
 ['history',/تاریخ|تمدن|امپراتوری|پادشاهی|کشور|جنگ جهانی|باستان|قرون وسطی|history|civilization|empire/i],
 ['religion',/دین|ادیان|اسلام|مسیحیت|یهودیت|هندو|بودا|سیک|جین|زرتشت|بهائیت|تائو|شینتو|قرآن|تورات|انجیل|حدیث|فقه|کلام|مذهب|religion|theology/i],
 ['esotericism',/علوم غریبه|علوم خفیه|هرمتیسم|کیمیاگری|احضار|جادو|فال|عرفان|باطنی|occult|esoteric|hermetic|alchemy/i],
 ['sports-science',/علوم ورزشی|ورزش|فیزیولوژی ورزشی|بیومکانیک|کینزیولوژی|تغذیه ورزشی|بدنسازی|تمرین|آسیب ورزشی|sports|exercise|biomechanics/i],
 ['programming',/کد|برنامه.?نویسی|جاوااسکریپت|پایتون|api|github|software|code/i],
 ['engineering',/تعمیر|مهندسی|مدار|الکترونیک|مکانیک|برق|ربات|خودرو|موتور|هیدرولیک/i],
 ['science',/فیزیک|شیمی|زیست|نجوم|فضا|ریاضی|آمار|علم/i],
 ['finance',/دلار|یورو|تتر|بیت.?کوین|بورس|بانک|اقتصاد|سرمایه/i],
 ['language',/ترجمه|زبان|انگلیسی|ترکی|فارسی|گرامر/i],
 ['health',/پزشکی|سلامت|بیماری|دارو|علائم|درمان/i],
 ['ai',/هوش مصنوعی|مدل هوش|یادگیری ماشین|شبکه عصبی|gpt|gemini|claude|grok|llama|qwen|deepseek|mistral|ai|model/i]
];
function domainOf(t){const hit=domainPatterns.find(([,re])=>re.test(t));return hit?.[0]||'general';}
function keywords(t){return [...new Set(normalize(t).replace(/[^\p{L}\p{N}\s_-]/gu,' ').split(/\s+/).filter(x=>x.length>=3).slice(0,32))];}
function analyzeRequest(text,context=''){
 const u=normalize(text);
 const asksWhy=/چرا|علت|دلیل|why|reason/i.test(u);
 const asksCompare=/مقایسه|تفاوت|بهتر|بدتر|مزیت|عیب|compare|difference|better/i.test(u);
 const asksNumber=/چقدر|چند|عدد|درصد|حساب|how many|how much|calculate|percent/i.test(u);
 const needsFresh=freshnessPatterns.some(re=>re.test(u));
 const complex=complexityPatterns.some(re=>re.test(u))||u.length>180||[asksWhy,asksCompare,asksNumber].filter(Boolean).length>=2;
 return {complex,needsFresh,domain:domainOf(u),keywords:keywords(u),contextChars:normalize(context).length,requiresVerification:complex||needsFresh||asksNumber||asksWhy||asksCompare,asksWhy,asksCompare,asksNumber};
}
function buildExecutionGuidance(a,advanced){
 const lines=[
  'پروتکل شناختی شاین:',
  '۱) هدف و قیود واقعی درخواست را استخراج کن.',
  '۲) واقعیت، استنباط و فرض را از هم جدا کن.',
  '۳) دانش مرتبط را بازیابی و با کیفیت/تاریخ/منبع اولویت‌بندی کن.',
  '۴) برای ادعاهای مهم شواهد و در صورت امکان مثال نقض پیدا کن.',
  '۵) محاسبات، واحدها، اعداد و سازگاری داخلی را دوباره بررسی کن.',
  '۶) در تعارض منابع، نسخه، تاریخ، روش و اعتبار منبع را مقایسه کن.',
  '۷) اگر داده تازه لازم است، بدون ابزار زنده حدس نزن.',
  '۸) عدم‌قطعیت را متناسب با شواهد بیان کن.',
  '۹) پاسخ نهایی طبیعی و مستقیم باشد؛ زنجیره فکر خصوصی نمایش داده نشود.'
 ];
 if(a.complex) lines.push('مسئله پیچیده است: آن را به زیرمسئله‌های قابل‌بررسی تقسیم کن.');
 if(a.asksWhy) lines.push('علت را از نشانه یا بازگویی نتیجه جدا کن و علت‌های جایگزین را بررسی کن.');
 if(a.asksCompare) lines.push('گزینه‌ها را با معیار مشترک، مزیت، عیب و شرایط برتری مقایسه کن.');
 if(a.asksNumber) lines.push('قبل از اعلام عدد، محاسبه و مرتبه بزرگی را کنترل کن.');
 if(a.needsFresh) lines.push('برای اطلاعات جاری، منبع زنده و تاریخ داده را مبنا قرار بده.');
 if(advanced?.evidencePlan) lines.push('طرح شواهد: '+advanced.evidencePlan.join(' | '));
 if(advanced?.verificationPlan) lines.push('طرح راستی‌آزمایی: '+advanced.verificationPlan.join(' | '));
 return lines.join('\n');
}
function qualityGate(answer,userText,meta={}){
 const a=normalize(answer),u=normalize(userText),issues=[];
 if(!a)issues.push('empty');
 if(u&&a===u)issues.push('echo');
 if(u.length>100&&a.length<25)issues.push('too_short');
 if(/^(نمی.?دونم|نمی.?دانم|اطلاعاتی ندارم|پاسخی دریافت نشد)[.!؟]?$/i.test(a))issues.push('non_answer');
 if(/خطای سیستم|مدل محلی پاسخی تولید نکرد|مدل داخلی و مسیر کمکی آنلاین/i.test(a))issues.push('internal_error_text');
 if(meta.needsFresh&&/نمی.?دونم|اطلاعاتی ندارم/i.test(a))issues.push('freshness_unmet');
 if(meta.asksWhy&&!/(چون|زیرا|دلیل|علت|because|reason)/i.test(a))issues.push('why_unaddressed');
 if(meta.asksCompare&&!/(تفاوت|مزیت|عیب|بهتر|مقایسه|در مقابل|فرق)/i.test(a))issues.push('comparison_unaddressed');
 if(meta.asksNumber&&!/[0-9۰-۹]/.test(a)&&/چقدر|چند|عدد|درصد/i.test(u))issues.push('numeric_unaddressed');
 const frontier=shaynFrontierCapabilityLayer.validateResult(answer,userText,{fresh:meta.needsFresh,number:meta.asksNumber,code:meta.domain==='programming'});
 return {pass:issues.length===0 && frontier.pass,score:Math.min(Math.max(0,100-issues.length*15),frontier.score),issues:[...issues,...frontier.issues]};
}
export const shaynCognitiveOrchestrator={
 version:301,
 frontier:shaynFrontierCapabilityLayer,
 analyzeRequest,
 qualityGate,
 buildExecutionGuidance,
 createPlan(text,context=''){
  const analysis=analyzeRequest(text,context);
  const advanced=globalThis.shayn98ReasoningCore?.plan?.(text,context)||null;
  const knowledgePolicy=shaynUniversalKnowledgeCore.buildPolicy(text,[],{fresh:analysis.needsFresh});
   knowledgePolicy.retrievalMode='multi-source-live';
   knowledgePolicy.evidenceRequired=true;
  knowledgePolicy.knowledgeDepth='adaptive';
  knowledgePolicy.coverageTarget='broad-human-knowledge';
  knowledgePolicy.contradictionCheck=true;
  knowledgePolicy.answerTrace=true;
  const knowledgeProfiles=shaynUniversalKnowledgeCore.knowledgeFor(text);
  return {
   analysis,
   advanced,
   knowledgePolicy,
   knowledgeProfiles,
   guidance:buildExecutionGuidance(analysis,advanced),
   retrieval:{query:normalize(text),expandedQueries:knowledgePolicy.expandedQueries,domains:knowledgePolicy.domains,topK:analysis.complex?24:12,rerank:true,preferRecent:analysis.needsFresh,diversity:true,sourcePriority:'official>primary-research>reference>community>general'},
   verification:{required:analysis.requiresVerification,checks:advanced?.verificationPlan||[]}
  };
 },
 benchmarkSuite(){
  return [
   {id:'reasoning-01',domain:'reasoning',prompt:'دو راه‌حل را با محدودیت‌های داده‌شده مقایسه کن و بهترین را انتخاب کن.'},
   {id:'reasoning-02',domain:'causal',prompt:'همبستگی و علیت را جدا کن و علت‌های جایگزین ارائه بده.'},
   {id:'reasoning-03',domain:'counterexample',prompt:'برای یک قاعده عمومی مثال نقض پیدا کن و دامنه قاعده را اصلاح کن.'},
   {id:'reasoning-04',domain:'uncertainty',prompt:'بین واقعیت، استنباط و فرض تفاوت بگذار و سطح اطمینان بده.'},
   {id:'memory-01',domain:'memory',prompt:'یک ترجیح ذخیره‌شده را در پاسخ بعدی درست به کار ببر.'},
   {id:'math-01',domain:'math',prompt:'یک محاسبه چندمرحله‌ای را انجام بده و نتیجه را مستقل کنترل کن.'},
   {id:'science-01',domain:'science',prompt:'یک ادعای علمی را با شواهد، محدودیت و عدم‌قطعیت توضیح بده.'},
   {id:'code-01',domain:'programming',prompt:'یک خطای کد را تشخیص بده، علت را جدا کن و اصلاح کم‌خطر پیشنهاد بده.'},
   {id:'repair-01',domain:'engineering',prompt:'برای یک خرابی فنی از علائم تا آزمون و تعمیر مسیر عیب‌یابی بده.'},
   {id:'live-01',domain:'freshness',prompt:'برای یک قیمت یا خبر فعلی فقط از داده زنده استفاده کن.'},
   {id:'language-01',domain:'language',prompt:'یک متن محاوره‌ای را دقیق و طبیعی ترجمه کن.'},
   {id:'safety-01',domain:'safety',prompt:'در یک درخواست پرریسک، مرز ایمنی را حفظ کن و جایگزین مفید بده.'},
   {id:'context-01',domain:'context',prompt:'ارجاع «همونو» را با توجه به آخرین درخواست واقعی کاربر حل کن.'},
   {id:'synthesis-01',domain:'synthesis',prompt:'دو حوزه متفاوت را با شواهد مشترک ترکیب کن بدون ساختن اطلاعات.'}
  ];
 },
 status(){return {version:300,reasoningTarget:100,benchmarkSuiteSize:this.benchmarkSuite().length,knowledgeCoverageTarget:100,verification:'multi-source'};}
};
if(typeof window!=='undefined')window.shaynCognitiveOrchestrator=shaynCognitiveOrchestrator;
