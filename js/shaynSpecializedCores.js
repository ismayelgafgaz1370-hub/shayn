// Shayn Specialized Cores
// Each core owns exactly one media/capability domain.
// Cross-domain work must return to the core manager instead of leaking raw outputs.

const normalize = (value) => String(value || '')
  .normalize('NFKC').toLocaleLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/\s+/g, ' ').trim();

class SpecializedCore {
  constructor(id, name, capabilities = []) {
    this.id = id;
    this.name = name;
    this.capabilities = Object.freeze([...capabilities]);
  }
  status() {
    return { id: this.id, name: this.name, capabilities: [...this.capabilities], isolated: true };
  }
}

export class ImageCore extends SpecializedCore {
  constructor() {
    super('image', 'هسته تصویر', ['تولید تصویر', 'پاکسازی خروجی تصویر', 'تبدیل خروجی به تصویر معتبر', 'نمایش تصویر']);
  }
  async generate(prompt, options = {}) {
    const sourcePrompt = String(prompt || '').trim();
    if (!sourcePrompt) throw new Error('برای تولید تصویر باید سوژه یا توضیح تصویر مشخص باشد.');

    // Extract only the grammatical wrapper. Preserve the user's actual subject
    // and every explicitly requested visual detail verbatim.
    const subject = sourcePrompt
      .replace(/^(?:(?:یک|یه)\s+)?(?:تصویر|عکس)\s+(?:از\s+)?/u, '')
      .replace(/\s+(?:(?:رو|را)\s+)?(?:تولید|بساز|ایجاد)\s+کن[.!؟?]*$/u, '')
      .replace(/\s+(?:بده|بیار|بساز|درست کن|تولید کن|ایجاد کن|خواستم|می‌خواستم|میخواستم|می‌خوام|میخوام|می‌خواهم|میخواهم)[.!؟?]*$/u, '')
      .trim();

    const faithfulPrompt = [
      'IMAGE TASK: Generate the exact image requested by the user. Treat the user request below as the source of truth.',
      'PRIMARY SUBJECT (must be visually unmistakable): ' + (subject || sourcePrompt),
      'SUBJECT FIDELITY: Keep the requested subject as the dominant and clearly recognizable subject. Never substitute it with a person, character, animal, object, or scene that the user did not ask for.',
      'DETAIL FIDELITY: Preserve every detail the user explicitly specifies, including quantity, appearance, pose, action, colors, materials, style, camera angle, framing, perspective, lighting, background, location, and aspect ratio. Do not silently omit or contradict any of them.',
      'NO UNREQUESTED ADDITIONS: Do not add people, characters, extra objects, text, logos, watermarks, borders, collages, or decorative elements unless the user asks for them.',
      'NO INVENTED STYLE: Do not impose photorealism, cartoon, 3D, illustration, cinematic lighting, or any other style unless the user specifies it. If a detail is unspecified, keep it simple and unobtrusive rather than inventing a new focal subject.',
      'COMPOSITION: Make the requested subject prominent and easy to identify at first glance. Match the requested number of subjects and objects exactly.',
      'Original user request, preserve its meaning and details: ' + sourcePrompt,
      'Subject extracted from the request: ' + (subject || sourcePrompt)
    ].join('\n');

    const { imageGenerationAgent } = await import('./shaynCoreServices.js?v=260');
    const { normalizeImageOutput } = await import('./imageOutputNormalizer.js?v=260');
    const raw = await imageGenerationAgent.generateImage(faithfulPrompt, options);
    return normalizeImageOutput(raw, { provider: raw?.provider || 'image-generation' });
  }
}

export class VideoCore extends SpecializedCore {
  constructor() {
    super('video', 'هسته فیلم', ['دریافت ویدئو', 'پردازش ویدئو', 'تبدیل خروجی ویدئو', 'نمایش ویدئو']);
  }
  async normalizeResult(raw) {
    const { normalizeVideoOutput } = await import('./specializedOutputNormalizer.js?v=259');
    return normalizeVideoOutput(raw);
  }
}

