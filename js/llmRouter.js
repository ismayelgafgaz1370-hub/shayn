const key = (name) => {
  try { return localStorage.getItem(name) || ''; } catch (_) { return ''; }
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function bestProxyUrl() {
  const pool = shaynProxyPool || await proxyPoolReady;
  if (!pool) return '';
  const best = await pool.best();
  return best?.url || '';
}

function proxyUrl() {
  try {
    return String(localStorage.getItem('shayn.proxy_url') || '').trim().replace(/\/$/, '');
  } catch (_) {
    return '';
  }
}

function proxyConfigured() {
  try { return !!proxyUrl() || !!shaynProxyPool?.list?.().length; } catch (_) { return !!proxyUrl(); }
}

function proxyEnabled() {
  try { return localStorage.getItem('shayn.proxy_enabled') === '1' && proxyConfigured(); } catch (_) { return false; }
}

function proxyToggleEnabled() {
  try { return localStorage.getItem('shayn.proxy_enabled') === '1'; } catch (_) { return false; }
}

async function proxyHealth() {
  const base = proxyUrl();
  if (!base) return false;
  try {
    const response = await fetch(base + '/health', { method: 'GET', cache: 'no-store' });
    return response.ok;
  } catch (_) {
    return false;
  }
}

async function waitForProxy() {
  if (!proxyToggleEnabled()) throw new Error('پروکسی خاموش است.');
  if (!proxyConfigured()) throw new Error('هیچ رله مورداعتمادی در استخر تنظیم نشده است.');
  while (proxyToggleEnabled()) {
    const best = await shaynProxyPool.best();
    if (best) return true;
    if (proxyUrl() && await proxyHealth()) return true;
    await sleep(2500);
  }
  throw new Error('پروکسی توسط کاربر خاموش شد.');
}
import { shaynOfflineCore } from './offlineCore.js';
import { shaynCoreManager } from './coreManager.js';

let multiAgentOrchestrator = null;
const multiAgentReady = import('./multiAgentOrchestrator.js')
  .then((module) => { multiAgentOrchestrator = module.multiAgentOrchestrator; return multiAgentOrchestrator; })
  .catch((error) => { console.warn('Multi-Agent module unavailable; cloud chat remains available:', error); return null; });

let shaynProxyPool = null;
const proxyPoolReady = import('./proxyPool.js')
  .then((module) => { shaynProxyPool = module.shaynProxyPool; return shaynProxyPool; })
  .catch((error) => { console.warn('Proxy pool unavailable; direct cloud chat remains available:', error); return null; });

async function requestJson(url, init, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    let body = null;
    try { body = await response.json(); } catch (_) {}
    if (!response.ok) {
      const detail = body?.error?.message || body?.error?.detail || body?.message || ('HTTP ' + response.status);
      const error = new Error(detail);
      error.status = response.status;
      throw error;
    }
    return body || {};
  } finally {
    clearTimeout(timer);
  }
}

function extractText(provider, data) {
  if (provider === 'openai') {
    if (typeof data?.output_text === 'string') return data.output_text;
    const items = Array.isArray(data?.output) ? data.output : [];
    return items.flatMap(item => Array.isArray(item?.content) ? item.content : [])
      .map(item => item?.text || '').filter(Boolean).join('\n').trim();
  }
  return String(data?.choices?.[0]?.message?.content || data?.output?.[0]?.content?.[0]?.text || '').trim();
}

export class LLMRouter {
  constructor() {
    this.providers = [
      { id: 'openai', key: 'shayn.openai_api_key', label: 'OpenAI', url: 'https://api.openai.com/v1/responses', model: 'gpt-6.2-sol' },
      { id: 'grok', key: 'shayn.grok_api_key', label: 'Grok', url: 'https://api.x.ai/v1/chat/completions', model: 'grok-4.7' },
      { id: 'groq', key: 'shayn.groq_api_key', label: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-20b' }
    ];
  }

  configured() {
    return this.providers.filter(provider => !!key(provider.key)).map(provider => provider.id);
  }

  async call(provider, messages) {
    const apiKey = key(provider.key) || (provider.id === 'groq' ? (window.GROQ_API_KEY || '') : '');
    if (!apiKey) throw new Error(provider.label + ' API key is not configured');
    if (proxyToggleEnabled() && !proxyConfigured()) {
      throw new Error('پروکسی روشن است اما آدرس پروکسی تنظیم نشده است.');
    }
    let proxy = proxyUrl();
    if (proxyToggleEnabled()) {
      const pool = shaynProxyPool || await proxyPoolReady;
      if (!pool) throw new Error('استخر پروکسی بارگذاری نشد.');
      const best = await pool.waitForBest(proxyToggleEnabled);
      proxy = best?.url || '';
      if (!proxy) throw new Error('پروکسی سالم در استخر پیدا نشد.');
    }
    const targetUrl = proxyToggleEnabled() ? proxy + '/v1/' + provider.id : provider.url;
    const headers = { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' };

    if (provider.id === 'openai') {
      return requestJson(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: provider.model,
          instructions: messages.find(m => m.role === 'system')?.content || '',
          input: messages.filter(m => m.role !== 'system').map(m => ({ role: m.role, content: m.content })),
          max_output_tokens: 1200
        })
      });
    }

