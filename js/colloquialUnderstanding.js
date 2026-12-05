// Shayn Persian semantic/colloquial understanding v58.
// Goal: understand intent, references, omissions, slang, typos and conversational context
// without destroying the user's original wording. This layer is deterministic and safe;
// the LLM still receives the original message plus this structured interpretation.

const COMMON_REPLACEMENTS = [
  [/ي/g,'ی'],[/ى/g,'ی'],[/ك/g,'ک'],[/ۀ/g,'ه'],[/ؤ/g,'و'],[/إ|أ/g,'ا'],
  [/\u200c/g,''],[/\s+/g,' '],
  [/\bواسه‌?م\b/g,'برای من'],[/\bواسه\b/g,'برای'],[/\bبرام\b/g,'برای من'],
  [/\bمنو\b/g,'من را'],[/\bمو\b/g,'من را'],[/\bرو\b/g,' را'],
  [/\bاسممو\b/g,'اسم من'],[/\bاسمو\b/g,'اسم من'],[/\bاسمتو\b/g,'اسم تو'],
  [/\bیادت بمونه\b/g,'یادت باشد'],[/\bیادت باشه\b/g,'یادت باشد'],[/\bیادت هس\b/g,'یادت هست'],
  [/\bمیخوام\b/g,'می خواهم'],[/\bمیخای\b/g,'می خواهی'],[/\bمیشه\b/g,'می شود'],
  [/\bمیتونی\b/g,'می توانی'],[/\bمیتونم\b/g,'می توانم'],[/\bمیتونیم\b/g,'می توانیم'],
  [/\bچیکار\b/g,'چه کار'],[/\bچجوری\b/g,'چگونه'],[/\bچطوری\b/g,'چگونه'],
  [/\bچقدره\b/g,'چقدر است'],[/\bچنده\b/g,'چند است'],[/\bکجاس\b/g,'کجاست'],
  [/\bکدومه\b/g,'کدام است'],[/\bهمونو\b/g,'همان را'],[/\bهمینو\b/g,'همین را'],
  [/\bاونو\b/g,'آن را'],[/\bاون\b/g,'آن'],[/\bاینم\b/g,'این هم'],
  [/\bپیداش کن\b/g,'پیدا کن'],[/\bدرش بیار\b/g,'پیدا کن'],[/\bبیارش\b/g,'آن را بیاور'],
  [/\bواش\b/g,'برای آن'],[/\bبیخیالش\b/g,'لغو کن'],[/\bبیخیال\b/g,'لغو کن'],
  [/\bولش کن\b/g,'لغو کن'],[/\bکنسلش کن\b/g,'لغو کن'],[/\bبزن بریم\b/g,'ادامه بده'],
  [/\bبریم\b/g,'ادامه بده'],[/\bجی\b/g,'چی'],[/\bهس\b/g,'است'],[/\bنیس\b/g,'نیست'],
  [/\bنمیدونم\b/g,'نمی دانم'],[/\bنمیشه\b/g,'نمی شود'],[/\bنمیخوام\b/g,'نمی خواهم'],
  [/\bنمیگی\b/g,'نمی گویی'],[/\bنمیفهمم\b/g,'نمی فهمم'],[/\bمیگی\b/g,'می گویی'],
  [/\bمگه\b/g,'مگر'],[/\bآخه\b/g,'چون'],[/\bخب\b/g,'خوب'],[/\bیه\b/g,'یک'],
  [/\bیه‌\b/g,'یک'],[/\bهمون\b/g,'همان'],[/\bقبلیه\b/g,'قبلی'],[/\bقبلی\b/g,'قبلی'],
  [/\bالانش\b/g,'الان'],[/\bفعلا\b/g,'فعلاً'],[/\bمثلا\b/g,'مثلاً'],
  [/\bدوباره‌?\s*بگو\b/g,'دوباره بگو'],[/\bبگو ببینم\b/g,'توضیح بده'],
  [/\bاوکی\b/g,'باشه'],[/\bok\b/gi,'باشه'],[/\bokay\b/gi,'باشه']
];

