// Shayn Interface Input Core v1
// مسئولیت این لایه فقط فهم و استانداردسازی ورودی قبل از Shayn Core است.
// این فایل نباید پاسخ بدهد، ابزار اجرا کند، وب را جست‌وجو کند یا نتیجه تولید کند.

const normalizeText = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ')
  .replace(/\s+/g, ' ').trim();

const classifyText = (text) => {
  const value = normalizeText(text);
  if (!value) return { type: 'empty', intent: 'unknown' };
  if (/^(?:سلام|درود|خوبی|چطوری|مرسی|ممنون|دمت گرم|باشه|اوکی|آره|اره)\b/i.test(value)) {
    return { type: 'simple_chat', intent: 'conversation' };
  }
  if (/(?:عکس|تصویر|عکس رو|تصویر رو)\b/i.test(value) && /(?:تحلیل|بررسی|توضیح|ببین|بگو چی|چی توشه)/i.test(value)) {
    return { type: 'command', intent: 'image_analysis' };
  }
  if (/(?:عکس|تصویر).*(?:بساز|تولید|ایجاد|درست|بده|بیار)/i.test(value) || /(?:عکس|تصویر)\s+(?:یک|یه)?\s*(?:چیز|موجود|حیوان|شخص|منظور)/i.test(value)) {
    return { type: 'command', intent: 'image_generation' };
  }
  if (/(?:صدا|ویس|صوت|صدای).*(?:تحلیل|بررسی|گوش|تبدیل|بگو)/i.test(value)) {
    return { type: 'command', intent: 'audio_analysis' };
  }
  if (/(?:فایل|pdf|ورد|word|اکسل|excel|پاورپوینت|powerpoint).*(?:تحلیل|بررسی|خلاصه|بخون|باز|بررسی)/i.test(value)) {
    return { type: 'command', intent: 'file_analysis' };
  }
  if (/(?:ویدیو|فیلم).*(?:تحلیل|بررسی|ببین|خلاصه)/i.test(value)) {
    return { type: 'command', intent: 'video_analysis' };
  }
  if (/(?:لوکیشن|موقعیت|آدرس من)/i.test(value)) {
    return { type: 'command', intent: 'location' };
  }
  if (/(?:انجام بده|بساز|درست کن|بده|بیار|بفرست|ارسال کن|بررسی کن|چک کن|پیدا کن|بخر|رزرو کن)/i.test(value)) {
    return { type: 'command', intent: 'action_request' };
  }
  return { type: 'command', intent: 'information_request' };
};

const mediaIntent = (kind, text = '') => {
  const value = normalizeText(text);
  if (kind === 'image') {
    if (/(?:بساز|تولید|ایجاد|درست کن)/i.test(value)) return 'image_generation';
    return 'image_analysis';
  }
  if (kind === 'audio') return 'audio_analysis';
  if (kind === 'video') return 'video_analysis';
  if (kind === 'file') return 'file_analysis';
  if (kind === 'location') return 'location';
  if (kind === 'sticker') return 'sticker_understanding';
  return 'unknown';
};

export class InterfaceInputCore {
  normalize(value) {
    return normalizeText(value);
  }

  understand(input = {}) {
    const kind = input.kind || (input.file ? 'file' : 'text');
    const originalText = normalizeText(input.text || input.prompt || '');
    const classification = kind === 'text'
      ? classifyText(originalText)
      : { type: 'command', intent: mediaIntent(kind, originalText) };

    let normalizedText = originalText || ({
      image: 'ورودی تصویری کاربر برای تحلیل تصویر دریافت شد.',
      audio: 'ورودی صوتی کاربر برای تحلیل و پردازش دریافت شد.',
      video: 'ورودی ویدیویی کاربر برای تحلیل و پردازش دریافت شد.',
      file: 'فایل کاربر برای تحلیل و پردازش دریافت شد.',
      location: 'موقعیت کاربر دریافت شد.',
      sticker: 'استیکر/تصویرک کاربر دریافت شد.'
    }[kind] || 'ورودی کاربر دریافت شد.');

    if (classification.intent === 'image_generation') {
      const subject = originalText
        .replace(/^(?:یک|یه)?\s*(?:عکس|تصویر)\s*/i, '')
        .replace(/\b(?:بده|بیار|بساز|درستش? کن|تولید کن|ایجاد کن)\b/gi, '')
        .trim();
      normalizedText = subject ? 'یک تصویر از ' + subject + ' تولید کن.' : 'یک تصویر تولید کن.';
    } else if (classification.intent === 'image_analysis' && kind === 'text') {
      normalizedText = originalText.replace(/^(?:این|اون|همین)?\s*(?:عکس|تصویر)\s*/i, 'این تصویر را ').trim();
      if (!/(?:تحلیل|بررسی|توضیح)/i.test(normalizedText)) normalizedText += ' تحلیل و توصیف کن.';
    }

    return Object.freeze({
      version: 1,
      source: 'interface_input_core',
      inputType: kind,
      messageType: classification.type,
      intent: classification.intent,
      originalText,
      normalizedText,
      payload: input.payload || null,
      fileMeta: input.fileMeta || null,
      timestamp: new Date().toISOString()
    });
  }
}

export const interfaceInputCore = new InterfaceInputCore();
