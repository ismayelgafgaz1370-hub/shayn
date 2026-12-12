// Shayn Interface Input Core v2
// لایه‌ی واسط بین «چت کاربر» و «Shayn Core».
// فقط می‌فهمد، دسته‌بندی می‌کند و درخواست را شفاف می‌نویسد؛
// خودش پاسخ نمی‌دهد و هیچ ابزار/سرویسی را اجرا نمی‌کند.
// لایهٔ فهم زبان، دستور زبان و دستور نوشتار در همین مرز ورودی اعمال می‌شود.

import { colloquialUnderstanding } from './colloquialUnderstanding.js?v=436';
import { shaynReasoningCore } from './shaynReasoningCore.js?v=2180';

// مرز نرمال‌سازی محاوره‌ای: متن اصلی دست‌نخورده می‌ماند و فقط نسخهٔ فهم هسته استاندارد می‌شود.
const normalizeText = (value) => {
  let text = String(value ?? '')
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u200d\u200c]/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ').trim();

  // محاورهٔ رایج فارسی → شکل استانداردِ قابل فهم برای Core 1، بدون تغییر معنی یا لحن.
  const colloquialPairs = [
    [/\bمی\s*خوام\b/gi, 'می‌خواهم'], [/\bمی\s*خای\b/gi, 'می‌خواهی'], [/\bمی\s*خوای\b/gi, 'می‌خواهی'],
    [/\bمی\s*خواد\b/gi, 'می‌خواهد'], [/\bمی\s*خوایم\b/gi, 'می‌خواهیم'], [/\bمی\s*خوان\b/gi, 'می‌خواهند'],
    [/\bنمی\s*خوام\b/gi, 'نمی‌خواهم'], [/\bنمی\s*خوای\b/gi, 'نمی‌خواهی'], [/\bنمی\s*خواد\b/gi, 'نمی‌خواهد'],
    [/\bمی\s*تونم\b/gi, 'می‌توانم'], [/\bمی\s*تونی\b/gi, 'می‌توانی'], [/\bمی\s*تونه\b/gi, 'می‌تواند'],
    [/\bمی\s*تونیم\b/gi, 'می‌توانیم'], [/\bنمیشه\b/gi, 'نمی‌شود'], [/\bمیشه\b/gi, 'می‌شود'],
    [/\bمی\s*شه\b/gi, 'می‌شود'], [/\bچیکار\b/gi, 'چه کار'], [/\bچطوری\b/gi, 'چگونه'],
    [/\bمی\s*خای\b/gi, 'می‌خواهی'], [/\bمی\s*خایم\b/gi, 'می‌خواهیم'],
    [/\bمی\s*دونم\b/gi, 'می‌دانم'], [/\bنمی\s*دونم\b/gi, 'نمی‌دانم'],
    [/\bمی\s*دونی\b/gi, 'می‌دانی'], [/\bنمی\s*دونی\b/gi, 'نمی‌دانی'],
    [/\bمی\s*دونه\b/gi, 'می‌داند'], [/\bمی\s*خونه\b/gi, 'می‌خواند'],
    [/\bمی\s+می(?:‌|\\s)+/gi, 'می‌'],
    [/\bنمی\s+نمی(?:‌|\\s)+/gi, 'نمی‌']
  ];
  for (const [pattern, replacement] of colloquialPairs) text = text.replace(pattern, replacement);

  // نیم‌فاصلهٔ استاندارد برای پیشوندهای فعلی؛ فقط وقتی «می/نمی» واقعاً بخشی از فعل است.
  text = text
    .replace(/\b(می|نمی)\s+([آ-ی]{2,})/gi, '$1‌$2')
    .replace(/\s+([،؛؟!,.])/g, '$1')
    .replace(/([،؛؟!,.])(?=[آ-یA-Za-z])/g, '$1 ')
    .replace(/\s+/g, ' ').trim();
  return text;
};

const hasAny = (text, pattern) => pattern.test(text);

