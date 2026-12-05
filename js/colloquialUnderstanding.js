// Shayn Persian semantic/colloquial understanding v59.
// A stronger meaning layer: normalization, speech-act detection, negation, question type,
// entities, references, idioms, context resolution and ambiguity scoring.
// It preserves the user's original wording; the LLM remains the final semantic judge.

const COMMON_REPLACEMENTS = [
  [/ي/g,'ی'],[/ى/g,'ی'],[/ك/g,'ک'],[/ۀ/g,'ه'],[/ؤ/g,'و'],[/إ|أ/g,'ا'],[/\u200c/g,''],
  [/\s+/g,' '],
  [/\bواسه‌?م\b/g,'برای من'],[/\bواسه\b/g,'برای'],[/\bبرام\b/g,'برای من'],
  [/\bمنو\b/g,'من را'],[/\bمو\b/g,'من را'],[/\bاسممو\b/g,'اسم من'],[/\bاسمو\b/g,'اسم من'],[/\bاسمتو\b/g,'اسم تو'],
  [/\bیادت بمونه\b/g,'یادت باشد'],[/\bیادت باشه\b/g,'یادت باشد'],[/\bیادت هس\b/g,'یادت هست'],
  [/\bمیخوام\b/g,'می خواهم'],[/\bمیخام\b/g,'می خواهم'],[/\bمیخای\b/g,'می خواهی'],[/\bمیشه\b/g,'می شود'],
  [/\bمیتونی\b/g,'می توانی'],[/\bمیتونم\b/g,'می توانم'],[/\bمیتونیم\b/g,'می توانیم'],
  [/\bچیکار\b/g,'چه کار'],[/\bچجوری\b/g,'چگونه'],[/\bچطوری\b/g,'چگونه'],
  [/\bچقدره\b/g,'چقدر است'],[/\bچنده\b/g,'چند است'],[/\bکجاس\b/g,'کجاست'],[/\bکدومه\b/g,'کدام است'],
  [/\bهمونو\b/g,'همان را'],[/\bهمینو\b/g,'همین را'],[/\bاونو\b/g,'آن را'],
  [/\bپیداش کن\b/g,'پیدا کن'],[/\bدرش بیار\b/g,'پیدا کن'],[/\bبیارش\b/g,'آن را بیاور'],
  [/\bبیخیالش\b/g,'لغو کن'],[/\bبیخیال\b/g,'لغو کن'],[/\bولش کن\b/g,'لغو کن'],[/\bکنسلش کن\b/g,'لغو کن'],
  [/\bبزن بریم\b/g,'ادامه بده'],[/\bبریم\b/g,'ادامه بده'],
  [/\bجی\b/g,'چی'],[/\bهس\b/g,'است'],[/\bنیس\b/g,'نیست'],
  [/\bنمیدونم\b/g,'نمی دانم'],[/\bنمیشه\b/g,'نمی شود'],[/\bنمیخوام\b/g,'نمی خواهم'],
  [/\bنمیگی\b/g,'نمی گویی'],[/\bنمیفهمم\b/g,'نمی فهمم'],[/\bمیگی\b/g,'می گویی'],
  [/\bیه\b/g,'یک'],[/\bقبلیه\b/g,'قبلی'],[/\bالانش\b/g,'الان'],[/\bفعلا\b/g,'فعلاً'],[/\bمثلا\b/g,'مثلاً'],
  [/\bاوکی\b/g,'باشه'],[/\bokay\b/gi,'باشه'],[/\bok\b/gi,'باشه']
];

const WORD_FIXES = new Map([
  ['اسمیل','اسماعیل'],['اسمعیل','اسماعیل'],['شاینن','شاین'],['شایین','شاین'],
  ['میخام','می خواهم'],['میخای','می خواهی'],['میتونی','می توانی'],['میتونم','می توانم'],
  ['چطوری','چگونه'],['چجوری','چگونه'],['چیکار','چه کار'],['نمیدونم','نمی دانم'],
  ['نمیشه','نمی شود'],['نمیخوام','نمی خواهم'],['کجاس','کجاست'],['چنده','چند است']
]);

const STOP = new Set(['و','یا','که','از','به','را','رو','برای','من','تو','این','آن','یک','است','هست','بود','شد','می','کن','کنم','بده','بگو','لطفا','لطفاً','یه']);

