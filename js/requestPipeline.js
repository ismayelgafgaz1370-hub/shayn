// Shayn Five-Core Pipeline v4.2.0
// Contract:
// Core 1 = language adapter only. It MUST NOT decide intent, choose an agent, or execute work.
// Core 2 = Shayn's main brain. It interprets the normalized request and produces the execution plan. It never selects an Agent.
// Core 3 = Agent selector. It selects exactly one Agent and builds only that Agent's executable command.
// Agent = executes only the selected specialist capability.
// Core 4 = verifier. It only validates the Agent result and reports whether it is usable.
// Core 5 = output presenter. It alone detects final output type and prepares text/image/audio/video/file delivery.

const AGENT_ALIASES = Object.freeze({
  location: 'location-agent',
  image_generation: 'image-generation-agent',
  voice: 'voice-agent',
  tts: 'voice-agent',
  video_generation: 'video-generation-agent',
  vision: 'vision-agent',
  web_search: 'web-search-agent',
  research: 'research-agent',
  shopping: 'shopping-agent',
  travel: 'travel-agent',
  file_management: 'file-agent',
  calendar: 'calendar-agent',
  device_control: 'device-control-agent',
  communication: 'communication-agent',
  chat: 'chat-agent'
});

function cleanText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u200b\u200c\u200d\u2060]/g, ' ')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function unique(list) {
  return [...new Set((Array.isArray(list) ? list : []).map(cleanText).filter(Boolean))];
}

function classifyRequestMode(text) {
  const value = cleanText(text);
  if (/(?:آخرین\s+خبر|جدیدترین\s+خبر|اخبار|خبرهای?\s+(?:جدید|امروز)|اخبار?\s+تکنولوژی|اخبار?\s+فناوری|tech(?:nology)?\s+news|latest\s+news|خبر\s+تکنولوژی|خبر\s+فناوری)/i.test(value)) return 'execution';
  if (explicitIntent(value)) return 'execution';
  const executable = /من\s+کجام|موقعیت|لوکیشن|location|پیدا\s+کن|جستجو\s*کن|جست‌وجو\s*کن|بگرد|بساز|درست\s+کن|تولید\s+کن|باز\s*کن|اجرا\s+کن|ارسال\s+کن|بفرست|ذخیره\s+کن|یادآوری\s+کن|رزرو\s+کن|بخر|بفروش|دانلود\s+کن|آپلود\s+کن|ترجمه\s+کن|خلاصه\s+کن|تبدیل\s+کن/i;
  return executable.test(value) ? 'execution' : 'chat';
}

function explicitIntent(text) {
  const value = cleanText(text);
  if (/(?:من\s+کجام|موقعیت(?:\s+من)?|لوکیشن(?:\s+من)?|location)/i.test(value)) return 'location';
  // This is a deterministic safety net for obvious executable media commands.
  if (/(?:عکس|تصویر|یه\s+عکس|یک\s+عکس|عکس\s+از|تصویر\s+از|تصویر\s+ی|عکس\s+ی).*(?:بده|بساز|درست\s+کن|تولید\s+کن|بسازش|نشون\s+بده|بیار)/i.test(value) ||
      /^(?:عکس|تصویر)\s+(?:بده|بساز|درست\s+کن|تولید\s+کن)/i.test(value)) return 'image_generation';
  if (/(?:ویدیو|ویدئو|فیلم).*(?:بساز|درست\s+کن|تولید\s+کن|بده)/i.test(value)) return 'video_generation';
  if (/(?:صوتی|صدا).*(?:کن|بده|بساز|تولید)|(?:بلند|با صدا)\s+بخوان/i.test(value)) return 'voice';
  return null;
}