// استاندارد جامع زبان و نگارش فارسی در مرز ورودی.
// این لایه فقط فهم و استانداردسازی ورودی را انجام می‌دهد؛ متن اصلی کاربر حفظ می‌شود.
const PERSIAN_LANGUAGE_RULES = [
  'زبان پایه: فارسی معیار و طبیعی؛ از ساختارهای ترجمه‌زده و ترتیب واژه‌های بیگانه پرهیز شود.',
  'املاء: ی و ک فارسی، شکل درست واژه‌ها و املای معیار تشخیص داده شود.',
  'فاصله‌گذاری: فاصله و نیم‌فاصله در پیشوندها، پسوندها، فعل‌های مرکب و ترکیبات درست تفسیر شود.',
  'نشانه‌گذاری: ویرگول فارسی، نقطه‌ویرگول، پرسش و پایان جمله از نظر معنایی درست تشخیص داده شوند.',
  'نقل‌قول: عبارت‌های نقل‌شده و نام‌ها از متن پیرامون تفکیک شوند.',
  'دستور زبان: فاعل، مفعول، فعل، صفت، قید، متمم، وابسته‌ها، زمان و وجه حفظ شوند.',
  'فعل: زمان، شخص، منفی، امری، شرطی و قصد انجام کار از دست نرود.',
  'ضمیر و ارجاع: «من، تو، او، ما، شما، این، آن، همون، اونو، ش، ت، م، رو، و» بر اساس بافت تفسیر شوند.',
  'محاوره: عبارت‌هایی مانند «می‌خوام، چیکار، یه، رو، واسه، برام، همونو، خب» به معنی معیارشان نگاشت شوند، بدون حذف لحن.',
  'ابهام: بافت جمله‌های قبل و بعد بررسی شود و فقط در صورت نیاز واقعی درخواست شفاف‌سازی شود.',
  'ادبیات: استعاره، تشبیه، کنایه، مجاز، طنز، طعنه، اغراق، ضرب‌المثل، شعر و نثر ادبی معنایی تفسیر شوند؛ نه صرفاً تحت‌اللفظی.',
  'انشا و نگارش: هدف، مخاطب، لحن، موضوع، انسجام، پیوستگی، مقدمه، بدنه و نتیجه‌گیری درک شوند.',
  'لحن: رسمی، نیمه‌رسمی، دوستانه، محاوره‌ای، اداری، علمی، دانشگاهی، ادبی، خبری و فنی از هم تشخیص داده شوند.',
  'سبک: سبک درخواستی کاربر حفظ شود و سبک پیش‌فرض به او تحمیل نشود.',
  'بازنویسی: اصلاح نگارشی نباید معنا، موضع، عدد، نام، زمان، شرط یا محدودیت کاربر را تغییر دهد.',
  'ترجمه: معنا حفظ شود و فارسی خروجی طبیعی و غیرتحت‌اللفظی باشد.',
  'عدد و واحد: اعداد، تاریخ‌ها، درصدها، واحدها و مقادیر دقیق بدون تغییر منتقل شوند.',
  'علمی و فنی: فرمول، نماد، کد، نام متغیر و اصطلاح تخصصی نباید با قواعد نثر فارسی خراب شوند.',
  'ساختار: پرسش چندبخشی، شرط‌ها، استثناها، اولویت‌ها و خواسته‌های ضمنی جداگانه تشخیص داده شوند.',
  'انسجام: ارجاع‌ها و جمله‌های وابسته با توجه به بافت کامل تفسیر شوند.',
  'اصل امانت: متن اصلی کاربر حفظ شود و normalizedText فقط نمایش استانداردشده برای فهم هسته باشد.'
];

const INPUT_UNDERSTANDING_RULES = [
  'معنای جمله بر ظاهر واژه‌ها مقدم است؛ محاوره، زبان شکسته و زبان رسمی به معنای واقعی تفسیر شوند.',
  'بافت برای فهم «این»، «اون»، «همونو»، «قبلی»، «همین» و ضمیرها در نظر گرفته شود.',
  'پرسش، درخواست، دستور، پیشنهاد، اعتراض، اصلاح، تأیید، رد و بیان نظر تفکیک شوند.',
  'نیت، موضوع، هدف، عمل مورد انتظار، خروجی مورد انتظار و محدودیت‌ها جداگانه تشخیص داده شوند.',
  'لحن و سبک تشخیص داده شوند، اما هیچ سبک یا لحنی به کاربر تحمیل نشود.',
  'استعاره، تشبیه، کنایه، طعنه، طنز، مجاز، اغراق، ضرب‌المثل، شعر و زبان نمادین با بافت تفسیر شوند.',
  'ساختار انشا و نگارش از نظر موضوع، مخاطب، هدف، انسجام، پیوستگی و ترتیب ایده‌ها فهم شود.',
  'درخواست ویرایش، بازنویسی، خلاصه‌سازی، گسترش یا تغییر لحن به‌عنوان نوع درخواست تشخیص داده شود؛ بدون تولید متن در این لایه.',
  'اصلاح بعدی کاربر بر برداشت قبلی اولویت دارد.',
  'شرط‌ها و محدودیت‌هایی مانند «فقط»، «حتماً»، «نباید»، «بدون»، «قبل از»، «بعد از»، «اگر» و «مگر» حفظ شوند.',
  'نام، عدد، تاریخ، واحد، فرمول، کد، اصطلاح تخصصی و نقل‌قول در فهم ورودی تغییر معنایی پیدا نکنند.',
  'اطلاعاتی که در ورودی وجود ندارد حدس زده نشود.'
];

