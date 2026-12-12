// Shayn Persian semantic/colloquial understanding v65.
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
  // Identity intent comes before generic question/action matching.
  ['memory_recall', /^(?:اسم|نام)\s*(?:من|م|مو)\s*(?:چیه|چیست|چیه\؟|چی میشه|یادت هست|یادت مونده|یادت میاد)\s*[؟?]?$/i],
  ['memory_save', /^(?:نه[،,]?\s*)?(?:اسم|نام)\s*(?:من|م|مو)\s*(?:این(?:ه| است| هست)?\s*)?(?:هست|است|ـه|ه)\s+[\u0600-\u06FF]{2,20}\s*[.!؟?]?$/i],
  ['memory_save', /^(?:نه[،,]?\s*)?(?:اسمم|نامم)\s+[\u0600-\u06FF]{2,20}\s*[.!؟?]?$/i],
  ['memory_save', /^(?:یادت (?:باشد|بمونه|باشه)|به خاطر بسپار|ذخیره کن|یادت بمونه)\b/i],
  ['memory_recall', /^(?:(?:چی|چه چیزهایی|از من چی|یادت چی|حافظه).{0,100}(?:یادت|می دانی|می دونی|مونده|حافظه)|حافظه.*(?:نشون بده|بگو))/i],
  ['cancel', /^(?:لغو کن|بیخیال|ولش کن|کنسلش کن|متوقفش کن|متوقف کن)\b/i],
  ['continue_previous', /^(?:همان|همون|همینو|همان را|همونو|این|اینو|آن|اونو|قبلی|ادامه بده|بزن بریم|آره|اره|بله|اوکی|باشه)\b/i],
  ['clarification', /(?:یعنی چی|منظورت چیه|منظورت چیست|نفهمیدم|چی میگی|دوباره بگو|واضح تر|واضح‌تر)/i],
  ['search_or_find', /(?:پیدا کن|بگرد|درش بیار|جستجو کن|جست‌وجو کن|یه .* پیدا|برای من .* پیدا)/i],
  ['action_request', /(?:انجام بده|برام .* کن|برای من .* کن|بخر|رزرو کن|باز کن|بفرست|ارسال کن|ذخیره کن|پاک کن|درست کن|بساز|بیار|بزن|بررسی کن)/i],
  ['comparison', /(?:مقایسه کن|بهتره|ارزون تر|ارزان تر|ارزون‌تر|ارزان‌تر|ارزش داره|فرقشون|فرق اینا|بهترین|کمترین|بیشترین)/i],
  ['live_data', /(?:الان|امروز|فعلی|لحظه.?ای|همین الان|قیمت|نرخ|خبرهای|آخرین خبر)/i],
  ['capability_question', /(?:چه کار|چیکار|چه چیزهایی|بلدی|توانایی|می توانی|میتونی|قابلیت)/i],
  ['explanation', /(?:چرا|چطور|چگونه|یعنی|توضیح بده|معنی|منظور)/i],
  ['identity_update', /^(?:نه[،,]?\s*)?(?:اسمم|نامم|اسم من|نام من)\s+(?:این(?:ه| است| هست)?\s+)?[\u0600-\u06FF]{2,24}\s*$/i],
  ['identity_recall', /^(?:اسمم|نامم|اسم من|نام من)\s+(?:چیه|چیست|کجاست|یادت هست|یادت مونده|یادت میاد)\s*[؟?]?$/i],
  ['semantic_correction', /(?:نه[،,]?\s*(?:منظورم|اسمم|نامم|این)|منظورم اینه|اشتباه شد|این نیست|این رو نگفتم)/i]
];