function fallbackIntent(text) {
  const value = cleanText(text).toLowerCase();
  const forced = explicitIntent(value);
  if (forced) return forced;
  if (/(?:بگرد|جستجو\s*کن|جست‌وجو\s*کن|روی\s*اینترنت|در\s*اینترنت|آخرین\s+خبر|اخبار|قیمت\s+امروز|نرخ\s+فعلی)/i.test(value)) return 'web_search';
  if (/(?:تحقیق|بررسی\s+کامل|گزارش\s+جامع)/i.test(value)) return 'research';
  if (/(?:بخر|خرید|محصول|ارزان‌ترین)/i.test(value)) return 'shopping';
  if (/(?:هتل|پرواز|بلیط|بلیت|سفر|رزرو)/i.test(value)) return 'travel';
  if (/(?:درآمد|کسب\s+درآمد)/i.test(value)) return 'income';
  if (/(?:تقویم|یادآور|یادآوری)/i.test(value)) return 'calendar';
  return 'chat';
}

function extractConstraints(text, understanding = null) {
  const value = cleanText(text);
  const constraints = [];
  if (/(?:فارسی|به\s+فارسی|زبان\s+فارسی)/i.test(value)) constraints.push('پاسخ به فارسی');
  if (/(?:کوتاه|مختصر)/i.test(value)) constraints.push('مختصر و مستقیم');
  if (/(?:کامل|جامع|با جزئیات)/i.test(value)) constraints.push('کامل و با جزئیات');
  if (/(?:فقط|تنها)/i.test(value)) constraints.push('فقط خروجی درخواست‌شده');
  if (/(?:بدون\s+لینک|لینک\s+نده)/i.test(value)) constraints.push('بدون لینک');
  for (const item of (Array.isArray(understanding?.constraints) ? understanding.constraints : [])) {
    if (typeof item === 'string' && item.trim()) constraints.push(item.trim());
  }
  return unique(constraints);
}

function inferMemoryNeed(text, understanding = null) {
  const value = cleanText(text);
  if (/(?:یادت|یادآوری|به\s+خاطر\s+بسپار|ذخیره\s+کن|حافظه)/i.test(value)) return 'required';
  if (understanding?.memory === true || understanding?.requiresMemory === true) return 'required';
  return 'none';
}

function inferApprovalNeed(intent, text) {
  const value = cleanText(text);
  if (['shopping','travel','calendar','communication','device_control'].includes(intent) && /(?:بخر|رزرو\s+کن|ارسال\s+کن|حذف\s+کن|تماس\s+بگیر|پرداخت)/i.test(value)) return true;
  return false;
}

function validateCoreContract(core, contract, value) {
  if (!value || typeof value !== 'object') throw new Error('قرارداد هسته '+core+' نامعتبر است.');
  if (value.core !== core || value.contract !== contract) throw new Error('خروجی هسته '+core+' با قرارداد مورد انتظار مطابقت ندارد.');
  return value;
}