function analyzeInputUnderstanding(originalText, classification, semanticAnalysis, context = {}) {
  const text = String(originalText || '');
  const previous = Array.isArray(context.previousMessages)
    ? context.previousMessages.map(x => String(x?.content ?? x ?? '')).join('\n')
    : String(context.previousText || '');
  const questionType = /(?:چرا|چطور|چگونه|چه زمانی|کجا|کی|کدام|چند|چه کسی|چیست|چیه)\b/i.test(text) || /[؟?]\s*$/.test(text)
    ? 'question' : 'non_question';
  const speechAct =
    /(?:لطفاً|لطفا|بده|بیار|بساز|درست کن|انجام بده|چک کن|بررسی کن)\b/i.test(text) ? 'request_or_command' :
    /(?:منظورم|یعنی|نه[،,]?)/i.test(text) ? 'correction_or_update' :
    questionType === 'question' ? 'question' : 'statement';
  const constraints = [];
  for (const [label, pattern] of [
    ['فقط', /\bفقط\b/i], ['حتماً', /\b(?:حتماً|حتما)\b/i], ['نباید', /\bنباید\b/i],
    ['بدون', /\bبدون\b/i], ['قبل از', /\bقبل\s+از\b/i], ['بعد از', /\bبعد\s+از\b/i],
    ['اگر', /\bاگر\b/i], ['مگر', /\bمگر\b/i], ['تا وقتی', /\bتا\s+وقتی\b/i]
  ]) if (pattern.test(text)) constraints.push(label);
  const register =
    /(?:محترم|خواهشمندم)/i.test(text) ? 'رسمی' :
    /(?:داداش|رفیق|عشقم|بابا|خب|آره|اره|چیکار|میخوام|می‌خوام)/i.test(text) ? 'محاوره‌ای' :
    /(?:اثبات|همیلتونی|انتگرال|الگوریتم|معادله|فیزیک|ریاضی)/i.test(text) ? 'علمی/فنی' : 'خنثی';
  return {
    questionType, speechAct, register,
    writingIntent: /(?:بازنویسی|ویرایش|اصلاح نگارشی|غلط‌گیری|غلط گیری|خلاصه|گسترش|ساده‌تر|رسمی‌تر|محاوره‌ای‌تر)/i.test(text) ? 'writing_task' : 'none',
    hasContext: !!previous, contextPreview: previous.slice(-1200),
    semanticIntent: semanticAnalysis?.intent || classification.intent, constraints,
    rules: INPUT_UNDERSTANDING_RULES
  };
}

