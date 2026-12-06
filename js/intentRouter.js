// Shayn Semantic Intent Router v1.
const norm = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').replace(/\s+/g,' ').trim();
const any = (t, ps) => ps.some(p => p.test(t));

export class SemanticIntentRouter {
  async classify(text, understanding) {
    const value = norm(text);
    const intent = String(understanding && understanding.intent || '').toLowerCase();
    const entities = (understanding && understanding.entities || []).map(x => String(x && x.type || '').toLowerCase());
    const candidates = (understanding && understanding.intentCandidates || []).map(x => String(x || '').toLowerCase());

    const news = any(value,[/آخرین\s+اخبار/,/اخبار/,/خبرهای/,/خبر\s+جدید/,/اخبار\s+تکنولوژی/,/اخبار\s+فناوری/,/ترندهای/]);
    const search = any(value,[/بگرد/,/جستجو/,/جست‌وجو/,/پیدا\s+کن/,/در\s+اینترنت/]);
    const currency = any(value,[/قیمت|نرخ/,/دلار/,/یورو/,/پوند/,/درهم/,/لیر/,/تتر/,/بیت\s*کوین/,/اتریوم/,/سولانا/,/پپه/,/usdt/,/btc/]);
    const live = any(value,[/لحظه.?ای/,/همین\s+الان/,/الان/,/امروز/,/فعلی/,/چنده/,/چقدر/]);

    if (news || search) return {route:'web_search',confidence:.99,reason:'درخواست جست‌وجو یا اخبار است.'};
    if ((currency && live) || intent === 'live_data' || candidates.includes('live_data') || entities.includes('currency')) return {route:'live_data',confidence:.98,reason:'درخواست اطلاعات لحظه‌ای بازار است.'};
    if (intent === 'search_or_find') return {route:'web_search',confidence:.94,reason:'نیت جست‌وجو از لایه معنایی شناسایی شد.'};
    if (intent === 'action_request') return {route:'action',confidence:.92,reason:'نیت اقدام شناسایی شد.'};
    if (intent === 'comparison') return {route:'comparison',confidence:.90,reason:'نیت مقایسه شناسایی شد.'};

    try {
      const m = await import('./llmRouter.js');
      const router = m && m.llmRouter;
      if (router && router.configured && router.configured().length) {
        const r = await router.generate([
          {role:'system',content:'تو Intent Router هستی. route را فقط از این گزینه‌ها انتخاب کن: web_search, live_data, action, comparison, capability, chat. اخبار، آخرین خبر، اطلاعات جدید، جست‌وجو و پیدا کردن = web_search. قیمت یا نرخ لحظه‌ای ارز و کریپتو = live_data. فقط JSON بده.'},
          {role:'user',content:String(text || '')}
        ], {});
        const raw = String(r && r.text || '').trim().replace(/^\`\`\`(?:json)?\s*/i,'').replace(/\s*\`\`\`$/i,'');
        const parsed = JSON.parse(raw);
        if (['web_search','live_data','action','comparison','capability','chat'].includes(parsed.route)) {
          return {route:parsed.route,confidence:Math.max(0,Math.min(1,Number(parsed.confidence)||.7)),reason:String(parsed.reason||'تشخیص معنایی با مدل انجام شد.')};
        }
      }
    } catch (_) {}

    return {route:'chat',confidence:.70,reason:'درخواست گفت‌وگوی معمولی است.'};
  }
}
export const semanticIntentRouter = new SemanticIntentRouter();
