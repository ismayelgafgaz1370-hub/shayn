// Shayn Five-Core Request Pipeline v1.0.0
// Core 1: normalize user request
// Core 2: understand and choose intent
// Core 3: translate intent into an agent command
// Agent: execute the specialized capability
// Core 4: validate/normalize the agent result
// Core 5: return a render-ready payload for the chat UI

const OUTPUT_TYPES = {
  image_generation: 'image',
  voice: 'audio',
  video_generation: 'video',
  file_management: 'file',
  vision: 'text',
  web_search: 'text',
  research: 'text',
  shopping: 'text',
  travel: 'text',
  income: 'text',
  finance: 'text',
  calendar: 'text',
  device_control: 'text',
  communication: 'text',
  chat: 'text'
};

function normalize(text) {
  return String(text || '')
    .normalize('NFKC')
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function explicitIntent(text) {
  const value = normalize(text);
  // Media requests are deliberately checked before web/search classification.
  if (/(?:عکس|تصویر|یه\s+عکس|یک\s+عکس|عکس\s+از|تصویر\s+از|تصویر\s+ی|عکس\s+ی).*(?:بده|بساز|درست\s+کن|تولید\s+کن|بسازش|نشون\s+بده|بیار)/i.test(value) ||
      /^(?:عکس|تصویر)\s+(?:بده|بساز|درست\s+کن|تولید\s+کن)/i.test(value)) return 'image_generation';
  if (/(?:ویدیو|ویدئو|فیلم).*(?:بساز|درست\s+کن|تولید\s+کن|بده)/i.test(value)) return 'video_generation';
  if (/(?:صوتی|صدا).*(?:کن|بده|بساز|تولید)|(?:بلند|با صدا)\s+بخوان/i.test(value)) return 'voice';
  return null;
}

function fallbackIntent(text) {
  const value = normalize(text).toLowerCase();
  const forced = explicitIntent(value);
  if (forced) return forced;
  if (/(?:بگرد|جستجو\s*کن|جست‌وجو\s*کن|روی\s*اینترنت|در\s*اینترنت|آخرین\s+خبر|اخبار|قیمت\s+امروز|نرخ\s+فعلی)/i.test(value)) return 'web_search';
  if (/(?:تحقیق|بررسی\s+کامل|گزارش\s+جامع)/i.test(value)) return 'research';
  if (/(?:بخر|خرید|محصول|ارزان‌ترین)/i.test(value)) return 'shopping';
  if (/(?:هتل|پرواز|بلیط|بلیت|سفر|رزرو)/i.test(value)) return 'travel';
  if (/(?:درآمد|کسب\s+درآمد)/i.test(value)) return 'income';
  if (/(?:تقویم|یادآور|یادآوری)/i.test(value)) return 'calendar';
  if (/(?:عکس|تصویر|ویدیو|ویدئو|فیلم|فایل|صوت|صدا)/i.test(value)) return 'chat';
  return 'chat';
}

function outputTypeFor(intent) {
  return OUTPUT_TYPES[intent] || 'text';
}

function isUsableResult(value) {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (value instanceof Blob) return value.size > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

export class ShaynFiveCorePipeline {
  constructor(options = {}) {
    this.understanding = options.understanding || null;
    this.semanticRouter = options.semanticRouter || null;
    this.core = options.core || null;
    this.agentExecutor = options.agentExecutor || null;
    this.version = '1.0.0';
  }

  // Core 1
  receive(userText) {
    const original = String(userText || '').trim();
    return {
      core: 1,
      original,
      normalized: normalize(original),
      receivedAt: new Date().toISOString()
    };
  }

  // Core 2
  async understand(request) {
    const explicit = explicitIntent(request.normalized);
    let understood = this.understanding
      ? this.understanding.understand(request.normalized)
      : { canonicalText: request.normalized, intent: 'unknown', confidence: 0 };

    let intent = explicit || understood.intent || 'unknown';
    if (intent === 'unknown' && this.semanticRouter) {
      try {
        const route = await this.semanticRouter.classify(request.normalized, understood);
        if (route?.intent) intent = route.intent;
        else if (route?.route === 'web_search') intent = 'web_search';
      } catch (_) {}
    }
    if (intent === 'unknown' || !intent) intent = fallbackIntent(request.normalized);

    // Explicit media intent always wins over a web-search route.
    if (explicit) intent = explicit;

    return {
      ...request,
      core: 2,
      understood,
      intent,
      confidence: explicit ? 1 : Number(understood.confidence || 0),
      canonicalText: explicit ? request.normalized : (understood.canonicalText || request.normalized),
      outputType: outputTypeFor(intent),
      understoodAt: new Date().toISOString()
    };
  }

  // Core 3
  buildAgentCommand(plan) {
    const instruction = plan.canonicalText || plan.normalized || plan.original;
    return {
      core: 3,
      agent: plan.intent,
      intent: plan.intent,
      instruction,
      outputType: plan.outputType,
      originalRequest: plan.original,
      context: {
        understoodIntent: plan.understood?.intent || plan.intent,
        confidence: plan.confidence
      },
      createdAt: new Date().toISOString()
    };
  }

  // Agent
  async callAgent(command, memoryContext = '') {
    if (!this.agentExecutor) throw new Error('Agent executor unavailable.');
    return this.agentExecutor(command.intent, command.instruction, memoryContext);
  }

  // Core 4
  processAgentResult(command, agentResult) {
    const valid = isUsableResult(agentResult);
    const mediaHint = command.outputType;
    let payload = agentResult;

    // Normalize common agent wrappers without destroying the original result.
    if (typeof agentResult === 'object' && agentResult) {
      payload = { ...agentResult, _shaynPipeline: { core: 4, agent: command.agent, outputType: mediaHint } };
    } else {
      payload = agentResult;
    }

    return {
      core: 4,
      ok: valid,
      agent: command.agent,
      outputType: mediaHint,
      payload,
      reason: valid ? null : 'Agent خروجی قابل استفاده‌ای برنگرداند.',
      processedAt: new Date().toISOString()
    };
  }

  // Core 5
  prepareForChat(processed) {
    if (!processed.ok) {
      return {
        core: 5,
        ok: false,
        renderType: 'text',
        value: processed.reason || 'خروجی قابل نمایش دریافت نشد.'
      };
    }
    return {
      core: 5,
      ok: true,
      renderType: processed.outputType || 'text',
      value: processed.payload,
      readyForChat: true,
      preparedAt: new Date().toISOString()
    };
  }

  async run(userText, options = {}) {
    const c1 = this.receive(userText);
    const c2 = await this.understand(c1);
    const c3 = this.buildAgentCommand(c2);
    const memoryContext = options.memoryContext || '';
    const agentResult = await this.callAgent(c3, memoryContext);
    const c4 = this.processAgentResult(c3, agentResult);
    return {
      ...this.prepareForChat(c4),
      pipeline: { version: this.version, core1: c1, core2: c2, core3: c3, core4: c4 }
    };
  }
}

export function createShaynFiveCorePipeline(options) {
  return new ShaynFiveCorePipeline(options);
}

window.ShaynFiveCorePipeline = { ShaynFiveCorePipeline, createShaynFiveCorePipeline };
