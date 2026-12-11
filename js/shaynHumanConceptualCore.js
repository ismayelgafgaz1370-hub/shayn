// Shayn Human & Conceptual Understanding Core v1
// Deterministic interpretation layer for conceptual science, context, ambiguity,
// emotion/tone, empathy, intent, causality and interdisciplinary framing.
// It detects signals; it never claims that Shayn literally experiences human emotions.

const clean=v=>String(v??'').normalize('NFKC').trim();
const hit=(s,re)=>re.test(clean(s));

const EMOTION_PATTERNS=[
  ['happy',/خوشحالم|عالیه|ایول|دمت گرم|ذوق|شاد|خوشحال|😊|😄|❤️|عشق/i],
  ['frustrated',/کلافه|اعصابم|حرص|عصبانی|عصبانی‌ام|مگه|چرا نمی|بازم نشد|خراب|افتضاح|لعنت/i],
  ['sad',/ناراحتم|غمگین|دلم گرفته|بدجوری|افسرده|غم|😔|😢/i],
  ['anxious',/نگران|استرس|می‌ترسم|ترس|اضطراب|دلهره|نکنه/i],
  ['urgent',/فوری|سریع|همین الان|الان انجام بده|عجله/i],
  ['confused',/نمی‌فهمم|متوجه نمی‌شم|گیج|ابهام|نامفهوم|یعنی چی|چی شد/i]
];
const TONE_PATTERNS=[
  ['playful',/شوخی|شوخی کردم|😂|🤣|عشقم|داداش|رفیق|بامزه/i],
  ['formal',/رسماً|لطفاً|با احترام|قرارداد|دادگاه|گزارش رسمی/i],
  ['direct',/فقط|دقیقاً|همین|بدون|دست نزن|فقط چک کن/i],
  ['frustrated',/چرا نمی|بازم|مگه|کودن|حرومزاده|اعصاب/i]
];
const CONCEPTUAL=/مفهومی|درک کن|معنی|چرا|چطور|علت|منطق|فلسفه|اصل|مفهوم|درک|برداشت/i;
const CAUSAL=/علت|باعث|منجر|اثر|تأثیر|چرا|سبب|نتیجه|cause|effect/i;
const AMBIGUOUS=/این|اون|همونو|قبلی|اینا|این‌ها|چیزه|همین|درستش کن|ادامه بده|بده/i;

function emotionSignals(q){
  return EMOTION_PATTERNS.filter(([,re])=>re.test(q)).map(([x])=>x);
}
function toneSignals(q){
  return TONE_PATTERNS.filter(([,re])=>re.test(q)).map(([x])=>x);
}
function analyze(text, context=''){
  const q=clean(text), c=clean(context);
  const emotions=emotionSignals(q);
  const tones=toneSignals(q);
  const conceptual=CONCEPTUAL.test(q);
  const causal=CAUSAL.test(q);
  const ambiguous=AMBIGUOUS.test(q) && q.length<90;
  const needsContext=ambiguous || /قبلی|پیام قبل|جواب شاین|همون/.test(q);
  const intent= /اضافه کن|وصل کن|بساز|درست کن|پیاده کن|تغییر بده|فعال کن/.test(q) ? 'action'
    : /چرا|علت|دلیل/.test(q) ? 'explain'
    : /مقایسه|تفاوت|کدوم|بهتر/.test(q) ? 'compare'
    : /احساس|حس|ناراحت|خوشحال|لحن/.test(q) ? 'emotional-understanding'
    : 'chat';
  const empathy=emotions.some(x=>['frustrated','sad','anxious','confused'].includes(x));
  const stance=empathy?'supportive':tones.includes('direct')?'direct':tones.includes('playful')?'warm-playful':'neutral';
  return {
    conceptual,causal,ambiguous,needsContext,intent,emotions,tones,empathy,stance,
    confidence: ambiguous ? .62 : .9,
    contextUsed: !!c,
    note:'این لایه وضعیت عاطفی را از متن استنباط می‌کند؛ احساس انسانی برای شاین فرض نمی‌کند.'
  };
}
function buildGuidance(a){
  const g=[];
  if(a.conceptual)g.push('مفهوم را با تعریف، رابطه علت‌ومعلولی، مثال و مثال نقض توضیح بده؛ فقط حفظیات نده.');
  if(a.causal)g.push('علت را از همبستگی جدا کن و علت‌های جایگزین و شرایط لازم را بررسی کن.');
  if(a.needsContext)g.push('به زمینه گفتگو و ارجاع‌های قبلی تکیه کن و اگر دو مرجع محتمل است، قبل از حدس یک سؤال کوتاه بپرس.');
  if(a.ambiguous)g.push('ابهام را با قیدهای کاربر حل کن و از اجرای حدسِ پرریسک خودداری کن.');
  if(a.empathy)g.push('لحن پاسخ را با وضعیت احتمالی کاربر هماهنگ کن: اول فهم و پاسخ مستقیم، بعد توضیح؛ از ادعای «احساس داشتن» خودداری کن.');
  if(a.tones.includes('playful'))g.push('لحن رفاقتی/شوخی را حفظ کن اما دقت معنایی را از دست نده.');
  if(a.tones.includes('direct'))g.push('درخواست‌های محدودکننده مثل «فقط» و «دست نزن» را دقیقاً رعایت کن.');
  return g;
}
function status(){return {id:'shayn-human-conceptual-core',version:1,capabilities:[
  'conceptual_understanding','context_understanding','ambiguity_resolution','causal_reasoning',
  'emotion_tone_detection','empathetic_response_control','intent_understanding',
  'social_language','interdisciplinary_synthesis','counterexample_framing'
]};}
export const shaynHumanConceptualCore={id:'shayn-human-conceptual-core',version:1,analyze,buildGuidance,status};
if(typeof window!=='undefined')window.shaynHumanConceptualCore=shaynHumanConceptualCore;