    return requestJson(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: provider.model, messages, temperature: 0.7, max_tokens: 1200 })
    });
  }

  async generate(messages, options = {}) {
    // Core 1: cloud providers. Core 2: local/offline fallback.
    const userMessage = messages.find(message => message.role === 'user')?.content || '';
    const configured = this.providers.filter(provider => key(provider.key) || (provider.id === 'groq' && window.GROQ_API_KEY));
    const coreStatusQuestion = /(?:کدوم هسته|کدام هسته|چه هسته|هسته.*(?:استفاده|فعاله|فعال است)|الان.*هسته)/.test(String(userMessage).normalize('NFKC').toLocaleLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک'));
    if (coreStatusQuestion) {
      const decision = shaynCoreManager.choose(userMessage, { cloudAvailable: configured.length > 0, cloudCount: configured.length });
      return {
        text: 'برای پاسخ به همین سؤال از هسته محلی شاین استفاده می‌کنم؛ انتخاب هسته برای هر درخواست جداگانه انجام می‌شود.',
        provider: 'offline', model: shaynOfflineCore.version, core: 'local', coreDecision: { ...decision, primary: 'local', reason: 'درخواست درباره وضعیت و انتخاب هسته است و بدون سرویس ابری پاسخ داده می‌شود.' }
      };
    }
    const coreDecision = shaynCoreManager.choose(userMessage, { cloudAvailable: configured.length > 0, cloudCount: configured.length });
    if (coreDecision.primary === 'local' || !configured.length) {
      return { text: shaynOfflineCore.respond(userMessage), provider: 'offline', model: shaynOfflineCore.version, core: 'local', coreDecision };
    }

    if (coreDecision.primary === 'agent') {
      try {
        await multiAgentOrchestrator.initialize();
        const result = await multiAgentOrchestrator.delegateTask(
          { text: userMessage },
          { name: 'Chat', sensitive: false }
        );
        if (result?.success && result?.response) {
          return { text: String(result.response), provider: 'agent', model: 'orchestrator', core: 'agent', coreDecision };
        }
      } catch (_) {}
      // If the agent path cannot respond, continue to the available cloud models.
    }

    const errors = [];
    const preferred = options.preferredProvider;
    const ordered = [...configured].sort((a, b) => (a.id === preferred ? -1 : b.id === preferred ? 1 : 0));
    for (const provider of ordered) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const data = await this.call(provider, messages);
          const text = extractText(provider.id, data);
          if (!text) throw new Error('پاسخ خالی از ' + provider.label);
          return { text, provider: provider.id, model: provider.model, core: configured.length > 1 ? 'multi-model' : 'cloud', coreDecision, transport: proxyEnabled() ? 'privacy-proxy' : 'direct' };
        } catch (error) {
          if (proxyToggleEnabled() && proxyConfigured() && !error?.status) {
            errors.push(provider.label + ': اتصال پروکسی قطع شد؛ شاین منتظر اتصال مجدد می‌ماند.');
            try {
              await waitForProxy();
              attempt--;
              continue;
            } catch (proxyError) {
              errors.push(provider.label + ': ' + (proxyError?.message || String(proxyError)));
            }
          }
          errors.push(provider.label + ': ' + (error?.message || String(error)));
          if (attempt === 0 && /429|408|timeout|network|failed|fetch/i.test(error?.message || '')) await sleep(350);
        }
      }
    }
    const problemReport = {
      hasProblem: true,
      section: 'موتورهای هوش ابری',
      title: 'همه موتورهای ابری ناموفق بودند',
      details: errors,
      message: 'شاین نتوانست از موتورهای ابری استفاده کند؛ علت و بخش مشکل‌دار را گزارش کردم و پاسخ را با هسته محلی ادامه می‌دهم.'
    };
    return {
      text: shaynOfflineCore.respond(userMessage),
      provider: 'offline',
      model: shaynOfflineCore.version,
      core: 'local',
      coreDecision,
      cloudErrors: errors,
      problemReport
    };
  }
}

export const llmRouter = new LLMRouter();