export class ChatCore extends SpecializedCore {
  constructor() {
    super('chat', 'هسته چت', ['گفت‌وگوی متنی', 'درک درخواست', 'پاسخ‌گویی', 'حافظه مکالمه']);
  }
  async respond(text, context = {}) {
    // The Chat Core is local-first and independent from cloud LLM providers.
    const { shaynLocalChatCore } = await import('./shaynLocalChatCore.js?v=2');
    if (!shaynLocalChatCore?.generate) {
      throw new Error('هسته چت محلی شاین آماده نیست.');
    }
    const raw = await shaynLocalChatCore.generate([
      {
        role: 'system',
        content: 'تو هسته اصلی شاین هستی. طبیعی، دقیق و روان به فارسی پاسخ بده مگر کاربر زبان دیگری بخواهد. از ساختن اطلاعات جعلی خودداری کن.'
      },
      { role: 'user', content: String(text || '') }
    ], context || {});
    const { normalizeChatOutput } = await import('./specializedOutputNormalizer.js?v=259');
    return normalizeChatOutput(raw?.text || raw);
  }
}

export class VoiceCore extends SpecializedCore {
  constructor() {
    super('voice', 'هسته صدا', ['تبدیل گفتار به متن', 'تبدیل متن به گفتار', 'مکالمه صوتی', 'مدیریت ورودی میکروفون']);
  }
  async synthesize(raw) {
    const { normalizeVoiceOutput } = await import('./specializedOutputNormalizer.js?v=259');
    return normalizeVoiceOutput(raw);
  }
  async statusFromEngine() {
    try {
      const mod = await import('./voicePipeline.js?v=170');
      return { ...this.status(), engine: typeof mod.shaynVoicePipeline !== 'undefined' ? 'voicePipeline' : 'browser' };
    } catch (_) {
      return { ...this.status(), engine: 'browser' };
    }
  }
}

export class FileCore extends SpecializedCore {
  constructor() {
    super('file', 'هسته فایل', ['PDF', 'Word', 'Excel', 'PowerPoint', 'CSV', 'متن', 'تحلیل فایل', 'خلاصه‌سازی']);
  }
  async getManager() {
    const mod = await import('./advancedFileManager.js?v=170');
    return mod.advancedFileManager || mod.default || mod;
  }
  async normalizeResult(raw) {
    const { normalizeFileOutput } = await import('./specializedOutputNormalizer.js?v=259');
    return normalizeFileOutput(raw);
  }
}

export class ChartCore extends SpecializedCore {
  constructor() {
    super('chart', 'هسته نمودار', ['نمودار میله‌ای', 'نمودار خطی', 'نمودار دایره‌ای', 'نمودار پراکندگی', 'داده‌های جدولی']);
  }
  normalizeResult(spec = {}) {
    return this.build(spec);
  }
  build(spec = {}) {
    const chartType = ['bar', 'line', 'pie', 'scatter'].includes(spec.chartType) ? spec.chartType : 'bar';
    return {
      type: 'chart',
      display: true,
      chartType,
      meta: spec.meta || { title: 'نمودار شاین', description: 'نمودار تولیدشده توسط هسته نمودار شاین.' },
      xKey: spec.xKey || 'category',
      series: Array.isArray(spec.series) ? spec.series : [],
      nameKey: spec.nameKey,
      valueKey: spec.valueKey,
      data: Array.isArray(spec.data) ? spec.data : []
    };
  }
}

export const shaynSpecializedCores = Object.freeze({
  image: new ImageCore(),
  video: new VideoCore(),
  chat: new ChatCore(),
  voice: new VoiceCore(),
  file: new FileCore(),
  chart: new ChartCore()
});

export function chooseSpecializedCore(text) {
  const value = normalize(text);
  if (/(?:عکس|تصویر|عکس‌|image|نقاشی|پوستر)/i.test(value)) return 'image';
  if (/(?:فیلم|ویدئو|ویدیو|video|mp4|mov)/i.test(value)) return 'video';
  if (/(?:صدا|صوت|میکروفون|میکروفن|ویس|voice|tts|stt)/i.test(value)) return 'voice';
  if (/(?:فایل|pdf|word|docx|excel|xlsx|powerpoint|pptx|csv)/i.test(value)) return 'file';
  if (/(?:نمودار|چارت|chart|گراف)/i.test(value)) return 'chart';
  return 'chat';
}

export function getSpecializedCoreStatus() {
  return Object.values(shaynSpecializedCores).map(core => core.status());
}

if (typeof window !== 'undefined') {
  window.shaynSpecializedCores = shaynSpecializedCores;
  window.chooseShaynSpecializedCore = chooseSpecializedCore;
}
