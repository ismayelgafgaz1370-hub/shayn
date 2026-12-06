// Shayn Semantic Intent Router v2 — hybrid meaning-first router.
// Uses normalization, signals, negative signals, entity/action scoring,
// ambiguity detection, and an optional LLM judge for difficult cases.

const norm = t => String(t || '')
  .normalize('NFKC').toLowerCase()
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ')
  .replace(/\s+/g,' ').trim();

const hit = (t, patterns) => patterns.reduce((n,p) => n + (p.test(t) ? 1 : 0), 0);
const has = (t, patterns) => patterns.some(p => p.test(t));

const ROUTES = ['web_search','live_data','action','comparison','capability','chat'];

const SIGNALS = {
  web_search: [
    [/آخرین\s+اخبار/,4], [/اخبار/,3], [/خبرهای/,3], [/خبر\s+جدید/,3],
    [/تکنولوژی|فناوری/,2], [/ترندهای|رویدادهای/,2], [/جستجو|جست‌وجو|بگرد/,4],
    [/پیدا\s+کن/,3], [/در\s+اینترنت|آنلاین/,3], [/اطلاعات.*پیدا/,3],
    [/منبع|لینک|مقاله|گزارش/,2], [/امروز.*خبر|خبر.*امروز/,4]
  ],
  live_data: [
    [/قیمت|نرخ/,3], [/دلار|یورو|پوند|درهم|لیر|فرانک|ین/,3],
    [/تتر|بیت\s*کوین|اتریوم|سولانا|پپه|usdt|btc|eth|sol/,3],
    [/لحظه.?ای|فعلی|همین\s+الان/,4], [/الان|امروز/,2],
    [/چنده|چقدر/,2]
  ],
  action: [
    [/انجام\s+بده|انجامش\s+بده/,3], [/بخر|رزرو\s+کن|ارسال\s+کن|بفرست/,4],
    [/باز\s+کن|ببند|بساز|درست\s+کن|تغییر\s+بده|پاک\s+کن/,3],
    [/بررسی\s+کن|چک\s+کن|تست\s+کن/,2]
  ],
  comparison: [
    [/مقایسه/,4], [/بهترین|قوی.?ترین|مناسب.?ترین/,3],
    [/ارزان.?ترین|ارزون.?ترین|کمترین|بیشترین/,3],
    [/بهتره|فرق|ارزش\s+داره/,2]
  ],
  capability: [
    [/چه\s+کار/,3], [/چیکار/,3], [/قابلیت|توانایی|بلدی/,3],
    [/می.?تونی|می.?توانی/,2]
  ],
  chat: [
    [/^سلام|^درود|خوبی|چطوری/,5], [/ممنون|مرسی|دمت\s+گرم/,4],
    [/شوخی|جوک|خنده/,3]
  ]
};

const NEGATIVE = {
  web_search: [/فقط\s+حساب|محاسبه\s+کن/],
  live_data: [/اخبار|خبر|مقاله|گزارش|جستجو|جست‌وجو|بگرد/],
  action: [/فقط\s+بگو|چیست|یعنی\s+چی|توضیح\s+بده/],
  comparison: [/فقط\s+بگو|چیست|یعنی\s+چی/],
  capability: [/قیمت|نرخ|اخبار|خبر/],
  chat: [/قیمت|نرخ|اخبار|خبر|جستجو|جست‌وجو|بخر|رزرو/]
};

function scoreRoute(value, route) {
  let score = 0;
  for (const [pattern, weight] of SIGNALS[route]) if (pattern.test(value)) score += weight;
  for (const pattern of NEGATIVE[route] || []) if (pattern.test(value)) score -= 4;
  return Math.max(0, score);
}

function semanticScores(value, understanding) {
  const scores = Object.fromEntries(ROUTES.map(r => [r, scoreRoute(value,r)]));
  const intent = String(understanding && understanding.intent || '').toLowerCase();
  const candidates = (understanding && understanding.intentCandidates || []).map(x => String(x || '').toLowerCase());
  const entities = (understanding && understanding.entities || []).map(x => String(x && x.type || '').toLowerCase());

  if (intent === 'search_or_find') scores.web_search += 6;
  if (intent === 'live_data') scores.live_data += 5;
  if (intent === 'action_request') scores.action += 5;
  if (intent === 'comparison') scores.comparison += 5;
  if (intent === 'capability_question') scores.capability += 5;
  if (candidates.includes('live_data')) scores.live_data += 3;
  if (candidates.includes('search_or_find')) scores.web_search += 3;
  if (entities.includes('currency')) scores.live_data += 2;

  // News/search always outranks a generic live-data cue such as "امروز".
  if (has(value,[/اخبار/,/خبرهای/,/آخرین\s+خبر/])) {
    scores.web_search += 8;
    scores.live_data -= 8;
  }
  return scores;
}