const WORD_FIXES = new Map([
  ['اسمیل','اسماعیل'],['اسمعیل','اسماعیل'],['شاینن','شاین'],['شایین','شاین'],
  ['میخام','می خواهم'],['میخای','می خواهی'],['میتونی','می توانی'],['میتونم','می توانم'],
  ['چطوری','چگونه'],['چجوری','چگونه'],['چیکار','چه کار'],['نمیدونم','نمی دانم'],
  ['نمیشه','نمی شود'],['نمیخوام','نمی خواهم'],['کجاس','کجاست'],['چنده','چند است']
]);

const STOP = new Set(['و','یا','که','از','به','را','رو','برای','من','تو','این','آن','یک','یه','است','هست','بود','شد','می','کن','کنم','بده','بگو','لطفا','لطفاً']);

const INTENTS = [
  ['memory_save', /^(?:یادت (?:باشد|بمونه)|به خاطر بسپار|ذخیره کن)\b/i],
  ['memory_recall', /^(?:(?:چی|چه چیزهایی|از من چی|یادت چی|حافظه).{0,100}(?:یادت|می دانی|می دونی|مونده|حافظه)|حافظه.*(?:نشون بده|بگو))/i],
  ['cancel', /^(?:لغو کن|بیخیال|ولش کن|کنسلش کن|متوقفش کن|متوقف کن)\b/i],
  ['continue_previous', /^(?:همان|همون|همینو|همان را|همونو|این|اینو|آن|اونو|قبلی|ادامه بده|بزن بریم|آره|اره|بله|اوکی|باشه)\b/i],
  ['clarification', /(?:یعنی چی|منظورت چیه|منظورت چیست|نفهمیدم|چی میگی|دوباره بگو|واضح تر|واضح‌تر)/i],
  ['search_or_find', /(?:پیدا کن|بگرد|درش بیار|جستجو کن|جست‌وجو کن|یه .* پیدا|برای من .* پیدا)/i],
  ['action_request', /(?:انجام بده|برام .* کن|برای من .* کن|بخر|رزرو کن|باز کن|بفرست|ارسال کن|ذخیره کن|پاک کن|درست کن|بساز|بیار|بزن)/i],
  ['comparison', /(?:مقایسه کن|بهتره|ارزون تر|ارزان تر|ارزش داره|فرقشون|فرق اینا|بهترین|کمترین|بیشترین)/i],
  ['live_data', /(?:الان|امروز|فعلی|لحظه.?ای|همین الان|قیمت|نرخ|خبرهای|آخرین خبر)/i],
  ['capability_question', /(?:چه کار|چیکار|چه چیزهایی|بلدی|توانایی|می توانی|میتونی|قابلیت)/i],
  ['explanation', /(?:چرا|چطور|چگونه|یعنی|توضیح بده|معنی|منظور)/i]
];

const ENTITY_PATTERNS = [
  ['currency', /(?:دلار|یورو|پوند|درهم|لیر|تتر|USDT|بیت ?کوین|BTC|اتریوم|ETH|سولانا|SOL)/i],
  ['travel', /(?:پرواز|هواپیما|بلیط|بلیت|هتل|سفر|آمریکا|ترکیه|دبی|تهران|ارومیه)/i],
  ['person_name', /(?:اسم من|نام من)\s+(?:این است\s+)?([\u0600-\u06FF]{2,20})/i],
  ['file', /(?:PDF|ورد|Word|اکسل|Excel|پاورپوینت|PowerPoint|فایل|عکس|تصویر)/i],
  ['time', /(?:امروز|فردا|پس فردا|الان|بعداً|بعدا|امشب|صبح|شب|ساعت|دقیقه)/i]
];

