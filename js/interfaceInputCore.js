// Shayn Interface Input Core v2
// لایه‌ی واسط بین «چت کاربر» و «Shayn Core».
// فقط می‌فهمد، دسته‌بندی می‌کند و درخواست را شفاف می‌نویسد؛
// خودش پاسخ نمی‌دهد و هیچ ابزار/سرویسی را اجرا نمی‌کند.

const normalizeText = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c|\u200d/g, ' ')
  .replace(/\s+/g, ' ').trim();

const hasAny = (text, pattern) => pattern.test(text);

function classifyText(text) {
  const value = normalizeText(text);
  if (!value) return { type: 'empty', intent: 'unknown', confidence: 1 };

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
  if (/(?:یادت|یادآوری|یادآور|یادت باشه|ذخیره کن|به خاطر بسپار)/i.test(value)) {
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
    .replace(/\b(?:بده|بیار|بساز|درستش? کن|تولید کن|ایجاد کن|درست کن)\b/gi, '')
    .trim();
}

function buildSemanticInstruction(originalText, classification, normalizedText) {
  const intentMap = {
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
    'اگر درخواست تولید تصویر/رسانه است، موضوع اصلی درخواست حفظ شود و با چت معمولی اشتباه نشود.'
  ].join('\n');
}

export class InterfaceInputCore {
  normalize(value) { return normalizeText(value); }

  understand(input = {}) {
    const kind = input.kind || (input.file ? 'file' : 'text');
    const originalText = normalizeText(input.text || input.prompt || '');
    const classification = kind === 'text'
      ? classifyText(originalText)
      : { type: 'command', intent: mediaIntent(kind, originalText), confidence: 0.99 };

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

    const semanticInstruction = buildSemanticInstruction(originalText, classification, normalizedText);
    const entities = [];
    const subject = classification.intent === 'image_generation' ? extractSubject(originalText) : '';
    if (subject) entities.push({ type: 'subject', value: subject });

    return Object.freeze({
      version: 2,
      source: 'interface_input_core',
      inputType: kind,
      messageType: classification.type,
      intent: classification.intent,
      confidence: classification.confidence || 0,
      originalText,
      normalizedText,
      semanticInstruction,
      entities,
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