const INTENTS = [
  ['memory_save', /^(?:یادت (?:باشد|بمونه)|به خاطر بسپار|ذخیره کن)\b/i],
  ['memory_recall', /^(?:(?:چی|چه چیزهایی|از من چی|یادت چی|حافظه).{0,100}(?:یادت|می دانی|می دونی|مونده|حافظه)|حافظه.*(?:نشون بده|بگو))/i],
  ['cancel', /^(?:لغو کن|بیخیال|ولش کن|کنسلش کن|متوقفش کن|متوقف کن)\b/i],
  ['continue_previous', /^(?:همان|همون|همینو|همان را|همونو|این|اینو|آن|اونو|قبلی|ادامه بده|بزن بریم|آره|اره|بله|اوکی|باشه)\b/i],
  ['clarification', /(?:یعنی چی|منظورت چیه|منظورت چیست|نفهمیدم|چی میگی|دوباره بگو|واضح تر|واضح‌تر)/i],
  ['search_or_find', /(?:پیدا کن|بگرد|درش بیار|جستجو کن|جست‌وجو کن|یه .* پیدا|برای من .* پیدا)/i],
  ['action_request', /(?:انجام بده|برام .* کن|برای من .* کن|بخر|رزرو کن|باز کن|بفرست|ارسال کن|ذخیره کن|پاک کن|درست کن|بساز|بیار|بزن|بررسی کن)/i],
  ['comparison', /(?:مقایسه کن|بهتره|ارزون تر|ارزان تر|ارزون‌تر|ارزان‌تر|ارزش داره|فرقشون|فرق اینا|بهترین|کمترین|بیشترین)/i],
  ['live_data', /(?:الان|امروز|فعلی|لحظه.?ای|همین الان|قیمت|نرخ|خبرهای|آخرین خبر)/i],
  ['capability_question', /(?:چه کار|چیکار|چه چیزهایی|بلدی|توانایی|می توانی|میتونی|قابلیت)/i],
  ['explanation', /(?:چرا|چطور|چگونه|یعنی|توضیح بده|معنی|منظور)/i]
];

const ENTITY_PATTERNS = [
  ['currency', /(?:دلار|یورو|پوند|درهم|لیر|تتر|USDT|بیت ?کوین|BTC|اتریوم|ETH|سولانا|SOL)/i],
  ['travel', /(?:پرواز|هواپیما|بلیط|بلیت|هتل|سفر|آمریکا|ترکیه|دبی|تهران|ارومیه)/i],
  ['person_name', /(?:اسم من|نام من)\s+(?:این است\s+)?([\u0600-\u06FF]{2,20})/i],
  ['file', /(?:PDF|ورد|Word|اکسل|Excel|پاورپوینت|PowerPoint|فایل|عکس|تصویر)/i],
  ['time', /(?:امروز|فردا|پس فردا|الان|بعداً|بعدا|امشب|صبح|شب|ساعت|دقیقه)/i],
  ['quantity', /(?:\d+(?:[.,]\d+)?\s*(?:تومان|دلار|یورو|کیلو|عدد|تا|درصد|٪)?)/i]
];

const REFERENCE_PATTERNS = [
  ['previous_result', /(?:همونو|همان را|اون نتیجه|نتیجه قبلی|جواب قبلی|همون جواب|همین رو|اینو)/i],
  ['previous_task', /(?:کار قبلی|درخواست قبلی|همون کار|ادامه بده|ادامه‌ش|ادامه اش|ادامه‌اش|بریم ادامه)/i],
  ['previous_entity', /(?:اون|همون|این|این یکی|اون یکی|قبلی|بالایی|پایینی)/i],
  ['ellipsis', /^(?:آره|اره|بله|نه|باشه|اوکی|خوبه|درسته|خب|پس|حالا|بعدش|همین)$/i]
];

const IDIOMS = [
  [/دستت درد نکنه/i,'تشکر'],[/دمت گرم/i,'تشکر/تأیید'],[/خسته نباشی/i,'تشکر/احوالپرسی'],
  [/بیخیال|ولش کن/i,'لغو/صرف‌نظر'],[/بزن بریم/i,'ادامه/شروع'],[/یه کاریش بکن/i,'درخواست اقدام'],
  [/جمعش کن/i,'پایان/جمع‌بندی'],[/درستش کن/i,'اصلاح/رفع مشکل'],[/حسابی|درست و حسابی/i,'تأکید بر کیفیت'],
  [/گرون|ارزون/i,'قیمت/هزینه']
];

const NEGATION = /(?:نمی|نیست|نباشه|نکن|نکنه|نه|بدون|هرگز|هیچ(?:وقت|کس|چیز)?)/i;
const QUESTION_WORDS = /(?:چی|چه|چرا|چطور|چگونه|کجا|کی|کِی|کدوم|چند|آیا|میشه|میتونی|می توانی|منظور)/i;
const POLITE = /(?:لطفا|لطفاً|میشه|میتونی|اگر میشه|زحمت|خواهشا|خواهش می کنم)/i;
const URGENT = /(?:فوری|سریع|همین الان|الان انجام بده|عجله|زود)/i;

