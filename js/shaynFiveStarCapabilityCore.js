// Shayn Five-Star Capability Core v1
const clean=v=>String(v??'').normalize('NFKC').trim();
const freshRe=/امروز|الان|فعلی|آخرین|جدیدترین|خبر|قیمت|نرخ|زنده|اکنون|current|latest|today|news|price|rate|live|now/i;
const complexRe=/چرا|چگونه|چطور|تحلیل|استدلال|مقایسه|تفاوت|اثبات|محاسبه|سناریو|تصمیم|بررسی|طراحی|عیب.?یابی|why|how|analy[sz]e|reason|compare|prove|calculate|scenario|decision|debug/i;
const numberRe=/چقدر|چند|درصد|عدد|حساب|قیمت|نرخ|how many|how much|calculate|percent/i;
function classify(query){const q=clean(query);return{fresh:freshRe.test(q),complex:complexRe.test(q)||q.length>180,numeric:numberRe.test(q),needsEvidence:freshRe.test(q)||complexRe.test(q)||numberRe.test(q)}}
function splitClaims(text){return clean(text).split(/[.!؟]\s+|\n+/).map(x=>x.trim()).filter(x=>x.length>25).slice(0,12)}
function plan(query,context='',deps={}){
 const q=clean(query),c=classify(q),u=deps.universal||null;
 return{version:1,fiveStarTarget:{reasoning:5,liveKnowledge:5,baseKnowledge:5},classification:c,
  baseKnowledge:{profiles:u?.knowledgeFor?.(q)||[],policy:u?.buildPolicy?.(q,[],{fresh:c.fresh})||null,required:true},
  reasoning:{plan:deps.reasoning?.plan?.(q,context)||null,required:c.complex||c.numeric,deterministic:deps.reasoning?.solveDeterministic?.(q)||null},
  liveKnowledge:{required:c.fresh,mode:c.fresh?'independent-search-first':'on-demand',source:'Shayn Independent Search Core'},
  verification:{passes:c.needsEvidence?2:1,checks:['claim extraction','source agreement','contradiction check','number/unit check','freshness check','uncertainty calibration']},
  frontier:deps.frontier?.plan?.(q,context)||null}}
async function gatherEvidence(query,p,deps={}){
 const rows=[],diagnostics=[];
 if(p.liveKnowledge.required&&deps.independent?.search){const r=await deps.independent.search(query,{max_results:20}).catch(e=>({ok:false,diagnostics:[{source:'Independent Search',status:'failed',error:e?.message||String(e)}]}));if(r?.ok)rows.push(...(r.results||[]));diagnostics.push(...(r?.diagnostics||[]))}
 if((p.reasoning.required||p.classification.complex)&&deps.retrieval?.search){const r=await deps.retrieval.search(query,{limit:12}).catch(e=>({ok:false,diagnostics:[{source:'Knowledge Retrieval',status:'failed',error:e?.message||String(e)}]}));if(r?.ok)rows.push(...(r.results||[]));diagnostics.push(...(r?.diagnostics||[]))}
 const seen=new Set(),evidence=rows.filter(r=>{const k=clean(r.url||r.title).toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true}).slice(0,24);
 return{evidence,diagnostics}}
function buildPromptBlock(p,evidence=[]){
 const base=(p.baseKnowledge.profiles||[]).map(x=>x.domain+': '+(x.rule||'')).join(' | ');
 const ev=evidence.slice(0,12).map((r,i)=>'['+(i+1)+'] '+(r.source||'منبع')+' — '+clean(r.title)+' — '+clean(r.content||r.description||'').slice(0,900)).join('\n');
 return['پروتکل پنج‌ستاره شاین:','دانش پایه: از دانش داخلی و پروفایل دامنه استفاده کن؛ اگر جزئیات در آن نیست، آن را جعل نکن.',p.liveKnowledge.required?'دانش زنده: داده فعلی فقط از بازیابی زنده شاین استفاده شود و تاریخ/منبع آن حفظ شود.':'دانش زنده در این درخواست الزامی نیست.','استدلال: مسئله را به ادعاها و زیرمسئله‌ها تقسیم کن؛ فرض‌ها، محاسبه و نتیجه را جدا کن.','راستی‌آزمایی: قبل از پاسخ نهایی، تعارض، اعداد، واحدها، تازگی و مثال نقض را بررسی کن.','اگر شواهد کافی نیست، سطح اطمینان را کاهش بده؛ هرگز کمبود داده را با حدس پر نکن.',base?'پروفایل‌های مرتبط: '+base:'',ev?'شواهد بازیابی‌شده:\n'+ev:''].filter(Boolean).join('\n')}
function scoreAnswer(answer,query,p,evidence=[]){
 const a=clean(answer),q=clean(query),issues=[];
 if(!a)issues.push('empty');if(a===q)issues.push('echo');
 if(p.liveKnowledge.required&&/نمی.?دانم|اطلاعاتی ندارم|حدس می‌زنم|شاید/i.test(a))issues.push('freshness_not_met');
 if(p.reasoning.required&&q.length>80&&a.length<45)issues.push('reasoning_too_short');
 if(p.classification.numeric&&!/[0-9۰-۹]/.test(a))issues.push('numeric_missing');
 if(p.liveKnowledge.required&&evidence.length===0)issues.push('no_live_evidence');
 const claims=splitClaims(a);let score=Math.max(0,100-issues.length*18);
 if(p.liveKnowledge.required&&evidence.length>0)score+=Math.min(8,evidence.length);
 if(p.reasoning.required&&claims.length>=2)score+=Math.min(7,claims.length);
 return{score:Math.min(100,score),pass:issues.length===0,issues,claims}}
export const shaynFiveStarCapabilityCore={id:'shayn-five-star-capability-core',version:1,classify,plan,gatherEvidence,buildPromptBlock,scoreAnswer,status(){return{version:1,target:5,dimensions:{reasoning:5,liveKnowledge:5,baseKnowledge:5},measured:false,rule:'ستاره واقعی فقط پس از عبور پاسخ از مسیر شواهد، راستی‌آزمایی و ارزیابی کیفی صادر می‌شود.'}}};
if(typeof window!=='undefined')window.shaynFiveStarCapabilityCore=shaynFiveStarCapabilityCore;