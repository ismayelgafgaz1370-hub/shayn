// Shayn Multilingual Core — local-first language detection, translation routing, locale/RTL policy.
// No external key is required for detection/formatting. Actual neural translation may use the
// existing Shayn Core/LLM route when a configured provider is available.
const LANGS = [
  ['fa','فارسی','rtl'],['en','English','ltr'],['ar','العربية','rtl'],['tr','Türkçe','ltr'],
  ['de','Deutsch','ltr'],['fr','Français','ltr'],['es','Español','ltr'],['it','Italiano','ltr'],
  ['pt','Português','ltr'],['ru','Русский','ltr'],['zh','中文','ltr'],['ja','日本語','ltr'],
  ['ko','한국어','ltr'],['hi','हिन्दी','ltr'],['ur','اردو','rtl'],['nl','Nederlands','ltr'],
  ['pl','Polski','ltr'],['uk','Українська','ltr'],['id','Bahasa Indonesia','ltr']
];
const samples = {
  fa:/[\u0600-\u06ff]/g, ar:/[\u0750-\u077f]/g, ru:/[\u0400-\u04ff]/g,
  zh:/[\u4e00-\u9fff]/g, ja:/[\u3040-\u30ff]/g, ko:/[\uac00-\ud7af]/g
};
function scoreLatin(text, words){ const t=' '+String(text).toLowerCase()+' '; return words.reduce((n,w)=>n+(t.includes(' '+w+' ')?1:0),0); }
export class ShaynMultilingualCore {
  constructor(){ this.version='1.0.0'; this.history=[]; }
  listLanguages(){ return LANGS.map(([code,name,direction])=>({code,name,direction})); }
  detect(text=''){
    const value=String(text||'').trim(); if(!value) return {code:'und',confidence:0,direction:'ltr',name:'نامشخص'};
    let best={code:'en',confidence:.35,direction:'ltr',name:'English'};
    for(const [code,re] of Object.entries(samples)){ const hits=(value.match(re)||[]).length; const conf=Math.min(.99,hits/Math.max(1,value.length)*3); if(conf>best.confidence) { const row=LANGS.find(x=>x[0]===code); best={code,confidence:Number(conf.toFixed(2)),direction:row?.[2]||'ltr',name:row?.[1]||code}; } }
    const latin = value.replace(/[^A-Za-z\s]/g,' ').toLowerCase();
    const latinScores={tr:scoreLatin(latin,['ve','bir','bu','için','değil','ben']),de:scoreLatin(latin,['und','der','die','das','ist','nicht']),fr:scoreLatin(latin,['le','la','les','et','est','pas']),es:scoreLatin(latin,['el','la','los','y','que','es']),nl:scoreLatin(latin,['de','het','een','en','niet']),pt:scoreLatin(latin,['de','uma','para','que','não']),it:scoreLatin(latin,['il','la','che','non','una'])};
    const hit=Object.entries(latinScores).sort((a,b)=>b[1]-a[1])[0]; if(hit?.[1]){const row=LANGS.find(x=>x[0]===hit[0]); best={code:hit[0],confidence:Math.min(.9,.45+hit[1]*.08),direction:row[2],name:row[1]};}
    return best;
  }
  direction(languageOrText=''){ const x=String(languageOrText); const row=LANGS.find(r=>r[0]===x) || LANGS.find(r=>r[1]===x) || this.detect(x); return row?.direction || 'ltr'; }
  normalizeLocale(locale=''){ const raw=String(locale||'').trim().toLowerCase(); const aliases={فارسی:'fa',farsi:'fa',persian:'fa',انگلیسی:'en',english:'en',انگلیسی:'en',عربی:'ar',arabic:'ar',ترکی:'tr',ترکیه‌ای:'tr',turkish:'tr',آلمانی:'de',german:'de',فرانسوی:'fr',french:'fr',اسپانیایی:'es',spanish:'es',ایتالیایی:'it',italian:'it',پرتغالی:'pt',portuguese:'pt',روسی:'ru',russian:'ru',چینی:'zh',chinese:'zh',ژاپنی:'ja',japanese:'ja',کره‌ای:'ko',korean:'ko',هندی:'hi',hindi:'hi',اردو:'ur',urdu:'ur',هلندی:'nl',dutch:'nl'}; const code=aliases[raw]||raw.split(/[-_]/)[0]; return LANGS.some(x=>x[0]===code)?code:'fa'; }
  buildTranslationRequest(text,from='auto',to='fa',options={}){
    const detected=from==='auto'?this.detect(text):{code:this.normalizeLocale(from)}; const target=this.normalizeLocale(to);
    return {text:String(text),source:detected.code,target,sourceDirection:this.direction(detected.code),targetDirection:this.direction(target),preserveFormatting:options.preserveFormatting!==false,preserveTone:options.preserveTone!==false};
  }
  async translate(text,from='auto',to='fa',options={}){
    const request=this.buildTranslationRequest(text,from,to,options);
    const apiKey=(typeof localStorage!=='undefined'&&(localStorage.getItem('shayn.groq_api_key')||localStorage.getItem('shayn.api_key.groq_api_key')))||globalThis.GROQ_API_KEY||'';
    if(request.source===request.target) return {...request,translated:String(text),provider:'local-noop',status:'completed'};
    if(!apiKey) return {...request,translated:null,provider:null,status:'needs_translation_engine',message:'موتور ترجمه عصبی خارجی پیکربندی نشده است.'};
    try{
      const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',cache:'no-store',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-20b',temperature:.1,max_tokens:1800,messages:[{role:'system',content:'Translate accurately. Preserve meaning, tone, formatting, names, numbers and code. Return only the translation.'},{role:'user',content:'Translate from '+request.source+' to '+request.target+'\\n'+request.text}]})});
      if(!r.ok) throw new Error('translation HTTP '+r.status); const d=await r.json(); const translated=d?.choices?.[0]?.message?.content?.trim();
      if(!translated) throw new Error('empty translation'); const out={...request,translated,provider:'Shayn Core',status:'completed'}; this.history.unshift(out); this.history=this.history.slice(0,50); return out;
    }catch(error){ return {...request,translated:null,status:'failed',error:String(error?.message||error)}; }
  }
  status(){return {ready:true,version:this.version,languages:LANGS.length,directions:[...new Set(LANGS.map(x=>x[2]))],history:this.history.length};}
}
export const shaynMultilingualCore=new ShaynMultilingualCore();
if(typeof window!=='undefined') window.ShaynMultilingualCore=shaynMultilingualCore;
