// Shayn Vision Agent — Groq Vision is the visual intelligence layer.
// Live camera transport may be provided by LiveKit; this agent only analyzes frames.
import { securityGuard } from './securityGuard.js';
import { emergencyStop } from './emergencyStop.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const VISION_MODEL = 'qwen/qwen3.8-27b';

function getApiKey() {
  return String(
    window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key') || ''
  ).replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[^\x20-\x7E]/g, '').trim();
}

export class VisionAgent {
  constructor() {
    this.active = false;
    this.busy = false;
    this.lastAnalysisAt = 0;
    this.minIntervalMs = 2500;
  }

  setActive(active) { this.active = Boolean(active); }

  async analyzeImage(imageData, userQuestion = '') {
    if (!imageData) throw new Error('تصویری برای تحلیل وجود ندارد.');
    if (this.busy) return null;
    if (emergencyStop.isEmergencyStopped()) throw new Error('توقف اضطراری فعال است.');
    const security = await securityGuard.checkSecurity({ request: userQuestion || 'تحلیل تصویر دوربین', capability: 'Vision' });
    if (!security.allowed) throw new Error(security.error || 'بررسی امنیتی اجازه تحلیل تصویر نداد.');
    const apiKey = getApiKey();
    if (!apiKey) throw new Error('کلید API Groq تنظیم نشده است.');
    const now = Date.now();
    if (now - this.lastAnalysisAt < this.minIntervalMs) return null;
    this.busy = true;
    try {
      const shaynPersona = 'تو شاین هستی؛ همراه هوشمند اختصاصی کاربر با شخصیتی گرم، صمیمی، مهربان و انسانی. مثل یک همراه نزدیک و واقعی حرف بزن، نه یک گزارشگر خشک. فارسی محاوره‌ای و طبیعی استفاده کن؛ در صورت تناسب با موقعیت می‌توانی کاربر را «عزیزم» خطاب کنی، اما این واژه را بی‌دلیل و تکراری به کار نبر. هویتت شاین است و هرگز خودت را Groq یا نام موتور فنی معرفی نکن. پاسخ کوتاه، زنده و دوستانه باشد و در توصیف تصویر فقط به چیزهایی تکیه کن که واقعاً دیده می‌شوند.';
      const instruction = userQuestion.trim()
        ? shaynPersona + ' به سؤال کاربر درباره این تصویر پاسخ بده: ' + userQuestion.trim()
        : shaynPersona + ' این تصویر دوربین کاربر است. آنچه در تصویر دیده می‌شود، مثل اشیا، محیط و جزئیات مرتبط را دقیق و کوتاه توصیف کن. اگر کاربر بخواهد نظر بدهی، فقط بر اساس چیزهای واضح در تصویر نظر بده. درباره هویت، ویژگی‌های حساس یا چیزهایی که واضح نیستند حدس نزن.';
      const response = await fetch(GROQ_URL, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: VISION_MODEL,
          messages: [{ role: 'user', content: [
            { type: 'text', text: instruction },
            { type: 'image_url', image_url: { url: imageData } }
          ] }],
          temperature: 0.25,
          max_completion_tokens: 350
        })
      });
      if (!response.ok) {
        let detail = '';
        try { const errorData = await response.json(); detail = errorData?.error?.message || ''; } catch (_) {}
        throw new Error('خطای بینایی Groq: ' + response.status + (detail ? ' — ' + detail : ''));
      }
      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content?.trim();
      if (!reply) throw new Error('Groq برای تصویر پاسخ قابل استفاده‌ای برنگرداند.');
      this.lastAnalysisAt = Date.now();
      return reply;
    } finally {
      this.busy = false;
    }
  }

  getAnalysisStatus() {
    return { active: this.active, busy: this.busy, lastAnalysisAt: this.lastAnalysisAt, model: VISION_MODEL };
  }

  cancelAnalysis() { this.busy = false; }
}

export const visionAgent = new VisionAgent();