// News requests remain live-search intents even when the user speaks informally or uses «چی میگه».
const colloquialMap = [
  { intent:'image_generation', patterns:[/عکس(?:ش)?\s*(?:رو|و)?\s*(?:بده|بیار|میخوام|می‌خوام)/i, /یه\s+(?:عکس|تصویر)\s+/i, /عکس\s+(?:از|یه|یک)\s+/i] },
  { intent:'live_web_or_news', patterns:[/چه\s+خبر/i, /خبر(?:ها)?\s+چیه/i, /چی\s+خبره/i, /آخر(?:ین|ش)\s+خبر/i, /ببین\s+چه\s+خبره/i, /خبر(?:های|ها|ای)?\s+(?:حوزه\s+)?(?:علم|علوم)\s+(?:چی|چیه|چه)\s*(?:میگه|می\s*گه)?/i, /(?:علم|علوم)\s+(?:چی|چیه)\s*(?:خبر|میگه|می\s*گه)/i, /یه\s+سر(?:ی)?\s+بزن\s+(?:به\s+)?(?:نت|اینترنت|وب)/i, /تو\s+نت\s+(?:بگرد|ببین|پیدا\s+کن)/i, /یه\s+نگاهی\s+به\s+(?:نت|اینترنت|وب)/i] },
  { intent:'live_data', patterns:[/(?:دلار|یورو|پوند|تتر|طلا|سکه)\s*(?:الان|امروز)?\s*(?:چنده|چقدره|چقد\s+شده)/i, /(?:دلار|یورو|تتر)\s+چنده/i, /قیمت(?:ش)?\s*(?:چنده|چقدره)/i] },
  { intent:'memory_or_reminder', patterns:[/یادت\s+(?:بمونه|باشه|نره)/i, /تو\s+ذهن(?:ت)?\s+نگه(?:ش)?\s+دار/i, /فراموش(?:ش)?\s+نکن/i, /بعداً\s+یادم\s+بنداز/i, /یادم\s+بنداز/i] },
  { intent:'image_analysis', patterns:[/این\s+عکس(?:و|رو)?\s*(?:ببین|نگاه\s+کن|بررسی\s+کن)/i, /ببین\s+این\s+عکس\s+چی\s+داره/i] },
  { intent:'file_analysis', patterns:[/این\s+فایل(?:و|رو)?\s*(?:بخون|بررسی\s+کن|نگاه\s+کن)/i, /این\s+پی\s*دی\s*اف(?:و|رو)?/i] },
  { intent:'action_request', patterns:[/خودت\s+(?:انجامش|درستش|بازش)\s+کن/i, /یه\s+کاری\s+کن/i, /برو\s+(?:بازش|پیداش|درستش)\s+کن/i, /دست\s+به\s+کار\s+شو/i] },
  { intent:'conversation', patterns:[/چه\s+خبر\s*(?:از\s+تو)?/i, /خوبی(?:\s+تو)?/i, /چه\s+کار(?:ا|ی)?\s+می\s+کنی/i, /حالت\s+چطوره/i] }
];

function detectColloquialIntent(value) {
  const matches = [];
  for (const item of colloquialMap) {
    for (const pattern of item.patterns) {
      if (pattern.test(value)) { matches.push(item.intent); break; }
    }
  }
  if (!matches.length) return null;
  const priority = ['image_generation','image_analysis','file_analysis','live_web_or_news','live_data','memory_or_reminder','action_request','conversation'];
  return priority.find(x => matches.includes(x)) || matches[0];
}

function colloquialFeatures(value) {
  return {
    normalizedColloquial: value,
    contractions: /(?:میخوام|می‌خوام|میخام|میخای|می‌تونی|میتونی|نمیشه|نمیشد|نمیخوام|نمی‌خوام)/i.test(value),
    informalPronouns: /(?:تو|من|ش|رو|و|ت)/i.test(value),
    colloquialMarkers: (value.match(/(?:یه|یکم|الان|خب|آخه|راستی|اصلاً|کلاً|همونو|همین|اون|این|ببین|بده|بیار|درستش|خودت)/gi) || []).slice(0,20),
    requestStyle: /(?:میخوام|می‌خوام|بده|بیار|بساز|درستش کن|یه کاری کن|ببین|چک کن|برام|واسه‌م|واسم)/i.test(value) ? 'محاوره‌ای' : 'رسمی/خنثی'
  };
}

