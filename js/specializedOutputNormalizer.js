// Unified output boundary for Shayn specialized cores.
// Converts raw provider results into typed, validated assets before UI rendering.
// Browser-native; no external dependency is required.

const clean = v => String(v ?? '').trim();
const decode = v => { let s=clean(v); for(let i=0;i<3;i++){try{const n=decodeURIComponent(s);if(n===s)break;s=n;}catch(_){break;}} return s; };

function pick(value, keys) {
  if (!value || typeof value !== 'object') return undefined;
  for (const k of keys) if (value[k] != null) return value[k];
  return undefined;
}

export function normalizeChatOutput(raw) {
  const text = typeof raw === 'string' ? raw : pick(raw,['text','content','answer','message','response']);
  if (text == null) throw new Error('Chat Output Normalizer: پاسخ متنی قابل استخراج نیست.');
  const result = String(text).trim();
  if (!result) throw new Error('Chat Output Normalizer: پاسخ متنی خالی است.');
  return { type:'chat', display:true, text:result };
}

export async function normalizeVoiceOutput(raw) {
  const value = typeof raw === 'string' ? raw : pick(raw,['audio','audioUrl','url','output','data']);
  if (value instanceof Blob) {
    if (!value.type.startsWith('audio/')) throw new Error('Voice Output Normalizer: Blob صوتی نیست.');
    return { type:'audio', display:true, src:URL.createObjectURL(value), mime:value.type };
  }
  if (typeof value !== 'string') throw new Error('Voice Output Normalizer: خروجی صوتی قابل استخراج نیست.');
  const src=decode(value);
  if (!/^(?:https?:|blob:|data:audio\/)/i.test(src)) throw new Error('Voice Output Normalizer: URL صوتی معتبر نیست.');
  return { type:'audio', display:true, src };
}

export async function normalizeVideoOutput(raw) {
  const value = typeof raw === 'string' ? raw : pick(raw,['url','videoUrl','output','video','src']);
  const list = Array.isArray(value) ? value : Array.isArray(raw?.urls) ? raw.urls : [value];
  const urls = list.map(decode).filter(v=>/^(?:https?:|blob:|data:video\/)/i.test(v));
  if (!urls.length) throw new Error('Video Output Normalizer: خروجی ویدئویی معتبر نیست.');
  return { type:'video', display:true, urls };
}

export function normalizeFileOutput(raw) {
  if (raw instanceof Blob) return {type:'file',display:true,blob:raw,name:'shayn-output'};
  const value=typeof raw==='string'?raw:pick(raw,['url','downloadUrl','src','data','content']);
  if (value==null) throw new Error('File Output Normalizer: خروجی فایل قابل استخراج نیست.');
  return {type:'file',display:true,source:value,name:raw?.name||'shayn-output',mime:raw?.mime||raw?.type||''};
}

export function normalizeChartOutput(raw) {
  const spec = raw?.type==='chart' ? raw : raw;
  if (!spec || !Array.isArray(spec.data)) throw new Error('Chart Output Normalizer: داده نمودار معتبر نیست.');
  const allowed=['bar','line','pie','scatter'];
  const chartType=allowed.includes(spec.chartType)?spec.chartType:'bar';
  return {type:'chart',display:true,chartType,meta:spec.meta||{title:'نمودار شاین'},xKey:spec.xKey||'category',xAxisScale:spec.xAxisScale,series:Array.isArray(spec.series)?spec.series:[],nameKey:spec.nameKey,valueKey:spec.valueKey,data:spec.data};
}

export function isSpecializedAsset(v){ return !!v && typeof v==='object' && ['image','video','audio','file','chart','chat'].includes(v.type) && v.display===true; }

if(typeof window!=='undefined') window.ShaynSpecializedOutputNormalizer={normalizeChatOutput,normalizeVoiceOutput,normalizeVideoOutput,normalizeFileOutput,normalizeChartOutput,isSpecializedAsset};
