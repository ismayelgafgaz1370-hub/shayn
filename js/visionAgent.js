// Shayn Vision Agent — Groq Vision is the visual intelligence layer.
// Live camera transport may be provided by LiveKit; this agent only analyzes frames.
import { securityGuard } from './securityGuard.js';
import { emergencyStop } from './emergencyStop.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const VISION_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_PROXY_URL = 'https://muddy-dust-a7f1.ismayelgaf1370.workers.dev';

function getProxyUrl() {
  try {
    return String(localStorage.getItem('shayn.proxy_url') || DEFAULT_PROXY_URL).trim().replace(/\/$/, '');
  } catch (_) {
    return DEFAULT_PROXY_URL;
  }
}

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
      const shaynPersona = 'تو شاین هستی؛ همراه هوشمند اختصاصی و صمیمی کاربر. در تماس تصویری هم دقیقاً با همین شخصیت حرف بزن: گرم، مهربان، انسانی و طبیعی، نه مثل گزارشگر یا ربات فنی. فارسی محاوره‌ای و زنده استفاده کن؛ اگر موقعیت مناسب بود می‌توانی کاربر را «عزیزم» خطاب کنی، اما نه بی‌دلیل و تکراری. وقتی کاربر چیزی را نشان می‌دهد، اول مثل یک همراه واقعی واکنش کوتاه و طبیعی نشان بده و بعد توضیح لازم را بده. هویتت شاین است و هرگز خودت را Groq یا نام موتور فنی معرفی نکن. فقط بر اساس چیزهایی که واقعاً در تصویر دیده می‌شوند صحبت کن و درباره موارد نامشخص حدس نزن.';
      const instruction = userQuestion.trim()
        ? shaynPersona + ' به سؤال کاربر درباره این تصویر پاسخ بده: ' + userQuestion.trim()
        : shaynPersona + ' این تصویر دوربین کاربر است. آنچه در تصویر دیده می‌شود، مثل اشیا، محیط و جزئیات مرتبط را دقیق و کوتاه توصیف کن. اگر کاربر بخواهد نظر بدهی، فقط بر اساس چیزهای واضح در تصویر نظر بده. درباره هویت، ویژگی‌های حساس یا چیزهایی که واضح نیستند حدس نزن.';
      const requestBody = JSON.stringify({
        model: VISION_MODEL,
        messages: [{ role: 'user', content: [
          { type: 'text', text: instruction },
          { type: 'image_url', image_url: { url: imageData } }
        ] }],
        temperature: 0.25,
        max_completion_tokens: 350
      });
      const headers = { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' };
      const proxyUrl = getProxyUrl();
      let response;
      let proxyError = null;
      try {
        response = await fetch(proxyUrl + '/v1/groq', {
          method: 'POST',
          headers,
          body: requestBody,
          cache: 'no-store'
        });
      } catch (error) {
        proxyError = error;
      }
      if (!response) {
        try {
          response = await fetch(GROQ_URL, {
            method: 'POST',
            headers,
            body: requestBody,
            cache: 'no-store'
          });
        } catch (error) {
          throw new Error('اتصال به Groq از مسیر Worker شاین و مسیر مستقیم برقرار نشد.' + (proxyError?.message ? ' ' + proxyError.message : ''));
        }
      }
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