function classifyText(text) {
  const value = normalizeText(text);
  if (!value) return { type: 'empty', intent: 'unknown', confidence: 1 };

  // Identity/profile language is semantic input, not a literal-name extractor.
  // Recognize questions, declarations and corrections before generic chat rules.
  if (/^(?:اسم|نام)\s*(?:من|مو|مَن)\s*(?:چیه|چیست|کجاست|یادت هست|یادت مونده|یادت میاد)\s*[؟?]?$/i.test(value)) {
    return { type: 'question', intent: 'identity_recall', confidence: 0.99 };
  }
  if (/(?:^|\s)(?:اسمم|نامم|اسم من|نام من)\s+(?:این(?:ه| است| هست)?\s+)?[\u0600-\u06FF]{2,24}\s*$/i.test(value) ||
      /^(?:نه[،,]?\s*)?(?:اسمم|نامم)\s+(?:این(?:ه| است| هست)?\s+)?[\u0600-\u06FF]{2,24}\s*$/i.test(value)) {
    return { type: 'statement', intent: 'identity_update', confidence: 0.99 };
  }
  if (/(?:منظورم|یعنی|نه[،,]?\s*(?:اسمم|نامم|اسم من|نام من))\s+/i.test(value)) {
    return { type: 'correction', intent: 'semantic_correction', confidence: 0.96 };
  }

  // Identity/name understanding must run before generic question/chat rules.
  // Examples: «اسم من چیه؟» is a memory recall question, while «نه اسمم آرشه»
  // is a correction that should save the user's name, not the whole sentence.
  if (/(?:اسم|نام)\s*(?:من|م|مو)\s*(?:چیه|چیست|چیه\؟|چی میشه|یادت هست|یادت مونده|یادت میاد)/i.test(value)) {
    return { type: 'question', intent: 'memory_or_reminder', confidence: 0.99, colloquial: true, memoryOperation: 'recall_identity' };
  }
  if (/(?:^(?:نه|نخیر)[،,]?\s*)?(?:اسم|نام)\s*(?:من|م|مو)\s*(?:این(?:ه| است| هست)?\s*)?(?:هست|است|ـه|ه)\s+([\u0600-\u06FF]{2,20})$/i.test(value) ||
      /(?:اسمم|نامم)\s+([\u0600-\u06FF]{2,20})$/i.test(value)) {
    return { type: 'command', intent: 'memory_or_reminder', confidence: 0.99, colloquial: true, memoryOperation: 'save_identity' };
  }

  const colloquialIntent = detectColloquialIntent(value);
  if (colloquialIntent) {
    return {
      type: colloquialIntent === 'conversation' ? 'simple_chat' : 'command',
      intent: colloquialIntent,
      confidence: 0.96,
      colloquial: true
    };
  }

  if (/^(?:سلام|درود|صبح بخیر|شب بخیر|خوبی|چطوری|چه خبر|مرسی|ممنون|دمت گرم|باشه|اوکی|آره|اره)\b/i.test(value)) {
    return { type: 'simple_chat', intent: 'conversation', confidence: 0.99 };
  }

  if (/(?:عکس|تصویر).*(?:تحلیل|بررسی|توضیح|ببین|بگو چی|چی توشه)|(?:این|اون|همین)\s+(?:عکس|تصویر)/i.test(value)) {
    return { type: 'command', intent: 'image_analysis', confidence: 0.97 };
  }

  if (/(?:عکس|تصویر).*(?:بساز|تولید|ایجاد|درست|بده|بیار|بسازش)/i.test(value) ||
      /^(?:یک|یه)?\s*(?:عکس|تصویر)\s+/i.test(value)) {
    return { type: 'command', intent: 'image_generation', confidence: 0.98 };
  }

  if (/(?:خبر|اخبار|آخرین|امروز|جدیدترین|به‌روز|بروز|لحظه‌ای).*(?:بگو|بیار|پیدا|خبر|اخبار)?/i.test(value) ||
      /(?:جستجو|جست‌وجو|در اینترنت|روی اینترنت|وب).*(?:کن|بگرد|پیدا)/i.test(value)) {
    return { type: 'command', intent: 'live_web_or_news', confidence: 0.94 };
  }

  if (/(?:قیمت|نرخ).*(?:دلار|یورو|پوند|تتر|بیت ?کوین|اتریوم|طلا|سکه)/i.test(value) ||
      /(?:دلار|یورو|پوند|تتر|بیت ?کوین|اتریوم|طلا|سکه).*(?:چنده|چقدر|قیمت|نرخ)/i.test(value)) {
    return { type: 'command', intent: 'live_data', confidence: 0.97 };
  }

  if (/(?:صدا|ویس|صوت|صدای).*(?:تحلیل|بررسی|گوش|تبدیل|بگو)/i.test(value)) {
    return { type: 'command', intent: 'audio_analysis', confidence: 0.95 };
  }
  if (/(?:ویدیو|فیلم).*(?:تحلیل|بررسی|ببین|خلاصه)/i.test(value)) {
    return { type: 'command', intent: 'video_analysis', confidence: 0.95 };
  }
  if (/(?:فایل|pdf|ورد|word|اکسل|excel|پاورپوینت|powerpoint|csv).*(?:تحلیل|بررسی|خلاصه|بخون|باز|استخراج)/i.test(value)) {
    return { type: 'command', intent: 'file_analysis', confidence: 0.95 };
  }
  if (/(?:نمودار|چارت|گراف).*(?:بساز|درست|رسم|نمایش)/i.test(value)) {
    return { type: 'command', intent: 'chart_generation', confidence: 0.94 };
  }
  if (/(?:لوکیشن|موقعیت|آدرس من)/i.test(value)) {
    return { type: 'command', intent: 'location', confidence: 0.99 };
  }
  if (/(?:یادت|یادآوری|یادآور|یادت باشه|ذخیره کن|به خاطر بسپار|اسمم|نامم|اسم من|نام من)/i.test(value)) {
    return { type: 'command', intent: 'memory_or_reminder', confidence: 0.9 };
  }
  if (/(?:ایمیل|نامه|پیام|ارسال کن|بفرست).*(?:بنویس|ارسال|بفرست)/i.test(value)) {
    return { type: 'command', intent: 'communication', confidence: 0.9 };
  }
  if (/(?:رزرو|بخر|خرید|پرداخت|سفارش|ثبت کن|انجام بده|خودت انجام|باز کن|اجرا کن)/i.test(value)) {
    return { type: 'command', intent: 'action_request', confidence: 0.9 };
  }
  return { type: 'question_or_chat', intent: 'information_or_conversation', confidence: 0.65 };
}

