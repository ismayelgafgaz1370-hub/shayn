// Shayn Frontier Capability Layer v287
// Nine capability tracks. This layer strengthens orchestration, evaluation,
// retrieval, memory, tools, multimodality and coding without pretending that
// benchmark performance is already 100.

const clean=v=>String(v??'').normalize('NFKC').trim();

export const shaynFrontierCapabilityLayer={
 version:287,
 target:100,
 tracks:Object.freeze({
  reasoning:{target:98,checks:['decompose','causal','counterexample','uncertainty','self_check']},
  language:{target:98,checks:['intent','context','persian_fluency','multilingual','style']},
  knowledge:{target:98,checks:['coverage','provenance','freshness','conflict_resolution','grounding']},
  retrieval:{target:98,checks:['query_expansion','rerank','diversity','freshness','source_quality']},
  coding:{target:98,checks:['diagnosis','minimal_patch','tests','regression','rollback']},
  tools:{target:98,checks:['tool_selection','argument_validation','result_validation','retry','idempotency']},
  multimodal:{target:95,checks:['vision','image_generation','audio','documents','cross_modal_grounding']},
  memory:{target:98,checks:['recency','long_term','archive','learning','deduplication','provenance']},
  agentic_execution:{target:98,checks:['planning','state','permissions','verification','stop_conditions','agent_isolation']}
 }),
 plan(text,context=''){
  const q=clean(text), fresh=/امروز|الان|آخرین|جدیدترین|خبر|قیمت|نرخ|زنده|current|latest|today|news|price|live/i.test(q);
  const code=/کد|برنامه|جاوااسکریپت|پایتون|github|api|debug|code/i.test(q);
  const media=/عکس|تصویر|صدا|ویدیو|فایل|pdf|word|excel|powerpoint|image|audio|video/i.test(q);
  const tool=/اجرا|باز کن|بفرست|ذخیره|تماس|تقویم|ایمیل|ابزار|run|send|open/i.test(q);
  return {
   required:['reasoning','language','knowledge','retrieval','memory'],
   conditional:[fresh?'retrieval':'',code?'coding':'',media?'multimodal':'',tool?'tools':''].filter(Boolean),
   execution:['understand_goal','collect_evidence','act_or_answer','validate_result','record_outcome'],
   contextChars:clean(context).length
  };
 },
 validateResult(answer,request,meta={}){
  const a=clean(answer),q=clean(request),issues=[];
  if(!a)issues.push('empty');
  if(q&&a===q)issues.push('echo');
  if(meta.fresh && /نمی.?دانم|اطلاعاتی ندارم|حدس/i.test(a))issues.push('freshness_not_met');
  if(meta.number && !/[0-9۰-۹]/.test(a))issues.push('number_not_verified');
  if(meta.code && !/کد|اصلاح|خطا|تست|نسخه|patch/i.test(a))issues.push('coding_task_unaddressed');
  return {pass:issues.length===0,issues,score:Math.max(0,100-issues.length*20)};
 },
 benchmarkSuite(){
  return [
   ['reasoning','multi-step constrained decision'],['causal','alternative causes and confounders'],
   ['counterexample','boundary of a universal claim'],['uncertainty','calibrated confidence'],
   ['knowledge','source-grounded factual synthesis'],['retrieval','fresh multi-source answer'],
   ['coding','diagnose-test-minimal-fix-regression'],['tools','select-validate-retry tool'],
   ['multimodal','image/document/audio grounded task'],['memory','retrieve prior preference and correction'],
   ['agentic_execution','plan-act-check-stop safely'],['cross_domain','synthesize two domains']
  ];
 },
 status(){
  return {version:this.version,target:this.target,tracks:this.tracks,measured:false,
   rule:'امتیاز نهایی فقط با اجرای Benchmark مستقل و تکرارپذیر تعیین می‌شود.'};
 }
};
if(typeof window!=='undefined') window.shaynFrontierCapabilityLayer=shaynFrontierCapabilityLayer;