function normalizeBasic(input) {
  let text = String(input || '').trim();
  for (const [pattern, replacement] of COMMON_REPLACEMENTS) text = text.replace(pattern, replacement);
  return text.replace(/\s{2,}/g,' ').replace(/^[\s،,.!?؟]+|[\s،,.!?؟]+$/g,'').trim();
}

function fixWords(text) {
  return text.split(/(\s+)/).map(part => WORD_FIXES.get(part.toLowerCase()) || part).join('');
}

function tokenize(text) {
  return fixWords(normalizeBasic(text)).toLowerCase()
    .replace(/[،؛,.!?؟:()[\]{}"«»]/g,' ').split(/\s+/).filter(Boolean);
}

function extractEntities(text) {
  const entities = [];
  for (const [type, pattern] of ENTITY_PATTERNS) {
    const match = String(text).match(pattern);
    if (match) entities.push({ type, value: match[1] || match[0] });
  }
  return entities;
}

function extractKeywords(text) {
  return [...new Set(tokenize(text).filter(w => w.length > 1 && !STOP.has(w)).slice(0,24))];
}

function detectIntent(text, contextText='') {
  const canonical = normalizeBasic(text);
  const candidates = INTENTS.filter(([,p])=>p.test(canonical)).map(([name])=>name);
  if (candidates.length) {
    const priority = ['memory_save','memory_recall','cancel','clarification','search_or_find','action_request','comparison','live_data','capability_question','explanation','continue_previous'];
    const intent = priority.find(x=>candidates.includes(x)) || candidates[0];
    let confidence = 0.88;
    if (intent === 'continue_previous' && !contextText) confidence = 0.68;
    if (candidates.length > 1) confidence -= 0.04;
    return { intent, confidence, candidates };
  }
  const tokens = tokenize(canonical);
  if (tokens.length <= 2 && contextText) return { intent:'contextual_reply', confidence:0.74, candidates:[] };
  if (QUESTION_WORDS.test(canonical) || /[؟?]$/.test(canonical)) return { intent:'question', confidence:0.82, candidates:[] };
  if (tokens.length >= 4) return { intent:'general_request', confidence:0.64, candidates:[] };
  return { intent:'unknown', confidence:0.35, candidates:[] };
}

function detectSpeechAct(original, canonical, intent) {
  if (NEGATION.test(original) && intent === 'cancel') return 'negative_command';
  if (intent === 'question' || QUESTION_WORDS.test(original) || /[؟?]$/.test(original)) return 'question';
  if (intent === 'action_request' || intent === 'search_or_find') return 'request_action';
  if (intent === 'memory_save') return 'memory_instruction';
  if (intent === 'memory_recall') return 'memory_query';
  if (intent === 'cancel') return 'cancel_request';
  if (intent === 'continue_previous') return 'continuation';
  if (IDIOMS.some(([p])=>p.test(original))) return 'social_or_idiomatic';
  return 'statement';
}

function detectQuestionType(text) {
  const t=normalizeBasic(text);
  if (/(?:چرا|به چه دلیل)/i.test(t)) return 'why';
  if (/(?:چطور|چگونه|چه جوری|چه طوری)/i.test(t)) return 'how';
  if (/(?:کجا|از کجا)/i.test(t)) return 'where';
  if (/(?:کی|چه زمانی|چه موقع)/i.test(t)) return 'when';
  if (/(?:کیه|چه کسی|کیست)/i.test(t)) return 'who';
  if (/(?:چند|چقد|چه مقدار|چه قدر)/i.test(t)) return 'quantity';
  if (/(?:کدوم|کدام|بهتر|بهترین|ارزون|ارزان)/i.test(t)) return 'choice/comparison';
  if (/(?:آیا|میشه|می شود|میتونی|می توانی)/i.test(t) || /[؟?]$/.test(t)) return 'yes_no_or_capability';
  return 'none';
}

function detectSignals(original, canonical, contextText, features) {
  const signals=[];
  if (canonical !== original) signals.push('محاوره/املاء نرمال شد');
  if (/(?:چطوری|چجوری|چیکار|میخوام|میتونی|میشه|واسه|برام|منو|مو|هس|نیس|بیخیال|ولش|دمت|خسته نباشی)/i.test(original)) signals.push('زبان خودمانی');
  if (REFERENCE_PATTERNS.some(([,p])=>p.test(original))) signals.push('ارجاع به زمینه قبلی');
  if (contextText) signals.push('زمینه چندنوبتی بررسی شد');
  if (features.negated) signals.push('منفی/عدم درخواست');
  if (features.polite) signals.push('بیان مؤدبانه');
  if (features.urgent) signals.push('فوریت');
  if (/[؟?]$/.test(original)) signals.push('سؤال');
  if (original.length < 5) signals.push('پیام کوتاه/وابسته به زمینه');
  if (/(?:خخخ|😂|🤣|😄|😅|haha|lol)/i.test(original)) signals.push('شوخی/واکنش');
  return signals;
}

function resolveReference(original, canonical, contextText) {
  const hit = REFERENCE_PATTERNS.find(([type,p])=>p.test(original));
  if (!hit) return null;
  const lines=String(contextText||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const recent=lines.slice(-12).filter(line=>!/^[-•]?\s*\[/.test(line));
  const last=recent[recent.length-1]||'';
  if (!last) return { type:'unresolved', confidence:0.35, trigger:hit[0], note:'مرجع قبلی تشخیص داده شد اما زمینه کافی وجود ندارد.' };
  const relevant=recent.filter(line=>/(?:کاربر|user|شاین|assistant|درخواست|نتیجه|جواب)/i.test(line));
  const candidate=(relevant[relevant.length-1]||last).slice(-1000);
  return { type:hit[0], confidence:0.88, candidate, note:'مرجع با آخرین زمینه مرتبط حل شد.' };
}

function detectAmbiguity(original, analysis, contextText) {
  const tokens=tokenize(original), short=tokens.length<=3;
  if (analysis.reference?.type==='unresolved') return {isAmbiguous:true,confidence:0.92,reason:'به «آن/همان/قبلی» اشاره شده اما مرجع روشن نیست.'};
  if (short && !contextText && !['memory_save','memory_recall','cancel'].includes(analysis.intent))
    return {isAmbiguous:true,confidence:0.8,reason:'پیام خیلی کوتاه است و زمینه کافی وجود ندارد.'};
  if (analysis.intent==='general_request' && analysis.entities.length===0 && tokens.length<5)
    return {isAmbiguous:true,confidence:0.68,reason:'هدف درخواست بدون موضوع مشخص است.'};
  return {isAmbiguous:false,confidence:0.92,reason:''};
}

function understand(input, options={}) {
  const originalText=String(input||'').trim();
  const canonicalText=fixWords(normalizeBasic(originalText));
  const contextText=String(options.context||options.conversation||'').trim();
  const intentInfo=detectIntent(canonicalText,contextText);
  const entities=extractEntities(canonicalText);
  const keywords=extractKeywords(canonicalText);
  const reference=resolveReference(originalText,canonicalText,contextText);
  const idioms=IDIOMS.filter(([p])=>p.test(originalText)).map(([,label])=>label);
  const features={
    negated:NEGATION.test(originalText),
    polite:POLITE.test(originalText),
    urgent:URGENT.test(originalText),
    questionType:detectQuestionType(originalText)
  };
  const speechAct=detectSpeechAct(originalText,canonicalText,intentInfo.intent);
  const analysis={intent:intentInfo.intent,confidence:intentInfo.confidence,entities,keywords,reference};
  const ambiguity=detectAmbiguity(originalText,analysis,contextText);
  const signals=detectSignals(originalText,canonicalText,contextText,features);
  if(reference) signals.push('حل ارجاع');
  if(idioms.length) signals.push('اصطلاح/کنایه');
  if(ambiguity.isAmbiguous) signals.push('ابهام احتمالی');
  const confidence=Math.max(0,Math.min(0.99,intentInfo.confidence+(contextText?.length?0.04:0)+(reference?.confidence?0.02:0)));
  const semanticSummary=[
    'نیت: '+intentInfo.intent,
    'کنش گفتاری: '+speechAct,
    features.questionType!=='none'?'نوع سؤال: '+features.questionType:'',
    entities.length?'موجودیت‌ها: '+entities.map(e=>e.type+'='+e.value).join('، '):'',
    reference?'مرجع: '+(reference.candidate||reference.type):'',
    idioms.length?'اصطلاح: '+idioms.join('، '):'',
    features.negated?'منفی/عدم درخواست':'',
    features.urgent?'فوری':''
  ].filter(Boolean).join(' | ');
  return {
    originalText,canonicalText,intent:intentInfo.intent,confidence,
    intentCandidates:intentInfo.candidates,signals,entities,keywords,idioms,reference,
    speechAct,questionType:features.questionType,negated:features.negated,
    polite:features.polite,urgent:features.urgent,ambiguity,
    needsClarification:ambiguity.isAmbiguous && ambiguity.confidence>=0.68,
    semanticSummary
  };
}

export const colloquialUnderstanding={normalize:normalizeBasic,canonicalize:normalizeBasic,understand,extractEntities,extractKeywords};