const mediaIntent = (kind, text = '') => {
  const value = normalizeText(text);
  if (kind === 'image') return /(?:بساز|تولید|ایجاد|درست|بده|بیار)/i.test(value) ? 'image_generation' : 'image_analysis';
  if (kind === 'audio') return 'audio_analysis';
  if (kind === 'video') return 'video_analysis';
  if (kind === 'file') return 'file_analysis';
  if (kind === 'location') return 'location';
  if (kind === 'sticker') return 'sticker_understanding';
  return 'unknown';
};

function extractSubject(text) {
  return normalizeText(text)
    .replace(/^(?:یک|یه|لطفاً|لطفا)?\s*(?:عکس|تصویر)\s*/i, '')
    .replace(/^(?:از|برای|درباره)\s+/u, '')
    .replace(/\s+(?:(?:رو|را)\s+)?(?:می‌خواستم|میخواستم|خواستم|می‌خوام|میخوام|می‌خواهم|میخواهم|می‌خاستم|میخاستم)\s*$/u, '')
    .replace(/\s+(?:رو|را)$/u, '')
    .replace(/\b(?:بده|بیار|بساز|درستش? کن|تولید کن|ایجاد کن|درست کن)\b/gi, '')
    .trim();
}

function buildLanguageUnderstanding(originalText, semantic) {
  const text = String(originalText || '');
  const q = semantic?.questionType || 'none';
  const meaning = semantic?.semanticSummary || '';
  const grammar = {
    questionType: q,
    speechAct: semantic?.speechAct || 'statement',
    negation: !!semantic?.negated,
    conditional: !!semantic?.conditional,
    futureOrIntent: !!semantic?.futureOrIntent,
    actionVerb: !!semantic?.hasActionVerb,
    correction: semantic?.correctionTarget || '',
    reference: semantic?.reference?.candidate || '',
    subjects: semantic?.subjects || [],
    relations: semantic?.relations || [],
    constraints: semantic?.constraints || [],
    temporalIntent: semantic?.temporalIntent || 'unspecified'
  };
  const writing = {
    normalizedArabicLetters: text.replace(/[يىك]/g, m => ({'ي':'ی','ى':'ی','ك':'ک'}[m] || m)),
    punctuation: /[؟?]$/.test(text) ? 'پرسشی' : 'خبری/دستوری',
    hasHalfSpace: /\u200c/.test(text),
    register: semantic?.conversationStyle || 'natural',
    colloquial: !!semantic?.colloquialAction || /(?:میخوام|میشه|چیکار|چطوری|برام|واسه|یه|رو|مو|اونو|همونو)/i.test(text)
  };
  return { grammar, writing, meaning };
}

