const key = (name) => {
  try {
    const direct = localStorage.getItem(name);
    if (direct && direct.trim()) return direct.trim();
    const short = name.replace(/^shayn\./, '');
    const alt = localStorage.getItem('shayn.api_key.' + short);
    return alt && alt.trim() ? alt.trim() : '';
  } catch (_) { return ''; }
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
  const pool = shaynProxyPool || await proxyPoolReady;
  if (!pool) throw new Error('استخر پروکسی بارگذاری نشد.');
  while (proxyToggleEnabled()) {
    const best = await pool.best();
    if (best) return true;
    if (proxyUrl() && await proxyHealth()) return true;
    await sleep(2500);
  }
  throw new Error('پروکسی توسط کاربر خاموش شد.');
}

let shaynOfflineCore = null;
const offlineCoreReady = import('./offlineCore.js?v=158')
  .then((module) => { shaynOfflineCore = module.shaynOfflineCore; return shaynOfflineCore; })
  .catch((error) => { console.warn('Offline core unavailable:', error); return null; });

let shaynCoreManager = null;
const coreManagerReady = import('./coreManager.js?v=158')
  .then((module) => { shaynCoreManager = module.shaynCoreManager; return shaynCoreManager; })
  .catch((error) => { console.warn('Core manager unavailable:', error); return null; });

let multiAgentOrchestrator = null;
const multiAgentReady = import('./multiAgentOrchestrator.js?v=158')
  .then((module) => { multiAgentOrchestrator = module.multiAgentOrchestrator; return multiAgentOrchestrator; })
  .catch((error) => { console.warn('Multi-Agent module unavailable; cloud chat remains available:', error); return null; });

let shaynProxyPool = null;
const proxyPoolReady = import('./proxyPool.js?v=158')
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

function shouldUseDeepReasoning(userText, conversation) {
  const text = String(userText || '').trim();
  const normalized = text.normalize('NFKC').toLocaleLowerCase();
  const complexSignals = [
    /چرا|چگونه|چطور|تحلیل|بررسی|مقایسه|استدلال|منطقی|تصمیم|برنامه.?ریزی/,
    /مرحله.?به.?مرحله|از صفر|کامل|عمیق|دقیق|موشکافانه|چند بخش|چند گزینه/,
    /اگر .* آنگاه|فرض کنیم|سناریو|مزایا|معایب|ریسک|احتمال/,
    /کد|فرمول|محاسبه|داده|جدول|گزارش/
  ];
  const longContext = String(conversation || '').length > 7000;
  return text.length > 220 || complexSignals.some(pattern => pattern.test(normalized)) || longContext;
}