function isUsableResult(value) {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (value instanceof Blob) return value.size > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function parseJsonSafely(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text || !/^[\[{]/.test(text)) return value;
  try { return JSON.parse(text); } catch (_) { return value; }
}

function unwrapResult(value) {
  let current = parseJsonSafely(value);
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    if (!current || typeof current !== 'object') break;
    if (seen.has(current)) break;
    seen.add(current);
    const key = ['output', 'result', 'data', 'content', 'mediaUrl', 'image_url', 'audio_url', 'video_url', 'file_url', 'download_url']
      .find(k => current[k] !== undefined && current[k] !== null);
    if (!key) break;
    current = parseJsonSafely(current[key]);
  }
  return current;
}

export class ShaynCore1LanguageAdapter {
  constructor() { this.name = 'core-1-language-adapter'; this.version = '2.0.0'; }

  receive(userText) {
    const original = String(userText ?? '').trim();
    if (!original) throw new Error('درخواست کاربر خالی است.');
    const normalized = cleanText(original);
    return Object.freeze({
      core: 1,
      contract: 'language-adapter-only',
      original,
      normalized,
      language: /[\u0600-\u06FF]/.test(original) ? 'fa' : 'unknown',
      // Core 1 deliberately exposes no intent, agent, execution, validation or presentation decision.
      requestType: classifyRequestMode(normalized),
      decision: null,
      agent: null,
      receivedAt: new Date().toISOString()
    });
  }
}

export class ShaynCore2Reasoner {
  constructor(options = {}) {
    this.understanding = options.understanding || null;
    this.semanticRouter = options.semanticRouter || null;
    this.name = 'core-2-reasoner';
    this.version = '3.2.0';
  }

  async decide(request, context = {}) {
    const explicit = explicitIntent(request.normalized);
    const forcedWebSearch = /(?:آخرین\s+خبر|جدیدترین\s+خبر|اخبار|خبرهای?\s+(?:جدید|امروز)|اخبار?\s+تکنولوژی|اخبار?\s+فناوری|tech(?:nology)?\s+news|latest\s+news|خبر\s+تکنولوژی|خبر\s+فناوری)/i.test(request.normalized) ? 'web_search' : null;
    if (request.requestType === 'chat') return { ...request, core: 2, contract: 'reasoned-plan', route: 'chat', intent: 'chat', goal: request.normalized, agent: null, confidence: 1, reasoning: { selectedBy: 'core1-chat-classification', noAgentRequired: true }, constraints: [], memoryNeed: 'none', approvalRequired: false, executionMode: 'chat', handoff: { fromCore: 1, toCore: 'chat-ui', normalizedInput: request.normalized, immutableOriginal: request.original, language: request.language }, memoryContext: context.memoryContext || '', successCriteria: ['نمایش درخواست در رابط گفت‌وگوی عادی'], priority: 'normal', decidedAt: new Date().toISOString() };

    let understood = null;
    if (this.understanding) {
      try { understood = this.understanding.understand(request.normalized); } catch (_) { understood = null; }
    }

    let intent = explicit || forcedWebSearch || understood?.intent || 'unknown';
    if (!explicit && /(?:من\s+کجام|موقعیت(?:\s+من)?|لوکیشن(?:\s+من)?|location)/i.test(request.normalized)) intent = 'location';
    let routeEvidence = [];
    if (!explicit && this.semanticRouter) {
      try {
        const route = await this.semanticRouter.classify(request.normalized, understood || {});
        if (route?.intent) intent = route.intent;
        else if (route?.route) intent = route.route;
        routeEvidence = Array.isArray(route?.signals) ? route.signals : [];
      } catch (_) {}
    }
    if (!intent || intent === 'unknown') intent = fallbackIntent(request.normalized);
    if (explicit || forcedWebSearch) intent = explicit || forcedWebSearch;

    const canonicalText = cleanText(understood?.canonicalText || request.normalized);
    const constraints = extractConstraints(request.normalized, understood);
    const memoryNeed = inferMemoryNeed(request.normalized, understood);
    const approvalRequired = inferApprovalNeed(intent, request.normalized);
    const confidence = explicit ? 1 : Math.max(
      Number(understood?.confidence || 0),
      intent === 'chat' ? 0.55 : 0.45
    );

    return {
      ...request,
      core: 2,
      contract: 'reasoned-plan',
      goal: canonicalText,
      intent,
      agent: null, // Core 2 does not choose an Agent; Core 3 does.
      confidence: Math.min(1, confidence),
      reasoning: {
        explicitSignal: explicit || null,
        understandingIntent: understood?.intent || null,
        semanticSignals: unique(routeEvidence),
        selectedBy: explicit ? 'explicit-signal' : understood?.intent ? 'understanding' : 'fallback'
      },
      constraints,
      memoryNeed,
      approvalRequired,
      executionMode: approvalRequired ? 'approval-gated' : 'execute',
      handoff: {
        fromCore: 1,
        toCore: 2,
        normalizedInput: request.normalized,
        immutableOriginal: request.original,
        language: request.language,
      },
      memoryContext: context.memoryContext || '',
      successCriteria: [
        'اجرای دقیق هدف کاربر',
        'حفظ زبان و معنای درخواست',
        'عدم تغییر بی‌دلیل دامنه درخواست'
      ],
      priority: /(?:فوری|الان|سریع|ضروری)/i.test(request.normalized) ? 'high' : 'normal',
      decidedAt: new Date().toISOString()
    };
  }
}

export class ShaynCore3AgentCompiler {
  constructor() { this.name = 'core-3-agent-selector'; this.version = '3.0.0'; }

  compile(plan) {
    const selectedAgent = AGENT_ALIASES[plan.intent] || AGENT_ALIASES.chat;
    const instruction = [
      'نقش Agent: اجرای تخصصی همین مأموریت.',
      'هدف کاربر: ' + plan.goal,
      'معیارهای موفقیت: ' + plan.successCriteria.join('؛ '),
      plan.constraints.length ? 'محدودیت‌ها: ' + plan.constraints.join('؛ ') : '',
      'انتخاب Agent توسط هسته ۳ انجام شده است: ' + selectedAgent,
      'مهم: درخواست را دوباره مسیریابی نکن؛ فقط مأموریت تخصصی ابلاغ‌شده را اجرا کن.',
      'مهم: نتیجه خام اجرای مأموریت را برگردان.'
    ].filter(Boolean).join('\n');

    return {
      core: 3,
      contract: 'agent-command',
      agent: selectedAgent,
      intent: plan.intent,
      instruction,
      goal: plan.goal,
      originalRequest: plan.original,
      confidence: plan.confidence,
      priority: plan.priority,
      successCriteria: [...plan.successCriteria],
      constraints: [...plan.constraints],
      createdAt: new Date().toISOString()
    };
  }
}

export class ShaynCore4ResultInspector {
  constructor() { this.name = 'core-4-result-inspector'; this.version = '2.0.0'; }

  process(command, agentResult) {
    const parsed = parseJsonSafely(agentResult);
    const unwrapped = unwrapResult(parsed);
    const usable = isUsableResult(parsed);
    const issues = [];

    if (!usable) issues.push('agent_empty_result');

    // Keep the full original object for Output Core, but attach a machine-readable inspection.
    let payload = parsed;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      payload = {
        ...parsed,
        _shaynPipeline: {
          core: 4,
          agent: command.agent,
          intent: command.intent,
          valid: usable,
          issues
        }
      };
    }

    return {
      core: 4,
      contract: 'validated-result',
      ok: usable,
      agent: command.agent,
      intent: command.intent,
      payload,
      unwrapped,
      issues,
      repairable: issues.length > 0 && !issues.includes('agent_empty_result'),
      retryRecommended: issues.includes('agent_empty_result'),
      processedAt: new Date().toISOString()
    };
  }
}