function buildSemanticInstruction(originalText, classification, normalizedText) {
  const intentMap = {
    identity_recall: 'پرسش درباره اطلاعات هویتی ذخیره‌شده کاربر',
    identity_update: 'ثبت یا اصلاح اطلاعات هویتی کاربر',
    semantic_correction: 'اصلاح معنایی پیام یا برداشت قبلی',
    image_generation: 'درخواست تولید تصویر',
    image_analysis: 'درخواست تحلیل تصویر',
    live_web_or_news: 'درخواست اطلاعات زنده/خبر و جستجوی وب',
    live_data: 'درخواست داده زنده مانند قیمت یا نرخ',
    audio_analysis: 'درخواست پردازش یا تحلیل صوت',
    video_analysis: 'درخواست پردازش یا تحلیل ویدیو',
    file_analysis: 'درخواست تحلیل فایل',
    chart_generation: 'درخواست ساخت نمودار',
    location: 'درخواست موقعیت مکانی',
    memory_or_reminder: 'درخواست حافظه یا یادآوری',
    communication: 'درخواست ارتباط/پیام',
    action_request: 'درخواست اجرای یک عمل',
    conversation: 'گفتگوی عادی',
    information_or_conversation: 'سؤال اطلاعاتی یا گفتگوی عادی'
  };
  return [
    'دستور تفسیرشده برای هسته اصلی شاین:',
    'متن اصلی کاربر: ' + originalText,
    'نوع پیام: ' + classification.type,
    'نیت اصلی: ' + (intentMap[classification.intent] || classification.intent),
    'شناسه نیت: ' + classification.intent,
    'اطمینان تشخیص: ' + Math.round((classification.confidence || 0) * 100) + '%',
    'درخواست استانداردشده: ' + normalizedText,
    'قانون اجرا: هسته اصلی باید اول نیت را در نظر بگیرد، سپس قابلیت/ابزار مناسب را انتخاب کند؛ متن اصلی کاربر نباید گم یا تحریف شود.',
    'اگر درخواست اجرایی است، فقط در صورت داشتن اطلاعات و مجوز لازم اجرا شود؛ اگر اطلاعاتی کم است همان مورد مشخص را درخواست کند.',
    'اگر درخواست اطلاعات زنده/خبر است، از مسیر زنده استفاده شود و پاسخ قدیمی یا حدسی داده نشود.',
    'اگر درخواست تولید تصویر/رسانه است، موضوع اصلی درخواست حفظ شود و با چت معمولی اشتباه نشود.',
    'اطلاعات هویتی، نام‌ها، نسبت‌ها، اعداد، زمان‌ها، نفی، اصلاحات و ارجاع‌های کاربر باید به‌صورت معنایی استخراج شوند؛ یک کلمه از جمله نباید به‌تنهایی به‌عنوان پاسخ یا نام فرض شود.'
  ].join('\n');
}

export class InterfaceInputCore {
  normalize(value) { return normalizeText(value); }

  // خروجی هسته ۱ نیز از همین رابط عبور می‌کند تا رابط کاربر ↔ هسته ۱ یکپارچه بماند.
  // این متد فقط پاسخ را برای لایه کاربر آماده می‌کند و هسته آفلاین را وارد مسیر نمی‌کند.
  prepareOutput(output, userInput = '', options = {}) {
    const text = String(output ?? '').trim();
    if (!text) return '';
    try {
      const translated = colloquialUnderstanding?.translateFromCore
        ? colloquialUnderstanding.translateFromCore(text, userInput, options)
        : text;
      return String(translated || text).trim();
    } catch (_) {
      return text;
    }
  }

  // Reasoning bridge: the interface exposes the complete reasoning capability to Core #1.
  // ShaynReasoningCore remains the single execution owner; this layer does not duplicate its logic.
  getReasoningCore() { return shaynReasoningCore; }
  reasoningStatus() { return shaynReasoningCore.status(); }
  reasoningKnowledgeMap() { return shaynReasoningCore.knowledgeMap(); }
  isReasoningTask(text) { return shaynReasoningCore.isReasoningTask(text); }
  analyzeReasoning(text, options = {}) {
    const value = normalizeText(text);
    return {
      isReasoningTask: shaynReasoningCore.isReasoningTask(value),
      isClockCountingTask: shaynReasoningCore.isClockCountingTask(value),
      ordering: shaynReasoningCore.solveOrderingText(value, options),
      counting: shaynReasoningCore.solveCountingTask(value),
      status: shaynReasoningCore.status()
    };
  }