function best(scores) {
  return Object.entries(scores).sort((a,b) => b[1]-a[1]);
}

export class SemanticIntentRouter {
  async classify(text, understanding) {
    const value = norm(text);
    const scores = semanticScores(value, understanding);
    const ranked = best(scores);
    const top = ranked[0];
    const second = ranked[1];
    const gap = top[1] - second[1];

    // High-confidence local decision: fast and deterministic.
    if (top[1] >= 7 && gap >= 3) {
      return {
        route: top[0],
        confidence: Math.min(.995, .80 + Math.min(.19, gap * .03)),
        reason: 'تشخیص ترکیبی معنایی و سیگنال‌های درخواست.',
        scores,
        decision: 'local-high-confidence'
      };
    }

    // Medium-confidence cases are checked by an LLM judge when available.
    try {
      const m = await import('./llmRouter.js');
      const router = m && m.llmRouter;
      if (router && router.configured && router.configured().length) {
        const prompt = [
          'تو قوی‌ترین Intent Router هستی.',
          'هدف: تشخیص مسیر واقعی درخواست، نه صرفاً پیدا کردن یک کلمه.',
          'route فقط یکی از: web_search, live_data, action, comparison, capability, chat.',
          'web_search: اخبار، آخرین اطلاعات، جستجو، پیدا کردن اطلاعات، منابع و محتوای اینترنتی.',
          'live_data: قیمت/نرخ لحظه‌ای یا فعلی ارز، کریپتو و داده‌های بازار.',
          'action: انجام یک کار واقعی مثل خرید، رزرو، ارسال، ساختن یا تغییر.',
          'comparison: مقایسه یا انتخاب بر اساس بهترین/ارزان‌ترین/مناسب‌ترین.',
          'capability: سؤال درباره توانایی‌های دستیار.',
          'chat: گفت‌وگوی معمولی.',
          'اگر درخواست هم کلمه «امروز» و هم «اخبار» دارد، اخبار = web_search است.',
          'فقط JSON معتبر برگردان: {"route":"...","confidence":0.0,"reason":"..."}'
        ].join('\n');
        const result = await router.generate([
          {role:'system',content:prompt},
          {role:'user',content:String(text || '')}
        ], {});
        const raw = String(result && result.text || '').trim()
          .replace(/^\`\`\`(?:json)?\s*/i,'')
          .replace(/\s*\`\`\`$/i,'');
        const parsed = JSON.parse(raw);
        if (ROUTES.includes(parsed.route)) {
          const modelConfidence = Math.max(0,Math.min(1,Number(parsed.confidence)||.7));
          // Strong semantic contradiction rule: explicit news/search cannot be sent to live_data.
          if (parsed.route === 'live_data' && has(value,[/اخبار/,/خبرهای/,/جستجو/,/جست‌وجو/,/بگرد/])) {
            return {route:'web_search',confidence:.995,reason:'قانون تضاد معنایی: درخواست خبر/جست‌وجو بر قیمت‌خوانی اولویت دارد.',scores,decision:'safety-override'};
          }
          return {route:parsed.route,confidence:modelConfidence,reason:String(parsed.reason||'تشخیص با داوری معنایی مدل انجام شد.'),scores,decision:'llm-judge'};
        }
      }
    } catch (_) {}

    // Deterministic fallback, with explicit ambiguity reporting.
    const route = top[0] || 'chat';
    return {
      route,
      confidence: top[1] ? Math.min(.92, .60 + gap * .04) : .55,
      reason: gap <= 1 ? 'درخواست مبهم بود؛ نزدیک‌ترین مسیر معنایی انتخاب شد.' : 'مسیر بر اساس امتیاز معنایی انتخاب شد.',
      scores,
      decision: gap <= 1 ? 'ambiguous-fallback' : 'local-fallback'
    };
  }
}

export const semanticIntentRouter = new SemanticIntentRouter();