const ENTITY_PATTERNS = [
  ['currency', /(?:دلار|یورو|پوند|درهم|لیر|تتر|USDT|بیت ?کوین|BTC|اتریوم|ETH|سولانا|SOL)/i],
  ['travel', /(?:پرواز|هواپیما|بلیط|بلیت|هتل|سفر|آمریکا|ترکیه|دبی|تهران|ارومیه)/i],
  ['person_name', /(?:اسم(?:م)?|نام(?:م)?)\s*(?:من)?\s*(?:این است\s+|هست\s+|است\s+|ـه\s+|ه\s+)?([\u0600-\u06FF]{2,20})/i],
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

const SECOND_PERSON_DIRECT_STYLE = /(?:بهتون|براتون|کمکتون|با شما|شما رو|شما را|برای شما|از شما|به شما)/gi;
function detectSecondPersonStyle(text) {
  const matches = String(text || '').match(SECOND_PERSON_DIRECT_STYLE) || [];
  return [...new Set(matches.map(x => x.toLowerCase()))];
}

const PRICE_SHORTHAND = /^(?:دلار|یورو|پوند|درهم|لیر|تتر|usdt|بیت\s*کوین|btc|اتریوم|eth|سولانا|sol|پپه|pepe)\s+(?:چی|چنده|قیمت(?:ش|ش\s*)?\s+چنده)\s*[؟?]?$/i;
const QUESTION_WORDS = /(?:چی|چه|چرا|چطور|چگونه|کجا|کی|کِی|کدوم|چند|آیا|میشه|میتونی|می توانی|منظور)/i;
const POLITE = /(?:لطفا|لطفاً|میشه|میتونی|اگر میشه|زحمت|خواهشا|خواهش می کنم)/i;
const URGENT = /(?:فوری|سریع|همین الان|الان انجام بده|عجله|زود)/i;



const PHRASE_PATTERNS = [
  ['greeting', /^(?:سلام|درود|ه[یی]|های|سلامتی|چطوری|خوبی|چه خبر|صبح بخیر|شب بخیر)/i],
  ['thanks', /(?:ممنون|مرسی|دمت گرم|دستت درد نکنه|خیلی لطف کردی|لطف کردی|سپاس)/i],
  ['agreement', /^(?:آره|اره|بله|باشه|اوکی|اوکیه|درسته|حتما|حتماً|قبوله|همینه)/i],
  ['disagreement', /^(?:نه|نخیر|اصلا|ابداً|نه بابا)/i],
  ['frustration', /(?:اعصابم|کلافه|خسته شدم|دیگه بسه|چقدر بد|خرابه|کار نمی کنه|کار نمیکنه)/i],
  ['emphasis', /(?:خیلی|واقعاً|واقعا|اصلاً|اصلا|حتماً|حتما|بیشتر|حداکثر|کامل)/i],
  ['correction', /(?:نه،? منظورم|منظورم اینه|اشتباه شد|غلطه|غلط گفتی|این نیست|من اینو نگفتم)/i],
  ['permission', /(?:اجازه داری|مجاز هستی|میشه|می تونی|میتونی)/i],
  ['preference', /(?:دوست دارم|ترجیح میدم|ترجیح می دهم|میخوام|می خواهم|نمیخوام|نمی خواهم)/i]
];

const SUBJECT_PATTERNS = [
  ['person', /(?:من|تو|اون|او|ایشون|ما|شما|دوستم|همسرم|برادرم|خواهرم)/i],
  ['app', /(?:برنامه|اپ|اپلیکیشن|شاین|گیتهاب|گیت هاب|سایت)/i],
  ['money', /(?:پول|پولم|درآمد|حقوق|قیمت|هزینه|بودجه|سرمایه)/i],
  ['tech', /(?:کد|کدنویسی|خطا|باگ|سرور|API|لینک|کش|نسخه)/i],
  ['travel', /(?:سفر|پرواز|هتل|بلیط|بلیت|آمریکا|ترکیه|دبی)/i],
  ['time', /(?:امروز|فردا|پس فردا|الان|امشب|صبح|شب|بعدا|بعداً)/i]
];

const RELATIONAL_PATTERNS = [
  ['self', /(?:من|مال من|برای من|برام)/i],
  ['assistant', /(?:تو|شاین|دستیار|برنامه)/i],
  ['other', /(?:اون|ایشون|آن شخص|طرف|دوستم|همکارم)/i],
  ['group', /(?:ما|همه|بقیه)/i]
];

const ACTION_VERBS = /(?:انجام|بکن|کن|بده|بگو|پیدا|بگرد|بساز|درست|اصلاح|بررسی|چک|باز|ببند|بخر|رزرو|ارسال|بفرست|ذخیره|پاک|حذف|فعال|غیرفعال|روشن|خاموش|تست)/i;
const FUTURE_OR_INTENT = /(?:میخوام|می خواهم|قراره|قرار است|میخای|می خواهی|میخوای|می خواهی|باید)/i;
const CONDITIONAL = /(?:اگر|اگه|اگ[ه]ر|در صورتی که|اگه شد|اگه تونستی|اگه میشه|اگر می شود)/i;
const EXCLUSION = /(?:فقط|تنها|نه .* بلکه|بدون|به جز|به‌جز|غیر از|جز این|فقط همین|صرفاً|صرفا)/i;


const STICKER_CUES = [
  ['laugh', /(?:😂|🤣|😆|خخخ|دمت گرم|باحال)/i],
  ['sad', /(?:😭|😢|ناراحتم|غمگین|خراب کردم)/i],
  ['love', /(?:❤️|❤|عشقم|فدات|قربونت)/i],
  ['celebrate', /(?:🎉|تبریک|عالیه|بردیم|موفق شد)/i],
  ['angry', /(?:😡|عصبانی|کلافه|اعصابم)/i]
];
function detectStickerCue(text) {
  const hit=STICKER_CUES.find(([type,p])=>p.test(text));
  return hit ? hit[0] : 'none';
}

const TONE_PATTERNS = [
  ['very_casual', /(?:داش|داداش|رفیق|عشقم|دمت گرم|🤣|😂|😎|خفن|باحال|دمت)/i],
  ['casual', /(?:میشه|میتونی|میخوام|برام|یه|بگو|چیکار|چطوری|اوکی|باشه|الان|چی|چنده|چقدره|کجاست)/i],
  ['playful', /(?:😂|🤣|😅|خخخ|شوخی|باحال|کصخ|خل|دیگه|بابا|ولش)/i],
  ['serious', /(?:مهمه|جدی|فوری|ضروری|خطرناک|مشکل|قانونی|پزشکی|پولم)/i],
  ['polite', /(?:لطفا|لطفاً|ممنون|سپاس|خواهش می کنم)/i]
];
function detectTone(text) {
  const hits=TONE_PATTERNS.filter(([,p])=>p.test(text)).map(([t])=>t);
  if (hits.includes('very_casual')) return 'very_casual';
  if (hits.includes('playful')) return 'playful';
  if (hits.includes('serious')) return 'serious';
  if (hits.includes('polite')) return 'polite';
  if (hits.includes('casual')) return 'casual';
  return 'neutral';
}
function shouldJoke(text) {
  return /(?:😂|🤣|😅|خخخ|شوخی|باحال|دمت گرم|داش|داداش)/i.test(text);
}
function detectConversationStyle(text, tone) {
  if (tone === 'serious') return 'serious';
  if (tone === 'polite') return 'polite';
  if (tone === 'very_casual' || tone === 'playful') return 'very_casual';
  if (tone === 'casual') return 'casual';
  if (/(?:خب|ها؟|ها$|پس؟|چی شد|چی داش|یعنی چی|حالا چی|چیکار کنیم|بگو ببینم|یه چیزی بگو|مگه میشه|اوکی؟|درسته؟|نه بابا|بابا)/i.test(text)) return 'very_casual';
  return /[؟?]|(?:چی|چنده|چطوری|الان|میگی|بگو|خب|پس)/i.test(text) ? 'casual' : 'natural';
}

const QUANTITY_WORDS = /(?:یکی|چندتا|چند تا|یه دونه|دو تا|سه تا|همه|هیچ|فقط یکی)/i;
const DISCOURSE_MARKERS = /(?:ولی|اما|البته|راستی|خب|پس|حالا|در ضمن|یعنی|منظورم|درستش اینه|نه اینکه|ها|بابا|داداش|داش)/i;
const DIRECT_REFERENCE = /(?:همون|همینو|همونو|اونو|اینو|اون کار|این کار|قبلی|بالایی|پایینی|همین)/i;
const COLLOQUIAL_ACTION = /(?:یه|یک)\s*(?:کاری|کاریش)\s*(?:بکن|کن)|جمعش\s*کن|رو\s*راه\s*بنداز|بزن\s*تو\s*کار|بیا\s*بریم|بریم\s*سراغ/i;

function detectPhraseTypes(text) {
  return PHRASE_PATTERNS.filter(([,p])=>p.test(text)).map(([type])=>type);
}

function detectSubjects(text) {
  return SUBJECT_PATTERNS.filter(([,p])=>p.test(text)).map(([type])=>type);
}

function detectRelations(text) {
  return RELATIONAL_PATTERNS.filter(([,p])=>p.test(text)).map(([type])=>type);
}

function extractConstraints(text) {
  const constraints=[];
  if (EXCLUSION.test(text)) constraints.push('محدودیت/استثنا');
  if (CONDITIONAL.test(text)) constraints.push('شرط');
  if (/(?:ارزون ترین|ارزان ترین|کمترین قیمت|به صرفه ترین|به‌صرفه‌ترین)/i.test(text)) constraints.push('کمینه هزینه');
  if (/(?:بهترین|بیشترین|قوی ترین|کامل ترین)/i.test(text)) constraints.push('بیشینه کیفیت');
  if (/(?:سریع ترین|هرچه سریع تر|فوری)/i.test(text)) constraints.push('کمینه زمان');
  if (/(?:بدون .*|نمیخوام .*|نمی خواهم .*)/i.test(text)) constraints.push('ممنوعیت');
  return constraints;
}

function detectTemporalIntent(text) {
  if (/(?:همین الان|الان|فوری|سریع)/i.test(text)) return 'immediate';
  if (/(?:امروز)/i.test(text)) return 'today';
  if (/(?:فردا)/i.test(text)) return 'tomorrow';
  if (/(?:بعدا|بعداً|بعدش)/i.test(text)) return 'later';
  if (/(?:قبلاً|قبلا|پیشتر|تا حالا)/i.test(text)) return 'past';
  return 'unspecified';
}

function detectCorrectionTarget(text) {
  const m=text.match(/(?:منظورم|یعنی|نه،?\s*منظورم)\s*(?:این(?:ه| است| هست)?\s*)?(.+)$/i);
  return m ? m[1].trim() : '';
}

function detectComparisonTarget(text) {
  const m=text.match(/(?:بین|میان)\s+(.+?)\s+(?:کدوم|کدام|بهتر|ارزون|ارزان)/i);
  return m ? m[1].trim() : '';
}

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
  if (/^(?:نه[،,]?\s*)?(?:اسمم|نامم|اسم من|نام من)\s+(?:این(?:ه| است| هست)?\s+)?[\u0600-\u06FF]{2,24}\s*$/i.test(canonical)) return { intent:'identity_update', confidence:0.99, candidates:['identity_update','memory_save','statement'] };
  if (/^(?:اسمم|نامم|اسم من|نام من)\s+(?:چیه|چیست|کجاست|یادت هست|یادت مونده|یادت میاد)\s*[؟?]?$/i.test(canonical)) return { intent:'identity_recall', confidence:0.99, candidates:['identity_recall','memory_recall','question'] };
  if (PRICE_SHORTHAND.test(canonical)) return { intent:'live_data', confidence:0.98, candidates:['live_data','question'] };
  const liveNewsIntent = /(?:خبر|اخبار|خبرهای|اخبارِ?)\s+(?:علم|علوم)(?:\s+(?:چی|چیه|چه)\s*(?:میگه|می\s*گه)?)?|(?:علم|علوم)\s+(?:چی|چیه)\s*(?:خبر|میگه|می\s*گه)/i.test(canonical);
  if (liveNewsIntent) return { intent:'search_or_find', confidence:0.98, candidates:['search_or_find','live_web_or_news','question'] };
  const candidates = INTENTS.filter(([,p])=>p.test(canonical)).map(([name])=>name);
  if (candidates.length) {
    const priority = ['memory_save','memory_recall','cancel','clarification','search_or_find','action_request','comparison','live_data','capability_question','explanation','continue_previous'];
    const intent = priority.find(x=>candidates.includes(x)) || candidates[0];
    let confidence = 0.88;
    if (intent === 'continue_previous' && !contextText) confidence = 0.68;
    if (intent === 'continue_previous' && contextText && tokenize(canonical).length > 3 && !REFERENCE_PATTERNS.some(([,p])=>p.test(canonical))) {
      confidence -= 0.08;
    }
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
  if (features.conditional) signals.push('شرط');
  if (features.exclusion) signals.push('استثنا/محدودیت');
  if (features.futureOrIntent) signals.push('نیت/برنامه آینده');
  if (features.hasActionVerb) signals.push('فعل عملی');
  if (features.correctionTarget) signals.push('اصلاح برداشت قبلی');
  if (features.discourseMarker) signals.push('رابط گفتاری/تغییر جهت');
  if (features.colloquialAction) signals.push('درخواست عملی محاوره‌ای');
  if (features.directReference) signals.push('اشاره مستقیم به زمینه');
  if (features.quantityCue) signals.push('قید تعداد');
  if (features.tone && features.tone !== 'neutral') signals.push('لحن '+features.tone);
  if (features.playful) signals.push('فضای شوخی/رفاقتی');
  if (features.stickerCue && features.stickerCue !== 'none') signals.push('استیکر مناسب: '+features.stickerCue);
  if (/[؟?]$/.test(original)) signals.push('سؤال');
  if (original.length < 5) signals.push('پیام کوتاه/وابسته به زمینه');
  if (/(?:خخخ|😂|🤣|😄|😅|haha|lol)/i.test(original)) signals.push('شوخی/واکنش');
  return signals;
}

function resolveReference(original, canonical, contextText) {
  const hit = REFERENCE_PATTERNS.find(([type,p])=>p.test(original));
  if (!hit) return null;
  const lines=String(contextText||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const recent=lines.slice(-20).filter(line=>!/^[-•]?\s*\[/.test(line));
  const userLines=recent.filter(line=>/(?:کاربر|user|^user\s*:|^کاربر\s*:)/i.test(line));
  const actionLike=userLines.filter(line=>/(?:بکن|کن|پیدا|بگرد|بخر|رزرو|باز|بفرست|ارسال|درست|بررسی|چک|بساز|انجام|میخوام|می خواهم|میخام)/i.test(line));
  const candidate=((actionLike[actionLike.length-1]||userLines[userLines.length-1]||recent[recent.length-1])||'').slice(-1200);
  if (!candidate) return { type:'unresolved', confidence:0.35, trigger:hit[0], note:'مرجع قبلی تشخیص داده شد اما زمینه کافی وجود ندارد.' };
  return { type:hit[0], confidence:0.93, candidate, note:'مرجع با اولویت دادن به آخرین درخواست کاربر حل شد.' };
}

function detectConversationRoles(text, contextText='') {
  const value=String(text||'').trim();
  const context=String(contextText||'').trim();

  const rolePatterns = {
    assistantLabel: /(?:^|\n)\s*(?:شاین|shayn|assistant|دستیار|ai)\s*[:：-]/i,
    userLabel: /(?:^|\n)\s*(?:کاربر|user|من|من\s*گفتم)\s*[:：-]/i,
    assistantMention: /(?:شاین|دستیار|assistant)\s+(?:گفت|گفته|جواب داد|جوابش|نوشت|این(?:و| را)? گفت)/i,
    userMention: /(?:من|کاربر)\s+(?:گفتم|گفت|نوشتم|پرسیدم|فرستادم)/i,
    quotedAssistantText: /(?:یه لحظه،|منبع زنده|جواب نداد|نتونستم|نتونست|در حال پردازش|پاسخی دریافت نشد|جست‌وجوی اینترنت|قیمت لحظه‌ای|پاسخ شاین)/i,
    quoteFrame: /(?:این(?:و| رو)? گفت|اینو جواب داد|این جوابش بود|جوابش این بود|شاین گفت|شاین جواب داد|شاین نوشت|گفت که|جواب داد که)/i
  };

  const labeledAssistant=rolePatterns.assistantLabel.test(value);
  const labeledUser=rolePatterns.userLabel.test(value);
  const assistantMention=rolePatterns.assistantMention.test(value);
  const userMention=rolePatterns.userMention.test(value);
  const quotedReply=rolePatterns.quotedAssistantText.test(value);
  const quoteFrame=rolePatterns.quoteFrame.test(value);

  let currentRole='user_message';
  if (labeledAssistant && !labeledUser) currentRole='quoted_assistant_message';
  else if (labeledUser && !labeledAssistant) currentRole='quoted_user_message';
  else if (assistantMention || quoteFrame || (quotedReply && !userMention)) currentRole='likely_quoted_assistant_message';

  const contextRoles=[];
  if (/(?:^|\n)\s*(?:کاربر|user|من)\s*[:：-]/im.test(context)) contextRoles.push('user');
  if (/(?:^|\n)\s*(?:شاین|shayn|assistant|دستیار|ai)\s*[:：-]/im.test(context)) contextRoles.push('assistant');

  const roleSignals=[];
  if (currentRole!=='user_message') roleSignals.push('متن فعلی احتمالاً نقل‌قول/گزارش یک نوبت قبلی است');
  if (assistantMention || quoteFrame) roleSignals.push('کاربر صریحاً به پاسخ شاین اشاره کرده');
  if (contextRoles.includes('user') && contextRoles.includes('assistant')) roleSignals.push('زمینه شامل نوبت‌های هر دو طرف است');

  const metaQuestion = /(?:چرا|چطور|چگونه|یعنی چی|منظورش|منظور شاین|این جواب|این حرف|این پیام|این متن|چی میگه|چرا اینطوری|چرا اینجوری)/i.test(value);
  const isReportAboutAssistant = currentRole!=='user_message' && metaQuestion;
  const isUserCorrectingAssistant = /(?:جوابش اشتباهه|شاین اشتباه گفت|شاین غلط گفت|این جواب غلطه|این درست نیست|چرا اینو گفت|اینطوری جواب نده|نباید اینو میگفت)/i.test(value);

  return {
    currentRole,
    contextRoles,
    roleSignals,
    quoted:currentRole!=='user_message',
    metaQuestion,
    isReportAboutAssistant,
    isUserCorrectingAssistant
  };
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
  const conversationRoles=detectConversationRoles(originalText,contextText);
  const intentInfo=detectIntent(canonicalText,contextText);
  const entities=extractEntities(canonicalText);
  const keywords=extractKeywords(canonicalText);
  const reference=resolveReference(originalText,canonicalText,contextText);
  const idioms=IDIOMS.filter(([p])=>p.test(originalText)).map(([,label])=>label);
  const features={
    negated:NEGATION.test(originalText),
    polite:POLITE.test(originalText),
    urgent:URGENT.test(originalText),
    questionType:detectQuestionType(originalText),
    phraseTypes:detectPhraseTypes(originalText),
    subjects:detectSubjects(originalText),
    relations:detectRelations(originalText),
    constraints:extractConstraints(originalText),
    temporalIntent:detectTemporalIntent(originalText),
    conditional:CONDITIONAL.test(originalText),
    futureOrIntent:FUTURE_OR_INTENT.test(originalText),
    hasActionVerb:ACTION_VERBS.test(originalText),
    exclusion:EXCLUSION.test(originalText),
    correctionTarget:detectCorrectionTarget(originalText),
    comparisonTarget:detectComparisonTarget(originalText),
    discourseMarker:DISCOURSE_MARKERS.test(originalText),
    colloquialAction:COLLOQUIAL_ACTION.test(originalText),
    directReference:DIRECT_REFERENCE.test(originalText),
    quantityCue:QUANTITY_WORDS.test(originalText),
    tone:detectTone(originalText),
    conversationStyle:detectConversationStyle(originalText, detectTone(originalText)),
    playful:shouldJoke(originalText),
    stickerCue:detectStickerCue(originalText),
    conversationRole:conversationRoles.currentRole,
    contextRoles:conversationRoles.contextRoles,
    quotedMessage:conversationRoles.quoted,
    metaQuestion:conversationRoles.metaQuestion,
    isReportAboutAssistant:conversationRoles.isReportAboutAssistant,
    isUserCorrectingAssistant:conversationRoles.isUserCorrectingAssistant
  };
  const speechAct=detectSpeechAct(originalText,canonicalText,intentInfo.intent);
  const analysis={intent:intentInfo.intent,confidence:intentInfo.confidence,entities,keywords,reference};
  const ambiguity=detectAmbiguity(originalText,analysis,contextText);
  const signals=detectSignals(originalText,canonicalText,contextText,features);
  if(reference) signals.push('حل ارجاع');
  if(idioms.length) signals.push('اصطلاح/کنایه');
  if(ambiguity.isAmbiguous) signals.push('ابهام احتمالی');
  const confidence=Math.max(0,Math.min(0.99,intentInfo.confidence+(contextText?.length?0.04:0)+(reference?.confidence?0.02:0)));
  const phraseTypes=features.phraseTypes, subjects=features.subjects, relations=features.relations;
  const semanticSummary=[
    'نیت: '+intentInfo.intent,
    intentInfo.intent==='identity_update'?'قانون هویت: نام/اطلاعات هویتی را از کل عبارت استخراج و به‌عنوان یک مقدار واحد در حافظه ثبت یا اصلاح کن.':'',
    intentInfo.intent==='identity_recall'?'قانون هویت: پاسخ باید از حافظه کاربر بازیابی شود؛ هیچ واژه‌ای از خود سؤال را به‌عنوان نام فرض نکن.':'',
    'کنش گفتاری: '+speechAct,
    features.questionType!=='none'?'نوع سؤال: '+features.questionType:'',
    entities.length?'موجودیت‌ها: '+entities.map(e=>e.type+'='+e.value).join('، '):'',
    reference?'مرجع: '+(reference.candidate||reference.type):'',
    idioms.length?'اصطلاح: '+idioms.join('، '):'',
    features.negated?'منفی/عدم درخواست':'',
    features.urgent?'فوری':'',
    phraseTypes.length?'نوع گفتار: '+phraseTypes.join('، '):'',
    subjects.length?'موضوع: '+subjects.join('، '):'',
    relations.length?'رابطه/مرجع شخصی: '+relations.join('، '):'',
    features.constraints.length?'محدودیت‌ها: '+features.constraints.join('، '):'',
    features.temporalIntent!=='unspecified'?'زمان: '+features.temporalIntent:'',
    features.conditional?'شرطی':'',
    features.correctionTarget?'اصلاح هدف: '+features.correctionTarget:'',
    features.comparisonTarget?'موضوع مقایسه: '+features.comparisonTarget:'',
    features.discourseMarker?'رابط گفتاری/تغییر جهت':'',
    features.colloquialAction?'درخواست عملی محاوره‌ای':'',
    features.directReference?'اشاره مستقیم به زمینه':'',
    features.quantityCue?'قید تعداد':'',
    features.tone && features.tone!=='neutral'?'لحن '+features.tone:'',
    features.conversationStyle && features.conversationStyle!=='natural'?'سبک پاسخ: '+features.conversationStyle:'',
    features.playful?'فضای شوخی/رفاقتی':'',
    features.stickerCue && features.stickerCue!=='none'?'استیکر مناسب: '+features.stickerCue:'',
    conversationRoles.currentRole!=='user_message'?'نقش پیام: '+conversationRoles.currentRole:'',
    conversationRoles.contextRoles.length?'نقش‌های موجود در زمینه: '+conversationRoles.contextRoles.join('، '):'',
    conversationRoles.metaQuestion?'کاربر درباره پاسخ/متن قبلی شاین سؤال می‌کند':'',
    conversationRoles.isUserCorrectingAssistant?'کاربر در حال اصلاح/اعتراض به پاسخ شاین است':''
  ].filter(Boolean).join(' | ');
  return {
    originalText,canonicalText,intent:intentInfo.intent,confidence,
    intentCandidates:intentInfo.candidates,signals,entities,keywords,idioms,reference,
    speechAct,questionType:features.questionType,negated:features.negated,
    polite:features.polite,urgent:features.urgent,ambiguity,
    phraseTypes:features.phraseTypes,subjects:features.subjects,relations:features.relations,
    constraints:features.constraints,temporalIntent:features.temporalIntent,
    conditional:features.conditional,futureOrIntent:features.futureOrIntent,
    hasActionVerb:features.hasActionVerb,exclusion:features.exclusion,
    discourseMarker:features.discourseMarker,colloquialAction:features.colloquialAction,
    directReference:features.directReference,quantityCue:features.quantityCue,tone:features.tone,playful:features.playful,stickerCue:features.stickerCue,
    conversationRole:conversationRoles.currentRole,contextRoles:conversationRoles.contextRoles,quotedMessage:conversationRoles.quoted,
    metaQuestion:conversationRoles.metaQuestion,isReportAboutAssistant:conversationRoles.isReportAboutAssistant,isUserCorrectingAssistant:conversationRoles.isUserCorrectingAssistant,
    correctionTarget:features.correctionTarget,comparisonTarget:features.comparisonTarget,
    needsClarification:ambiguity.isAmbiguous && ambiguity.confidence>=0.68,
    semanticSummary
  };
}


function translateToCore(input, options = {}) {
  const result = understand(input, options);
  const canonical = String(result.canonicalText || input || '').trim();
  const semanticInstruction = [
    'درخواست استانداردشده کاربر: ' + canonical,
    'متن اصلی کاربر را هم حفظ کن؛ استانداردسازی فقط برای فهم و مسیریابی است و نباید جزئیات، لحن، نفی یا محدودیت‌ها را حذف کند.',
    'اگر کاربر محاوره‌ای حرف زده، منظور گفتاری او را بفهم و پاسخ را هم با فارسی محاوره‌ای طبیعی و محترمانه بده؛ از خطاب رسمیِ «شما/کمکتان» و جمله‌های قالبی مثل «چگونه می‌توانم کمکتان کنم؟» دوری کن.',
    result.semanticSummary ? 'برداشت معنایی: ' + result.semanticSummary : '',
    result.reference?.candidate ? 'مرجع زمینه: ' + result.reference.candidate : '',
    result.needsClarification ? 'هشدار: بخشی از درخواست مبهم است.' : ''
  ].filter(Boolean).join('\n');
  return {
    ...result,
    translatedText: canonical,
    semanticInstruction,
    meaningEnvelope: preserveMeaningEnvelope(input, canonical),
    semanticEntities: result.entities || [],
    speechAct: result.speechAct || 'statement',
    needsClarification: !!result.needsClarification
  };
}

function translateFromCore(output, userInput = '', options = {}) {
  let text = String(output ?? '').trim();
  if (!text) return '';
  const source = String(userInput || '').trim();
  const style = detectConversationStyle(source, detectTone(source));

  // Output-side translation: turn common formal Persian constructions into
  // natural chat Persian without changing facts, numbers, names, URLs or intent.
  const replacements = [
    [/می‌توانم/g, 'می‌تونم'],
    [/نمی‌توانم/g, 'نمی‌تونم'],
    [/می‌خواهم/g, 'می‌خوام'],
    [/نمی‌خواهم/g, 'نمی‌خوام'],
    [/می‌شود/g, 'می‌شه'],
    [/نمی‌شود/g, 'نمی‌شه'],
    [/می‌باشد/g, 'هست'],
    [/نمی‌باشد/g, 'نیست'],
    [/در حال حاضر/g, 'الان'],
    [/در صورت امکان/g, 'اگه بشه'],
    [/در صورتی که/g, 'اگه'],
    [/چگونه/g, 'چطوری'],
    [/چه زمانی/g, 'کی'],
    [/لطفاً/g, 'لطفاً'],
    [/خواهید/g, 'می‌خوای'],
    [/می‌خواهید/g, 'می‌خوای'],
    [/خواهید بود/g, 'می‌شی'],
    [/میتوانید/g, 'می‌تونید'],
    [/می‌توانید/g, 'می‌تونید'],
    [/نمی‌توانید/g, 'نمی‌تونید'],
    [/امکان‌پذیر نیست/g, 'نمی‌شه'],
    [/امکان پذیر نیست/g, 'نمی‌شه'],
    [/اطلاع دهید/g, 'بگو'],
    [/توضیح دهید/g, 'توضیح بده'],
    [/ارسال کنید/g, 'بفرست'],
    [/انجام دهید/g, 'انجام بده'],
    [/بررسی کنید/g, 'بررسی کن'],
    [/مشاهده کنید/g, 'ببین'],
    [/قرار دارد/g, 'هست'],
    [/قرار گرفته است/g, 'هست'],
    [/می‌گردد/g, 'می‌شه'],
    [/استفاده نمایید/g, 'استفاده کن'],
    [/اقدام نمایید/g, 'اقدام کن'],
    [/مورد بررسی قرار دهید/g, 'بررسی کن'],
    [/با کمال میل/g, 'حتماً'],
    [/در خدمت شما هستم/g, 'در خدمتم'],
    [/خواهشمندم/g, 'لطفاً'],
    [/چگونه می‌توانم به شما کمک کنم[؟?]?/g, 'چطوری می‌تونم کمکت کنم؟'],
    [/چطور می‌توانم کمکتان کنم[؟?]?/g, 'چطوری می‌تونم کمکت کنم؟'],
    [/چگونه می‌توانم کمکتان کنم[؟?]?/g, 'چطوری می‌تونم کمکت کنم؟'],
    [/در چه زمینه‌ای می‌توانم(?: به شما)? کمک کنم[؟?]?/g, 'چی لازم داری؟'],
    [/چه کمکی از دستم برمی‌آید[؟?]?/g, 'بگو ببینم چی لازم داری؟'],
    [/کمکتون کنم/g, 'کمکت کنم'],
    [/به شما بگم/g, 'بهت بگم'],
    [/به شما بگویم/g, 'بهت بگم'],
    [/برای شما/g, 'برات'],
    [/از شما/g, 'از تو'],
    [/با شما/g, 'با تو'],
    [/شما را/g, 'تو رو'],
    [/شما رو/g, 'تو رو']
  ];
  if (style !== 'serious') {
    for (const [pattern, replacement] of replacements) text = text.replace(pattern, replacement);
    text = text.replace(/^(?:سلام!\s*)?چه کمکی از دستم برمی‌آید[؟?]?$/u, 'بگو ببینم چی می‌خوای؟');
    text = text.replace(/^(?:سلام!\s*)?چطور می‌توانم کمکتان کنم[؟?]?$/u, 'بگو ببینم چی کار داری؟');
  }
  return text.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// Translator-core language pack: Persian writing, register, grammar, orthography,
// colloquial speech, idioms, discourse, punctuation, and output-style control.
// This is linguistic guidance only; the central core remains responsible for decisions.
const PERSIAN_LANGUAGE_PACK = Object.freeze({
  registers: ['محاوره‌ای','نیمه‌رسمی','رسمی','اداری','علمی','خبری','روایی','ادبی','کهن','فنی'],
  orthography: {
    ezafe: 'اضافه در نوشتار با «ـهٔ/هٔ» یا ساخت طبیعی جمله حفظ شود؛ از نیم‌فاصله و فاصله‌گذاری بی‌دلیل پرهیز شود.',
    halfSpace: ['می‌','نمی‌','ها','های','تر','ترین','ام','ات','اش','مان','تان','شان','گر','گاه','نامه'],
    arabicLetters: {'ي':'ی','ى':'ی','ك':'ک','ۀ':'هٔ','ة':'ه','ؤ':'و','إ':'ا','أ':'ا'},
    punctuation: ['،','؛','؟','!','.',':','«»','( )','—'],
    digits: 'اعداد را بسته به زمینه می‌توان فارسی یا لاتین نگه داشت؛ اعداد، کدها، URL و شناسه‌ها نباید بی‌دلیل تغییر کنند.'
  },
  grammar: {
    sentenceOrder: 'ترتیب طبیعی فارسی معمولاً فاعل + مفعول/متمم + فعل است؛ اما جابه‌جایی برای تأکید، لحن و ادبیات مجاز است.',
    clitics: 'ضمیرهای پی‌بستی و شناسه‌ها باید با نقش دستوری و فعل سازگار باشند.',
    negation: 'منفی‌سازی با «نـ/نمی‌» و ساخت‌های «نیست/نباشد» بر اساس زمان و وجه انجام شود.',
    tense: ['حال اخباری','حال استمراری','گذشته ساده','گذشته استمراری','گذشته نقلی','گذشته بعید','آینده','مضارع التزامی'],
    mood: ['اخباری','التزامی','امری','شرطی','احتمالی'],
    agreement: 'فاعل، فعل و ضمیر از نظر شخص و شمار هماهنگ شوند.',
    transitivity: 'تفاوت فعل‌های لازم، متعدی و سببی حفظ شود؛ «را» در جای درست مفعول معین به کار رود.',
    ezafe: 'اضافه و صفت‌گذاری باید معنای عبارت را حفظ کند و از ابهام نحوی جلوگیری شود.',
    questions: ['پرسشی با واژه پرسشی','بله/خیر','انتخابی','تأییدی','پرسش غیرمستقیم'],
    conditionals: ['اگر/اگه','در صورتی که','چنانچه','مگر اینکه'],
    reportedSpeech: 'نقل‌قول مستقیم و غیرمستقیم از هم تفکیک شوند و زمان و ضمیر بی‌دلیل تغییر نکند.'
  },
  colloquial: {
    principles: [
      'محاوره‌ای بودن یعنی طبیعی و گفتاری بودن، نه شکسته‌نویسی افراطی.',
      'معنی، نیت، محدودیت، عدد، نام و زمان پیام حفظ شود.',
      'لحن کاربر بازتاب داده شود؛ صمیمی بودن نباید به بی‌احترامی تبدیل شود.',
      'برای کاربر فارسی‌زبان، واژه‌های رایج و طبیعی بر معادل‌های کتابی ترجیح داده شوند.',
      'در متن جدی، پزشکی، حقوقی، مالی یا فنی، صمیمیت نباید دقت را کم کند.'
    ],
    commonForms: {
      'می‌خواهم':'می‌خوام','نمی‌خواهم':'نمی‌خوام','می‌توانم':'می‌تونم','نمی‌توانم':'نمی‌تونم',
      'می‌توانی':'می‌تونی','می‌شود':'می‌شه','نمی‌شود':'نمی‌شه','چگونه':'چطوری',
      'چه کاری':'چی کار','برای من':'برام','برای تو':'برات','برای شما':'براتون',
      'را':'رو','است':'هست','این را':'اینو','آن را':'اونو','همان را':'همونو',
      'می‌خواهم بدانم':'می‌خوام بدونم','اطلاع بدهید':'بگو','انجام دهید':'انجام بده'
    }
  },
  style: {
    friendly: ['صمیمی','طبیعی','کوتاه و روشن','بدون تکلف'],
    serious: ['دقیق','شفاف','بدون شوخی نامتناسب','اصطلاحات درست'],
    formal: ['مودبانه','ساختارمند','بدون شکسته‌نویسی افراطی'],
    literary: ['تصویری','موسیقایی','استعاری در صورت درخواست','وفادار به معنای متن'],
    technical: ['دقیق','کم‌ابهام','حفظ نام API، کد، نسخه و شناسه'],
    news: ['خنثی','منبع‌محور','تفکیک خبر از تحلیل'],
    academic: ['تعریف دقیق','استدلال منظم','تفکیک ادعا، شواهد و نتیجه']
  },
  discourse: [
    'سلام و احوالپرسی','تشکر','عذرخواهی','درخواست','دستور','پیشنهاد','اعتراض',
    'اصلاح','تأیید','رد','تردید','تعجب','شوخی','طعنه','کنایه','همدلی',
    'هشدار','شرط','نتیجه‌گیری','جمع‌بندی','تغییر موضوع','ارجاع به زمینه'
  ],
  idiomHandling: [
    'اصطلاح را لفظ‌به‌لفظ ترجمه نکن؛ معنای کاربردی آن را استخراج کن.',
    'کنایه را از معنای ظاهری جدا کن.',
    'شوخی، طعنه و اغراق را با توجه به زمینه تشخیص بده.',
    'اگر اصطلاح چندمعناست، زمینه مکالمه را اولویت بده.',
    'برای ترجمه بین زبان‌ها، معادل طبیعی مقصد را بر ترجمه کلمه‌به‌کلمه ترجیح بده.'
  ],
  translationPrinciples: [
    'وفاداری به معنا و نیت بر وفاداری لفظی مقدم است.',
    'هیچ عدد، نام، تاریخ، واحد، URL، کد یا شناسه‌ای بدون دلیل تغییر نکند.',
    'ضمیر، زمان، وجه، نفی، شرط و میزان قطعیت حفظ شود.',
    'ابهام را به‌عنوان ابهام نگه دار؛ چیزی را از خودت اضافه نکن.',
    'سبک مقصد باید طبیعی و بومی باشد.',
    'در متن تخصصی، اصطلاح استاندارد تخصص حفظ شود.',
    'در صورت وجود چند ترجمه معتبر، طبیعی‌ترین گزینه با توجه به زمینه انتخاب شود.'
  ],
  proofreading: [
    'غلط املایی و فاصله‌گذاری اصلاح شود.',
    'نیم‌فاصله‌های رایج اصلاح شوند.',
    'نشانه‌گذاری و پاراگراف‌بندی خوانا شود.',
    'فاعل و فعل و مرجع ضمیر بررسی شوند.',
    'تکرار، ابهام و جمله‌های بیش از حد سنگین کاهش یابد، بدون تغییر معنا.',
    'لحن و سبک نویسنده حفظ شود مگر کاربر درخواست بازنویسی کرده باشد.'
  ],
  safetyOfMeaning: [
    'در بازنویسی، اطلاعات جدید جعل نکن.',
    'در ترجمه، حذف یا اضافه معنایی عمدی ممنوع است مگر کاربر خواسته باشد.',
    'در متن حساس، قطعیت ادعا را بیشتر یا کمتر از اصل نکن.',
    'نام اشخاص، برندها، مکان‌ها و اصطلاحات خاص را با توجه به زمینه حفظ کن.'
  ]
});

function classifyRegister(text='') {
  const t=String(text);
  if (/(?:می‌باشد|خواهشمند|لذا|بدین|مقتضی|اینجانب|نامبرده|احتراماً)/u.test(t)) return 'رسمی';
  if (/(?:می‌خوام|میشه|میتونی|چیکار|چطوری|برام|داداش|داش|عشقم|دمت)/u.test(t)) return 'محاوره‌ای';
  if (/(?:فرضیه|متغیر|روش‌شناسی|نتیجه‌گیری|منبع|ارجاع)/u.test(t)) return 'علمی';
  if (/(?:API|HTTP|JSON|JavaScript|کد|نسخه|خطا|سرور)/i.test(t)) return 'فنی';
  return 'خنثی';
}

function preserveMeaningEnvelope(source='', target='') {
  const text=String(source||'');
  return {
    numbers:(text.match(/[-+]?\d+(?:[.,]\d+)?/g)||[]),
    urls:(text.match(/(?:https?:\/\/|www\.)\S+/gi)||[]),
    latinTokens:(text.match(/\b[A-Za-z][A-Za-z0-9._:/-]*\b/g)||[]),
    negated:NEGATION.test(text),
    conditional:CONDITIONAL.test(text),
    sourceRegister:classifyRegister(text),
    targetRegister:classifyRegister(target)
  };
}

function applyNaturalPersianStyle(text='', options={}) {
  let out=String(text||'').trim();
  const register=options.register || classifyRegister(options.source || '');
  if (register==='محاوره‌ای' || options.colloquial) {
    for (const [formal,natural] of Object.entries(PERSIAN_LANGUAGE_PACK.colloquial.commonForms)) {
      out=out.replace(new RegExp(formal.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'),natural);
    }
  }
  out=out
    .replace(/[ ]+([،؛؟!])/g,'$1')
    .replace(/([،؛])(?=[^ \n])/g,'$1 ')
    .replace(/ {2,}/g,' ')
    .replace(/\n{3,}/g,'\n\n')
    .trim();
  return out;
}

export const colloquialUnderstanding={
  normalize:normalizeBasic,
  canonicalize:normalizeBasic,
  understand,
  extractEntities,
  extractKeywords,
  translateToCore,
  translateFromCore,
  languagePack:PERSIAN_LANGUAGE_PACK,
  classifyRegister,
  preserveMeaningEnvelope,
  applyNaturalPersianStyle
};