  understand(input = {}) {
    const kind = input.kind || (input.file ? 'file' : 'text');
    const originalText = normalizeText(input.text || input.prompt || '');
    const classification = kind === 'text'
      ? classifyText(originalText)
      : { type: 'command', intent: mediaIntent(kind, originalText), confidence: 0.99 };
    const languageFeatures = colloquialFeatures(originalText);
    // Deep semantic pass: grammar, writing rules, speech act, negation,
    // references, constraints and meaning are extracted before Core #1 routes.
    const semanticAnalysis = colloquialUnderstanding?.understand
      ? colloquialUnderstanding.understand(originalText)
      : null;
    const languageUnderstanding = buildLanguageUnderstanding(originalText, semanticAnalysis);
    const inputUnderstanding = analyzeInputUnderstanding(originalText, classification, semanticAnalysis, input.context || {});

    // When the lightweight classifier is generic but the full language layer is
    // confident, let the semantic layer provide the stronger intent signal.
    if (semanticAnalysis?.confidence >= 0.82) {
      const semanticIntentMap = {
        identity_update: 'memory_or_reminder',
        identity_recall: 'memory_or_reminder',
        memory_save: 'memory_or_reminder',
        memory_recall: 'memory_or_reminder',
        search_or_find: 'live_web_or_news',
        live_data: 'live_data',
        action_request: 'action_request',
        clarification: 'information_or_conversation',
        question: 'information_or_conversation'
      };
      const mapped = semanticIntentMap[semanticAnalysis.intent];
      if (mapped && (classification.intent === 'information_or_conversation' || classification.confidence < 0.85)) {
        classification.intent = mapped;
        classification.confidence = Math.max(classification.confidence || 0, semanticAnalysis.confidence);
      }
    }

    let normalizedText = originalText || ({
      image: 'ورودی تصویری کاربر برای تحلیل تصویر دریافت شد.',
      audio: 'ورودی صوتی کاربر برای تحلیل و پردازش دریافت شد.',
      video: 'ورودی ویدیویی کاربر برای تحلیل و پردازش دریافت شد.',
      file: 'فایل کاربر برای تحلیل و پردازش دریافت شد.',
      location: 'موقعیت کاربر دریافت شد.',
      sticker: 'استیکر/تصویرک کاربر دریافت شد.'
    }[kind] || 'ورودی کاربر دریافت شد.');

    if (classification.intent === 'image_generation') {
      const subject = extractSubject(originalText);
      normalizedText = subject ? 'یک تصویر از ' + subject + ' تولید کن.' : 'یک تصویر تولید کن.';
    } else if (classification.intent === 'image_analysis' && kind === 'text') {
      normalizedText = originalText.replace(/^(?:این|اون|همین)?\s*(?:عکس|تصویر)\s*/i, 'این تصویر را ').trim();
      if (!/(?:تحلیل|بررسی|توضیح)/i.test(normalizedText)) normalizedText += ' تحلیل و توصیف کن.';
    }

    const reasoningTask = shaynReasoningCore.isReasoningTask(originalText);
    const reasoningAnalysis = reasoningTask ? {
      detected: true,
      status: shaynReasoningCore.status(),
      knowledgeMap: shaynReasoningCore.knowledgeMap(),
      task: shaynReasoningCore.solveOrderingText(originalText) || shaynReasoningCore.solveCountingTask(originalText) || null
    } : { detected: false };

    const semanticInstruction = buildSemanticInstruction(originalText, classification, normalizedText) +
      '\nسبک گفتار: ' + languageFeatures.requestStyle +
      '\nویژگی‌های محاوره‌ای: ' + JSON.stringify(languageFeatures.colloquialMarkers) +
      '\nقانون فهم محاوره: واژه‌هایی مثل «یه»، «رو»، «و»، «ش»، «بده»، «بیار»، «میخوام»، «می‌خوام»، «برام»، «واسه‌م»، «همونو»، «این»، «اون»، «ببین»، «چک کن» را در متن اصلی معنا کن؛ صرفاً به‌خاطر محاوره‌ای بودن، درخواست را مبهم یا چت ساده فرض نکن.' + '\nقواعد جامع زبان و نگارش فارسی:\n' + PERSIAN_LANGUAGE_RULES.map((rule, index) => (index + 1) + '. ' + rule).join('\n');
    const entities = [];
    const subject = classification.intent === 'image_generation' ? extractSubject(originalText) : '';
    if (subject) entities.push({ type: 'subject', value: subject });

    return Object.freeze({
      version: 8,
      source: 'interface_input_core',
      inputType: kind,
      messageType: classification.type,
      intent: classification.intent,
      confidence: classification.confidence || 0,
      colloquial: !!classification.colloquial,
      languageFeatures,
      languageUnderstanding,
      semanticAnalysis: semanticAnalysis ? {
        intent: semanticAnalysis.intent,
        confidence: semanticAnalysis.confidence,
        speechAct: semanticAnalysis.speechAct,
        questionType: semanticAnalysis.questionType,
        negated: semanticAnalysis.negated,
        conditional: semanticAnalysis.conditional,
        entities: semanticAnalysis.entities || [],
        reference: semanticAnalysis.reference || null,
        needsClarification: !!semanticAnalysis.needsClarification
      } : null,
      originalText,
      normalizedText,
      semanticInstruction,
      entities,
      reasoning: reasoningAnalysis,
      isReasoningTask: reasoningTask,
      isCommand: classification.type === 'command',
      isLiveRequest: ['live_web_or_news', 'live_data'].includes(classification.intent),
      isMediaRequest: /^(?:image|audio|video|file|chart)_/i.test(classification.intent),
      payload: input.payload || null,
      fileMeta: input.fileMeta || null,
      timestamp: new Date().toISOString()
    });
  }
}

export const interfaceInputCore = new InterfaceInputCore();
