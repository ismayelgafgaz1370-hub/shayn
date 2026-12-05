// Shayn Persian colloquial understanding layer.
// Deterministic intent hints + canonicalization; the original user wording is preserved.
const replacements = [
  [/ي/g,'ی'],[/ى/g,'ی'],[/ك/g,'ک'],[/ۀ/g,'ه'],[/\u200c/g,''],[/\s+/g,' '],
  [/\bواسه‌م\b/g,'برای من'],[/\bواسه\b/g,'برای'],[/\bمنو\b/g,'من را'],[/\bمو\b/g,'من را'],
  [/\bاسممو\b/g,'اسم من'],[/\bاسمو\b/g,'اسم من'],[/\bاسمتو\b/g,'اسم تو'],
  [/\bیادت بمونه\b/g,'یادت باشد'],[/\bیادت باشه\b/g,'یادت باشد'],[/\bیادت هس\b/g,'یادت هست'],
  [/\bمیخوام\b/g,'می خواهم'],[/\bمیخای\b/g,'می خواهی'],[/\bمیشه\b/g,'می شود'],
  [/\bمیتونی\b/g,'می توانی'],[/\bمیتونم\b/g,'می توانم'],[/\bچیکار\b/g,'چه کار'],
  [/\bچجوری\b/g,'چگونه'],[/\bچطوری\b/g,'چگونه'],[/\bچقدره\b/g,'چقدر است'],
  [/\bچنده\b/g,'چند است'],[/\bکجاس\b/g,'کجاست'],[/\bکدومه\b/g,'کدام است'],
  [/\bهمونو\b/g,'همان را'],[/\bهمینو\b/g,'همین را'],[/\bاونو\b/g,'آن را'],
  [/\bاون\b/g,'آن'],[/\bاینم\b/g,'این هم'],[/\bپیداش کن\b/g,'پیدا کن'],
  [/\bدرش بیار\b/g,'پیدا کن'],[/\bواش\b/g,'برای آن'],[/\bبیخیالش\b/g,'لغو کن'],
  [/\bبیخیال\b/g,'لغو کن'],[/\bولش کن\b/g,'لغو کن'],[/\bبزن بریم\b/g,'ادامه بده'],
  [/\bبریم\b/g,'ادامه بده'],[/\bجی\b/g,'چی'],[/\bهس\b/g,'است'],
  [/\bنیس\b/g,'نیست'],[/\bنمیدونم\b/g,'نمی دانم'],[/\bنمیشه\b/g,'نمی شود'],
  [/\bنمیخوام\b/g,'نمی خواهم'],[/\bنمیگی\b/g,'نمی گویی']
];
const intentRules = [
  ['memory_save', /(?:یادت باشد|یادت بمونه|به خاطر بسپار|ذخیره کن).{0,180}/i],
  ['memory_recall', /(?:چی|چه).{0,60}(?:یادت|می دانی|می دونی|حافظه).{0,60}/i],
  ['cancel', /^(?:لغو کن|بیخیال|ولش کن|کنسلش کن)/i],
  ['continue_previous', /^(?:همان را|همینو|همان|آن را|آن|ادامه بده|بزن بریم|آره|بله|همین را)/i],
  ['clarification', /(?:یعنی چی|منظورت چیه|منظورت چیست|نفهمیدم|چی میگی|دوباره بگو)/i],
  ['search_or_find', /(?:پیدا کن|بگرد|درش بیار|یه .* پیدا|برای من .* پیدا)/i],
  ['action_request', /(?:انجام بده|بزن|برام .* کن|برای من .* کن|می شود .* انجام)/i],
  ['live_data', /(?:قیمت|نرخ|الان|امروز|لحظه ای).{0,50}(?:دلار|یورو|تتر|بیت کوین|خبر)/i],
  ['capability_question', /(?:چه کار|چیکار).{0,40}(?:می توانی|میتونی|بلدی|توانایی)/i]
];
function canonicalize(input) {
  let text=String(input||'').trim();
  for(const [p,r] of replacements) text=text.replace(p,r);
  return text.replace(/\s{2,}/g,' ').replace(/^[\s،,.!?؟]+|[\s،,.!?؟]+$/g,'').trim();
}
function understand(input) {
  const original=String(input||'').trim(), canonicalText=canonicalize(original);
  const signals=[];
  if(canonicalText!==original) signals.push('اصلاح محاوره/املاء');
  if(/(?:همون|همینو|اونو|اون|قبلی|همین)/i.test(original)) signals.push('ارجاع به زمینه قبلی');
  if(/(?:جی|هس|چیکار|چجوری|چطوری|میشه|میتونی|مو|منو|اسممو|واسه|بیخیال|ولش)/i.test(original)) signals.push('زبان خودمانی');
  let intent='unknown', confidence=0;
  for(const [name,rule] of intentRules){ if(rule.test(canonicalText)){intent=name;confidence=.9;break;} }
  if(intent==='unknown'&&signals.length){intent='colloquial_general';confidence=.72;}
  return {originalText:original,canonicalText,intent,confidence,signals};
}
export const colloquialUnderstanding={canonicalize,understand};