export class ShaynCore5PresentationCompiler {
  constructor() { this.name = 'core-5-presentation-compiler'; this.version = '2.0.0'; }

  prepare(processed) {
    const detectFinalType = (value) => {
      const raw = typeof value === 'string' ? value.trim() : '';
      const unwrapForDetection = (input, depth = 0) => {
        if (depth > 8 || input == null) return '';
        if (typeof input === 'string') return input.trim();
        if (Array.isArray(input)) {
          for (const item of input) {
            const found = unwrapForDetection(item, depth + 1);
            if (found) return found;
          }
          return '';
        }
        if (typeof input === 'object') {
          for (const key of ['output','url','mediaUrl','image_url','audio_url','video_url','file_url','download_url']) {
            if (input[key] != null) {
              const found = unwrapForDetection(input[key], depth + 1);
              if (found) return found;
            }
          }
        }
        return '';
      };
      const candidate = unwrapForDetection(value);
      const text = candidate || raw;
      if (/^data:image\//i.test(text) || /\.(?:png|jpe?g|gif|webp|svg)(?:\?|#|$)/i.test(text)) return 'image';
      if (/^data:audio\//i.test(text) || /\.(?:mp3|wav|ogg|m4a|aac)(?:\?|#|$)/i.test(text)) return 'audio';
      if (/^data:video\//i.test(text) || /\.(?:mp4|webm|mov|m4v)(?:\?|#|$)/i.test(text)) return 'video';
      if (/^https?:\/\//i.test(text)) return 'file';
      if (value instanceof Blob) {
        const mime = String(value.type || '');
        if (mime.startsWith('image/')) return 'image';
        if (mime.startsWith('audio/')) return 'audio';
        if (mime.startsWith('video/')) return 'video';
        if (mime) return 'file';
      }
      return 'text';
    };
    if (!processed.ok) {
      return {
        core: 5,
        contract: 'chat-render-payload',
        ok: false,
        renderType: 'text',
        value: processed.issues.includes('agent_empty_result') ? 'Agent خروجی قابل استفاده‌ای برنگرداند.' : 'خروجی آماده نمایش نیست.',
        readyForChat: true
      };
    }

    return {
      core: 5,
      contract: 'chat-render-payload',
      ok: true,
      renderType: (() => {
        const detected = detectFinalType(processed.payload);
        if (detected !== 'text') return detected;
        const hasMediaPayload = processed.payload instanceof Blob ||
          Array.isArray(processed.payload) ||
          (typeof processed.payload === 'string' && /^(?:data:|https?:\/\/|blob:)/i.test(processed.payload.trim())) ||
          (processed.payload && typeof processed.payload === 'object' && (
            processed.payload.output || processed.payload.url || processed.payload.mediaUrl ||
            processed.payload.image_url || processed.payload.audio_url || processed.payload.video_url
          ));
        if (!hasMediaPayload) return 'text';
        if (processed.intent === 'image_generation' || processed.intent === 'vision') return 'image';
        if (processed.intent === 'voice' || processed.intent === 'tts') return 'audio';
        if (processed.intent === 'video_generation') return 'video';
        return 'file';
      })(),
      value: processed.payload,
      readyForChat: true,
      metadata: {
        agent: processed.agent,
        intent: processed.intent,
        detectedType: detectFinalType(processed.payload),
        issues: processed.issues
      },
      preparedAt: new Date().toISOString()
    };
  }
}

export class ShaynFiveCorePipeline {
  constructor(options = {}) {
    this.core1 = new ShaynCore1LanguageAdapter();
    this.core2 = new ShaynCore2Reasoner({
      understanding: options.understanding || null,
      semanticRouter: options.semanticRouter || null
    });
    this.core3 = new ShaynCore3AgentCompiler();
    this.core4 = new ShaynCore4ResultInspector();
    this.core5 = new ShaynCore5PresentationCompiler();
    this.agentExecutor = options.agentExecutor || null;
    this.version = '4.2.0';
    this.lastTrace = null;
  }

  setReasoningTools({ understanding = null, semanticRouter = null } = {}) {
    this.core2.understanding = understanding;
    this.core2.semanticRouter = semanticRouter;
    return this;
  }

  async run(userText, options = {}) {
    const maxRetries = Math.max(0, Math.min(3, Number(options.maxRetries ?? 2)));
    // Tree contract: Core 1 -> Core 2 -> Core 3 -> Agent -> Core 4 -> Core 5.
    // Core 4 failures route back to Core 2/3 for a fresh decision/command, not directly to the Agent.
    const c1 = validateCoreContract(1, 'language-adapter-only', this.core1.receive(userText));
    if (!this.agentExecutor) throw new Error('Agent executor unavailable.');

    const attempts = [];
    let c2 = null;
    let c3 = null;
    let c4 = null;
    let agentResult = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const retryContext = {
        memoryContext: options.memoryContext || '',
        validationIssues: attempts.at(-1)?.issues || [],
        retryAttempt: attempt + 1
      };
      c2 = validateCoreContract(2, 'reasoned-plan', await this.core2.decide(c1, retryContext));
      if (c2.route === 'chat') {
        this.lastTrace = { tree: 'user->core1->core2->chat-ui', core1: { normalized: c1.normalized, language: c1.language, requestType: c1.requestType }, core2: { route: 'chat', intent: 'chat', reasoning: c2.reasoning }, core3: { skipped: true }, agent: { skipped: true }, core4: { skipped: true }, core5: { skipped: true } };
        return { pipelineVersion: this.version, ok: true, directToChat: true, chatInput: c1.original, trace: this.lastTrace, cores: { core1: c1, core2: c2 } };
      }
      c3 = validateCoreContract(3, 'agent-command', this.core3.compile(c2));

      try {
        agentResult = await this.agentExecutor(c3.intent, c3.instruction, options.memoryContext || '', {
          ...c3,
          attempt: attempt + 1,
          retry: attempt > 0,
          retryReason: retryContext.validationIssues
        });
        c4 = validateCoreContract(4, 'validated-result', this.core4.process(c3, agentResult));
        attempts.push({
          attempt: attempt + 1,
          ok: c4.ok,
          issues: c4.issues,
          route: attempt > 0 ? 'core4->core2->core3->agent' : 'core2->core3->agent'
        });
        if (c4.ok || !c4.retryRecommended || attempt === maxRetries) break;
      } catch (error) {
        attempts.push({
          attempt: attempt + 1,
          ok: false,
          issues: ['agent_exception'],
          error: String(error?.message || error),
          route: attempt > 0 ? 'core4->core2->core3->agent' : 'core2->core3->agent'
        });
        if (attempt === maxRetries) throw error;
      }
    }
    if (!c4) throw new Error('Core 4 did not produce a validation result.');

    const c5 = validateCoreContract(5, 'chat-render-payload', this.core5.prepare(c4));

    this.lastTrace = {
      tree: 'user->core1->core2->core3->agent->core4->core5->user',
      core1: { normalized: c1.normalized, language: c1.language },
      core2: { intent: c2.intent, agent: c2.agent, goal: c2.goal, confidence: c2.confidence, reasoning: c2.reasoning, retryContext: c2.memoryContext || '' },
      core3: { agent: c3.agent, instruction: c3.instruction },
      agent: { completed: true, name: c3.agent, executionMode: c2.executionMode },
      core4: { ok: c4.ok, issues: c4.issues, retryRecommended: c4.retryRecommended, attempts },
      core5: { ok: c5.ok, renderType: c5.renderType, readyForChat: c5.readyForChat }
    };

    return {
      pipelineVersion: this.version,
      ok: c5.ok,
      renderType: c5.renderType,
      value: c5.value,
      trace: this.lastTrace,
      attempts,
      cores: { core1: c1, core2: c2, core3: c3, core4: c4, core5: c5 }
    };
  }

  async understand(request) {
    // Compatibility API: Core 2 only. Core 1 remains a pure language adapter.
    const c1 = request?.core === 1 ? request : this.core1.receive(request?.original || request?.normalized || request);
    return this.core2.decide(c1);
  }

  receive(userText) {
    return this.core1.receive(userText);
  }

  buildAgentCommand(plan) {
    return this.core3.compile(plan);
  }

  async callAgent(command, memoryContext = '') {
    if (!this.agentExecutor) throw new Error('Agent executor unavailable.');
    return this.agentExecutor(command.intent, command.instruction, memoryContext, command);
  }

  processAgentResult(command, result) {
    return this.core4.process(command, result);
  }

  prepareForChat(processed) {
    return this.core5.prepare(processed);
  }
}

export function createShaynFiveCorePipeline(options = {}) {
  return new ShaynFiveCorePipeline(options);
}