function isWeakChatReply(text, userText) {
  const reply = String(text || '').trim();
  const user = String(userText || '').trim();
  if (!reply) return true;
  if (user && reply === user) return true;
  if (user && reply.length < 24 && user.length > 80) return true;
  if (/^(?:پاسخی دریافت نشد|نمی.?دونم|اطلاعاتی ندارم)[.!؟]?$/i.test(reply)) return true;
  return false;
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
      { id: 'openai', key: 'shayn.openai_api_key', label: 'OpenAI Astra', url: 'https://api.openai.com/v1/responses', model: 'gpt-6.2-astra' },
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
          max_output_tokens: 2200
        })
      });
    }

    if (provider.id === 'groq' && !proxyToggleEnabled()) {
      try {
        return await requestJson(targetUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: provider.model,
            messages,
            temperature: 0.65,
            max_tokens: 1800,
            reasoning_effort: shouldUseDeepReasoning(
              messages.filter(message => message.role === 'user').at(-1)?.content || '',
              messages.map(message => String(message.content || '')).join('\\n')
            ) ? 'high' : 'medium',
            reasoning_format: 'hidden'
          })
        });
      } catch (chatError) {
        // Do not spend a second request on authentication, quota, or provider errors.
        // The alternate Responses endpoint is only a transport/compatibility fallback.
        if (chatError?.status && ![404, 405, 415].includes(chatError.status)) throw chatError;
        const responsesData = await requestJson('https://api.groq.com/openai/v1/responses', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: provider.model,
            input: messages.map(message => ({
              role: message.role,
              content: [{ type: 'input_text', text: String(message.content || '') }]
            })),
            max_output_tokens: 1200
          })
        });
        return { choices: [{ message: { content: String(responsesData?.output_text || '') } }] };
      }
    }

    return requestJson(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: provider.model, messages, temperature: 0.7, max_tokens: 1200 })
    });
  }

  async generate(messages, options = {}) {
    // Keep cloud requests comfortably below provider TPM limits. The chat UI may
    // accumulate a large system prompt + memory + recent history, so never send
    // the whole internal context to the model unchanged.
    const compactMessages = (() => {
      const system = messages.find(message => message.role === 'system');
      const systemText = String(system?.content || '');
      const conversation = messages
        .filter(message => message.role !== 'system' && (message.role === 'user' || message.role === 'assistant'))
        .slice(-12)
        .map(message => ({
          role: message.role,
          content: String(message.content || '').slice(-6500)
        }));
      const MAX_SYSTEM_CHARS = 18000;
      const MAX_TOTAL_CHARS = 30000;
      const compactSystem = systemText.length > MAX_SYSTEM_CHARS
        ? systemText.slice(0, 11500) + '\n\n[بخش میانی زمینه فشرده شد.]\n\n' + systemText.slice(-6000)
        : systemText;
      let compact = [{ role: 'system', content: compactSystem }, ...conversation];
      let total = compact.reduce((sum, message) => sum + String(message.content || '').length, 0);
      while (total > MAX_TOTAL_CHARS && compact.length > 2) {
        const removeIndex = compact.findIndex((message, index) => index > 0 && message.role === 'assistant');
        if (removeIndex < 0) break;
        compact.splice(removeIndex, 1);
        total = compact.reduce((sum, message) => sum + String(message.content || '').length, 0);
      }
      if (!compact.some(message => message.role === 'user')) {
        compact.push({ role: 'user', content: 'لطفاً به درخواست کاربر پاسخ بده.' });
      }
      return compact;
    })();
    messages = compactMessages;

    // Online/cloud engine is always the primary response path.
    // Local/offline is used only when no cloud key exists or every cloud provider fails.
    const userMessage = messages.filter(message => message.role === 'user').at(-1)?.content || '';
    // Free-only mode: use Groq's free tier when configured. Never silently spend paid OpenAI/Grok API credits.
    const configured = this.providers.filter(provider => provider.id === 'groq' && (key(provider.key) || window.GROQ_API_KEY));
    const normalizedMessage = String(userMessage).normalize('NFKC').toLocaleLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک');
    const coreStatusQuestion = /(?:کدوم هسته|کدام هسته|چه هسته|هسته.*(?:استفاده|فعاله|فعال است)|الان.*هسته)/.test(normalizedMessage);

    // This diagnostic question is intentionally local so it does not consume an online request.
    if (coreStatusQuestion) {
      const manager = shaynCoreManager || await coreManagerReady;
      if (manager) {
        const decision = manager.choose(userMessage, { cloudAvailable: configured.length > 0, cloudCount: configured.length });
        return {
          text: 'برای پاسخ به همین سؤال از هسته محلی شاین استفاده می‌کنم؛ انتخاب هسته برای هر درخواست جداگانه انجام می‌شود.',
          provider: 'offline',
          model: 'local',
          core: 'local',
          coreDecision: { ...decision, primary: 'local', reason: 'درخواست درباره وضعیت و انتخاب هسته است و بدون سرویس ابری پاسخ داده می‌شود.' }
        };
      }
    }

    // No online key: local engine is the only available path.
    if (!configured.length) {
      const offline = shaynOfflineCore || await offlineCoreReady;
      if (!offline) {
        return { text: 'موتور پاسخ محلی شاین در حال بارگذاری است؛ لطفاً دوباره همین پیام را بفرست.', provider: 'offline-loading', model: 'fallback', core: 'local' };
      }
      return { text: offline.respond(userMessage), provider: 'offline', model: offline.version, core: 'local' };
    }

    const errors = [];
    const preferred = options.preferredProvider;
    const ordered = [...configured].sort((a, b) => (a.id === preferred ? -1 : b.id === preferred ? 1 : 0));

    // Online-first: try the configured cloud providers before any local fallback.
    for (const provider of ordered) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const conversationForReasoning = messages.map(message => String(message.content || '')).join('\n');
          const deepReasoning = shouldUseDeepReasoning(userMessage, conversationForReasoning);
          const requestMessages = deepReasoning
            ? [...messages, { role: 'system', content: 'این درخواست پیچیده است. در همین پاسخ، منظور واقعی کاربر، زمینه و حافظه مرتبط، همه محدودیت‌ها و شرط‌ها، گزینه‌های ممکن، منطق، محاسبات و عدم‌قطعیت را دقیق بررسی کن. اگر داده‌ای نداری حدس را واقعیت جلوه نده. پاسخ نهایی را کامل اما متناسب با نیاز کاربر بنویس و تحلیل داخلی را نمایش نده.' }]
            : messages;
          // One model request per turn: deeper reasoning is requested in the same call to conserve free-tier quota.
          const data = await this.call(provider, requestMessages);
          let text = extractText(provider.id, data);
          if (!text) throw new Error('پاسخ خالی از ' + provider.label);
          if (isWeakChatReply(text, userMessage)) {
            const repairInstruction = {
              role: 'system',
              content: 'پاسخ قبلی تکراری، ناقص یا نامرتبط بود. درخواست کاربر را دوباره بفهم و یک پاسخ مستقیم، طبیعی و کامل بده. متن درخواست را عیناً تکرار نکن. اگر اطلاعات کافی نداری، یک سؤال روشن‌کننده بپرس و چیزی نساز.'
            };
            const repairMessages = requestMessages.length && requestMessages[0].role === 'system'
              ? [requestMessages[0], repairInstruction, ...requestMessages.slice(1)]
              : [repairInstruction, ...requestMessages];
            const repaired = await this.call(provider, repairMessages);
            const repairedText = extractText(provider.id, repaired);
            if (repairedText && !isWeakChatReply(repairedText, userMessage)) text = repairedText;
            else throw new Error('پاسخ مدل تکراری یا ناقص بود؛ تلاش اصلاحی هم نتیجه قابل استفاده نداد.');
          }
          return {
            text,
            provider: provider.id,
            model: provider.model,
            core: configured.length > 1 ? 'multi-model' : 'cloud',
            coreDecision: { primary: 'cloud', reason: 'موتور آنلاین اولویت اول است.' },
            transport: proxyEnabled() ? 'privacy-proxy' : 'direct'
          };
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

    // Every online provider failed: fall back to local only now.
    const offline = shaynOfflineCore || await offlineCoreReady;
    if (!offline) {
      return {
        text: 'موتورهای آنلاین در دسترس نبودند و موتور محلی هم هنوز بارگذاری نشده است؛ لطفاً دوباره پیام را بفرست.',
        provider: 'offline-loading',
        model: 'fallback',
        core: 'local',
        cloudErrors: errors
      };
    }

    const problemReport = {
      hasProblem: true,
      section: 'موتورهای هوش ابری',
      title: 'همه موتورهای ابری ناموفق بودند',
      details: errors,
      message: 'شاین ابتدا موتور آنلاین را امتحان کرد؛ چون همه موتورهای آنلاین ناموفق بودند، پاسخ با هسته محلی ادامه داده شد.'
    };

    return {
      text: offline.respond(userMessage),
      provider: 'offline',
      model: offline.version,
      core: 'local',
      coreDecision: { primary: 'local', reason: 'همه موتورهای آنلاین قبل از fallback محلی امتحان شدند.' },
      cloudErrors: errors,
      problemReport
    };
  }
}

export const llmRouter = new LLMRouter();