const REFERENCE_PATTERNS = [
  ['previous_result', /(?:همونو|همان را|اون نتیجه|نتیجه قبلی|جواب قبلی|همون جواب|همین رو|اینو)/i],
  ['previous_task', /(?:کار قبلی|درخواست قبلی|همون کار|ادامه بده|ادامه‌ش|ادامه اش|ادامه‌اش|بریم ادامه)/i],
  ['previous_entity', /(?:اون|همون|این|این یکی|اون یکی|قبلی|بالایی|پایینی)/i],
  ['ellipsis', /^(?:آره|اره|بله|نه|باشه|اوکی|خوبه|درسته|خب|پس|حالا|بعدش|همین)$/i]
];

const IDIOMS = [
  [/دستت درد نکنه/i,'تشکر'],[/دمت گرم/i,'تشکر'],[/خسته نباشی/i,'تشکر/احوالپرسی'],
  [/بیخیال/i,'لغو/صرف‌نظر'],[/ولش کن/i,'لغو/صرف‌نظر'],[/بزن بریم/i,'ادامه/شروع'],
  [/یه کاریش بکن/i,'درخواست اقدام'],[/جمعش کن/i,'پایان/جمع‌بندی'],[/درستش کن/i,'اصلاح/رفع مشکل'],
  [/حسابی|درست و حسابی/i,'تأکید بر کیفیت'],[/گرون|ارزون/i,'قیمت/هزینه']
];

function normalizeBasic(input) {
  let text = String(input || '').trim();
  for (const [pattern, replacement] of COMMON_REPLACEMENTS) text = text.replace(pattern, replacement);
  return text.replace(/\s{2,}/g,' ').replace(/^[\s،,.!?؟]+|[\s،,.!?؟]+$/g,'').trim();
}

function fixWords(text) {
  return text.split(/(\s+)/).map(part => {
    const key = part.toLowerCase();
    return WORD_FIXES.get(key) || part;
  }).join('');
}

function tokenize(text) {
  return fixWords(normalizeBasic(text)).toLowerCase()
    .replace(/[،؛,.!?؟:()[\]{}"«»]/g,' ')
    .split(/\s+/).filter(Boolean);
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
  return [...new Set(tokenize(text).filter(w => w.length > 1 && !STOP.has(w)).slice(0,20))];
}

function detectIntent(text, contextText='') {
  const canonical = normalizeBasic(text);
  for (const [name, pattern] of INTENTS) if (pattern.test(canonical)) {
    let confidence = 0.88;
    if (name === 'continue_previous' && !contextText) confidence = 0.68;
    return { intent:name, confidence };
  }
  const tokens = tokenize(canonical);
  if (tokens.length <= 2 && contextText) return { intent:'contextual_reply', confidence:0.72 };
  if (/[؟?]$/.test(canonical)) return { intent:'question', confidence:0.78 };
  if (tokens.length >= 4) return { intent:'general_request', confidence:0.62 };
  return { intent:'unknown', confidence:0.35 };
}

function detectSignals(original, canonical, contextText) {
  const signals = [];
  if (canonical !== original) signals.push('محاوره/املاء نرمال شد');
  if (/[\u0600-\u06FF]/.test(original) && /(?:چطوری|چجوری|چیکار|میخوام|میتونی|میشه|واسه|برام|منو|مو|هس|نیس|بیخیال|ولش|دمت|خسته نباشی)/i.test(original)) signals.push('زبان خودمانی');
  if (REFERENCE_PATTERNS.some(([,p])=>p.test(original))) signals.push('ارجاع به زمینه قبلی');
  if (contextText) signals.push('زمینه چندنوبتی بررسی شد');
  if (/[؟?]$/.test(original)) signals.push('سؤال');
  if (original.length < 5) signals.push('پیام کوتاه/وابسته به زمینه');
  if (/\b(?:lol|haha|خخخ|😂|🤣|😄|😅)\b/i.test(original)) signals.push('شوخی/واکنش');
  return signals;
}

function resolveReference(original, canonical, contextText) {
  const hasReference = REFERENCE_PATTERNS.some(([,p])=>p.test(original));
  if (!hasReference) return null;
  const lines = String(contextText || '').split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const recent = lines.slice(-8);
  const candidates = recent.filter(line => !/^[-•]?\s*\[/.test(line));
  const last = candidates[candidates.length - 1] || '';
  if (!last) return { type:'unresolved', confidence:0.35, note:'مرجع قبلی تشخیص داده شد اما متن کافی برای حل آن وجود ندارد.' };
  return {
    type: /(?:همونو|همان را|اون نتیجه|جواب قبلی|نتیجه قبلی)/i.test(original) ? 'previous_result' : 'previous_turn',
    confidence:0.82,
    candidate:last.slice(-700),
    note:'مرجع با آخرین زمینه مرتبط حل شد.'
  };
}

function detectAmbiguity(original, analysis, contextText) {
  const short = tokenize(original).length <= 3;
  const ref = analysis.reference;
  if (short && !contextText && analysis.intent !== 'memory_save' && analysis.intent !== 'memory_recall') return {
    isAmbiguous:true, confidence:0.35, reason:'پیام خیلی کوتاه است و زمینه کافی وجود ندارد.'
  };
  if (ref?.type === 'unresolved') return {
    isAmbiguous:true, confidence:0.4, reason:'درخواست به «آن/همان/قبلی» اشاره می‌کند اما مرجع روشن نیست.'
  };
  if (analysis.intent === 'general_request' && analysis.entities.length === 0 && tokenize(original).length < 5) return {
    isAmbiguous:true, confidence:0.48, reason:'هدف درخواست بدون موضوع مشخص است.'
  };
  return { isAmbiguous:false, confidence:0.9, reason:'' };
}

function understand(input, options={}) {
  const originalText = String(input || '').trim();
  const firstPass = normalizeBasic(originalText);
  const canonicalText = fixWords(firstPass);
  const contextText = String(options.context || options.conversation || '').trim();
  const intentInfo = detectIntent(canonicalText, contextText);
  const entities = extractEntities(canonicalText);
  const keywords = extractKeywords(canonicalText);
  const reference = resolveReference(originalText, canonicalText, contextText);
  const idioms = IDIOMS.filter(([p])=>p.test(originalText)).map(([,label])=>label);
  const signals = detectSignals(originalText, canonicalText, contextText);
  const analysis = { intent:intentInfo.intent, confidence:intentInfo.confidence, entities, keywords, reference };
  const ambiguity = detectAmbiguity(originalText, analysis, contextText);
  if (reference) signals.push('حل ارجاع');
  if (idioms.length) signals.push('اصطلاح/کنایه');
  if (ambiguity.isAmbiguous) signals.push('ابهام احتمالی');
  const confidence = Math.max(0, Math.min(0.99,
    Math.min(intentInfo.confidence + (contextText ? 0.04 : 0) + (reference?.confidence ? 0.02 : 0), 0.98)
  ));
  return {
    originalText, canonicalText, intent:intentInfo.intent, confidence,
    signals, entities, keywords, idioms,
    reference, ambiguity,
    needsClarification: ambiguity.isAmbiguous && ambiguity.confidence < 0.65,
    semanticSummary: [
      'نیت: '+intentInfo.intent,
      entities.length ? 'موجودیت‌ها: '+entities.map(e=>e.type+'='+e.value).join('، ') : '',
      reference ? 'مرجع: '+(reference.candidate || reference.type) : '',
      idioms.length ? 'اصطلاح: '+idioms.join('، ') : ''
    ].filter(Boolean).join(' | ')
  };
}

export const colloquialUnderstanding = {
  normalize: normalizeBasic,
  canonicalize: normalizeBasic,
  understand,
  extractEntities,
  extractKeywords
};
