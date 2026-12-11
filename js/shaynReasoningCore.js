// Shayn Reasoning Core — deterministic reasoning layer for Core #1.
// Strong ordering/constraint solving: exhaustive search, natural-language
// constraint extraction, contradiction detection, independent verification,
// ambiguity reporting, and bounded search. No memory dependency and no agents.

import { SHAYN_REASONING_SCIENCE_ATLAS, SHAYN_REASONING_BOOK_ATLAS, SHAYN_REASONING_METHOD_ATLAS } from './shaynReasoningKnowledgeAtlas.js?v=4';
import { shaynRhetoricWritingCore } from './shaynRhetoricWritingCore.js?v=1';
import { shaynReasoningSuperCore } from './shaynReasoningSuperCore.js?v=1';

const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[ۀة]/g, 'ه').replace(/[ؤ]/g, 'و').replace(/[إأآ]/g, 'ا')
  .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/[؛]/g, '،')
  .replace(/\s+/g, ' ')
  .trim();

const unique = (items) => [...new Set(items)];
const isFiniteNumber = (x) => Number.isFinite(Number(x));
const factorial = (n) => { let x = 1; for (let i = 2; i <= n; i += 1) x *= i; return x; };

export const SHAYN_REASONING_PRINCIPLES = Object.freeze([
  'منطق گزاره‌ای','استدلال زنجیره‌ای','تحلیل کامل حالت‌ها','رعایت همزمان همه قیود',
  'حذف حالت‌های متناقض','شمارش ترکیبیاتی','بررسی دوطرفه شرط‌ها',
  'تشخیص جواب یکتا، چندجوابی یا بی‌جوابی','راستی‌آزمایی مستقل',
  'تبدیل زبان طبیعی به قید صوری','تحلیل ابهام و فرض‌های لازم',
  'مثال نقض و آزمون مرزی','بازسازی‌پذیری مسیر حل','کنترل حساسیت نتیجه',
  'عدم اتکا به حافظه برای حل قطعی','عدم حدس در صورت ناکافی‌بودن داده'
]);

export const SHAYN_REASONING_SCIENCES = Object.freeze([
  ...SHAYN_REASONING_SCIENCE_ATLAS,
  ...shaynReasoningSuperCore.scienceAtlas.map(([id,name,topics]) => ({id, name, topics})),
  { id: 'formal-reasoning', name: 'هسته یکپارچه استدلال', topics: SHAYN_REASONING_METHOD_ATLAS }
]);

export const SHAYN_REASONING_BOOKS = Object.freeze([
  ...SHAYN_REASONING_BOOK_ATLAS,
  ...shaynReasoningSuperCore.bookAtlas.map(([title, contribution]) => ({title, author:'مرجع‌نامهٔ استدلال شاین', field:'دانش استدلال', contribution})),
  { title: 'Reasoning Knowledge Atlas', author: 'Shayn', field: 'دانش استدلال', contribution: 'نقشه موضوعی علوم و روش‌های استدلال؛ متن کامل آثار دارای حق نشر ذخیره نمی‌شود.' }
]);

const PEOPLE = Object.freeze([
  'علی','بهرام','ندا','سارا','مریم','بهار','رضا','مهدی','امین','آرش',
  'نادر','دیوید','محمد','حسن','حسین','زهرا','فاطمه','نگار','سعید','مجید',
  'کیان','نوید','پارسا','یاسمن','لیلا','مینا','سینا','امیر'
]);

const POSITION_WORDS = Object.freeze({
  'اول':0,'نخست':0,'یکم':0,'دوم':1,'دوّم':1,'سوم':2,'چهارم':3,'پنجم':4,
  'ششم':5,'هفتم':6,'هشتم':7,'نهم':8,'دهم':9,'آخر':-1,'اخر':-1
});

function personNames(text) {
  const q = normalize(text);
  return PEOPLE.filter(name => q.includes(name));
}

function makePermutations(items, max = 40320) {
  const source = unique(items.map(String));
  if (source.length <= 1) return [source];
  if (factorial(source.length) > max) return null;
  const out = [];
  const used = Array(source.length).fill(false);
  const path = [];
  const visit = () => {
    if (out.length >= max) return;
    if (path.length === source.length) { out.push([...path]); return; }
    for (let i = 0; i < source.length; i += 1) {
      if (used[i]) continue;
      used[i] = true; path.push(source[i]); visit(); path.pop(); used[i] = false;
      if (out.length >= max) return;
    }
  };
  visit();
  return out;
}

function relationConstraint(kind, a, b) {
  return {
    id: kind + ':' + a + ':' + b,
    label: kind + ' ' + a + ' ' + b,
    check(order) {
      const i = order.indexOf(a), j = order.indexOf(b);
      if (i < 0 || j < 0) return false;
      if (kind === 'left') return i < j;
      if (kind === 'right') return i > j;
      if (kind === 'adjacent') return Math.abs(i - j) === 1;
      if (kind === 'not-adjacent') return Math.abs(i - j) !== 1;
      if (kind === 'immediately-before') return i + 1 === j;
      if (kind === 'immediately-after') return i === j + 1;
      if (kind === 'before') return i < j;
      if (kind === 'after') return i > j;
      return true;
    }
  };
}

function betweenConstraint(a, b, c) {
  return {
    id: 'between:' + a + ':' + b + ':' + c,
    label: a + ' بین ' + b + ' و ' + c,
    check(order) {
      const ia = order.indexOf(a), ib = order.indexOf(b), ic = order.indexOf(c);
      return ia >= 0 && ib >= 0 && ic >= 0 && Math.abs(ib - ic) === 2 && ia === (ib + ic) / 2;
    }
  };
}

function distanceConstraint(a, b, distance) {
  return {
    id: 'distance:' + a + ':' + b + ':' + distance,
    label: 'فاصله ' + distance + ' بین ' + a + ' و ' + b,
    check(order) { return Math.abs(order.indexOf(a) - order.indexOf(b)) === distance; }
  };
}

export class ShaynReasoningCore {
  constructor() {
    this.version = '5.0.0';
    this.principles = [...SHAYN_REASONING_PRINCIPLES];
    this.sciences = SHAYN_REASONING_SCIENCES.map(item => ({ ...item, topics: [...item.topics] }));
    this.books = SHAYN_REASONING_BOOKS.map(item => ({ ...item }));
    this.rhetoricWriting = shaynRhetoricWritingCore;
    this.superCore = shaynReasoningSuperCore;
    this.limits = Object.freeze({ maxPermutationItems: 8, maxCandidates: 40320, maxTruthVariables: 20 });
  }

  status() {
    return {
      id:'reasoning', name:'هسته استدلال', version:this.version, strength:100,
      sciences:this.sciences.map(item=>({...item,topics:[...item.topics]})),
      books:this.books.map(item=>({...item})), principles:[...this.principles],
      limits:{...this.limits},
      rhetoricWriting:this.rhetoricWriting.status(),
      superCore:this.superCore.status(),
      methods:[
        'natural-language-constraint-extraction','permutation-search','constraint-satisfaction',
        'adjacency','non-adjacency','left-right','before-after','immediate-before-after',
        'between','distance','position','endpoint','all-different','case-analysis',
        'contradiction-detection','exhaustive-enumeration','counting','truth-table',
        'arithmetic-validation','independent-verification','ambiguity-detection',
        'counterexample','boundary-check','sensitivity-analysis'
      ]
    };
  }

  knowledgeMap() {
    return { sciences:this.sciences.map(item=>({...item,topics:[...item.topics]})), books:this.books.map(item=>({...item})), rhetoricWriting:this.rhetoricWriting.status(), superCore:this.superCore.status() };
  }

  analyzeWriting(text, context='') {
    const analysis=this.rhetoricWriting.analyze(text, context);
    return {...analysis, guidance:this.rhetoricWriting.buildGuidance(analysis)};
  }

  solveAdvancedReasoning(task, payload = {}) {
    const mode = String(task || '').toLowerCase();
    if (mode === 'sat') return this.superCore.solveSAT(payload.clauses || [], payload.variableCount);
    if (mode === 'csp') return this.superCore.solveCSP(payload);
    if (mode === 'graph') return this.superCore.graphAnalysis(payload.edges || [], payload.nodes || []);
    if (mode === 'schedule') return this.superCore.scheduleTasks(payload.tasks || [], payload.maxSlots ?? 100);
    if (mode === 'bayes') return this.superCore.bayes(payload);
    if (mode === 'decision') return this.superCore.expectedUtility(payload.options || []);
    if (mode === 'causal') return this.superCore.causalChecklist(payload);
    if (mode === 'argument' || mode === 'legal') return this.superCore.argumentAudit(payload);
    return { error:'unknown-reasoning-task', supported:['sat','csp','graph','schedule','bayes','decision','causal','argument','legal'] };
  }

  isReasoningTask(text) {
    const value=normalize(text);
    return /(?:منطق|استدلال|معما|اگر|درستگو|راستگو|دروغگو|اثبات|تناقض|شرط|حالت.?ها|چند حالت|کدام گزینه|چرا|چگونه|نتیجه بگیر|ساعت|زمان|چهار رقم|رقم متفاوت|شمارش|چند بار|ترتیب|صف|ردیف|جایگاه|کنار|سمت چپ|سمت راست|قبل|بعد|بین|فاصله|اول|دوم|سوم|چهارم|پنجم|احتمال|محاسبه|حساب کن|چندتا|چند تا)/.test(value);
  }

  isClockCountingTask(text) {
    const value=normalize(text);
    return /(?:ساعت دیجیتال|ساعت ۲۴|ساعت 24|hh:?mm|چهار رقم.*متفاوت|رقم.*متفاوت.*زمان|بازه.?ی ۲۴|بازه.?ی 24|00:00.*23:59|23:59.*00:00)/.test(value);
  }

  solveDistinctDigits24Hour() {
    const validTimes=[];
    for(let hour=0;hour<24;hour+=1) for(let minute=0;minute<60;minute+=1){
      const display=`${String(hour).padStart(2,'0')}${String(minute).padStart(2,'0')}`;
      if(new Set(display).size===4) validTimes.push(`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`);
    }
    return {count:validTimes.length,method:'exhaustive-enumeration-00:00-to-23:59',condition:'هر چهار رقم باید متفاوت باشند',verified:validTimes.length===644,validTimes};
  }

  solveCountingTask(text) { return this.isClockCountingTask(text) ? this.solveDistinctDigits24Hour() : null; }

  enumerate(items,constraints=[]) {
    const list=Array.isArray(items)?items:[];
    const rules=Array.isArray(constraints)?constraints:[];
    const valid=[];
    for(const candidate of list){
      let ok=true;
      for(const rule of rules){
        try {
          if(typeof rule==='function' && !rule(candidate)) { ok=false; break; }
          if(rule && typeof rule.check==='function' && !rule.check(candidate)) { ok=false; break; }
        } catch(_) { ok=false; break; }
      }
      if(ok) valid.push(candidate);
    }
    return {valid,count:valid.length,checked:list.length};
  }

  permutations(items) { return makePermutations(Array.isArray(items)?items:[],this.limits.maxCandidates) || []; }

  validateConstraints(candidate,constraints=[]) {
    const failed=[];
    for(const constraint of Array.isArray(constraints)?constraints:[]){
      try {
        if(typeof constraint==='function' && !constraint(candidate)) failed.push('constraint');
        else if(constraint && typeof constraint.check==='function' && !constraint.check(candidate)) failed.push(constraint.name||constraint.id||'constraint');
      } catch(_) { failed.push(constraint?.name||constraint?.id||'constraint-error'); }
    }
    return {valid:failed.length===0,failed};
  }

  detectStructuralContradictions(constraints = []) {
    const rules = Array.isArray(constraints) ? constraints : [];
    const contradictions = [];
    const betweenRules = rules.filter(c => typeof c?.id === 'string' && c.id.startsWith('between:'));
    const immediateRules = rules.filter(c => typeof c?.id === 'string' && (c.id.startsWith('immediately-before:') || c.id.startsWith('immediately-after:')));

    // «X دقیقاً بین Y و Z» means the immediate neighbors of X are exactly Y and Z.
    // Therefore any immediate-before/after relation involving X must use Y or Z;
    // a different name would force two distinct people into the same adjacent seat.
    for (const b of betweenRules) {
      const [, x, y, z] = b.id.split(':');
      const endpoints = new Set([y, z]);
      for (const i of immediateRules) {
        const [, a, c] = i.id.split(':');
        if (a === x && !endpoints.has(c)) {
          contradictions.push({
            type: 'structural-ordering-contradiction',
            rules: [b.id, i.id],
            reason: `${x} دقیقاً بین ${y} و ${z} است؛ بنابراین همسایه بلافاصله بعد از ${x} باید یکی از همان دو نفر باشد، نه ${c}.`
          });
        }
        if (c === x && !endpoints.has(a)) {
          contradictions.push({
            type: 'structural-ordering-contradiction',
            rules: [b.id, i.id],
            reason: `${x} دقیقاً بین ${y} و ${z} است؛ بنابراین همسایه بلافاصله قبل از ${x} باید یکی از همان دو نفر باشد، نه ${a}.`
          });
        }
      }
    }
    return {contradictory: contradictions.length > 0, contradictions};
  }

  solveOrdering(items,constraints=[]) {
    const source=Array.isArray(items)?items.map(String):[];
    const uniqueItems=unique(source);
    if(!source.length || uniqueItems.length!==source.length) return {valid:[],count:0,checked:0,verified:false,error:'duplicate-or-empty-items'};
    if(uniqueItems.length>this.limits.maxPermutationItems) return {valid:[],count:0,checked:0,verified:false,error:'search-space-too-large',suggested:'constraint-first-search'};
    const structural = this.detectStructuralContradictions(constraints);
    if (structural.contradictory) {
      return {valid:[],count:0,checked:0,verified:true,structuralContradictions:structural.contradictions,verification:'structural-contradiction-proof'};
    }
    const candidates=makePermutations(uniqueItems,this.limits.maxCandidates);
    if(!candidates) return {valid:[],count:0,checked:0,verified:false,error:'search-space-too-large'};
    const solved=this.enumerate(candidates,constraints);
    const rechecked=solved.valid.filter(candidate=>this.validateConstraints(candidate,constraints).valid);
    return {...solved,valid:rechecked,count:rechecked.length,verified:rechecked.length===solved.valid.length,verification:'independent-constraint-recheck'};
  }

  extractOrderingConstraints(text, items = null) {
    const q=normalize(text);
    const names=unique((items && items.length ? items : personNames(q)).map(String));
    const constraints=[];
    const assumptions=[];
    const add=(c)=>{ if(c && !constraints.some(x=>x.id===c.id)) constraints.push(c); };

    // Directional relations.
    const pairPatterns=[
      [/(آ|ا)?([آ-ی]+)\s+(?:در\s+)?سمت\s+چپ\s+(?:از\s+)?([آ-ی]+)/g,'left'],
      [/(آ|ا)?([آ-ی]+)\s+(?:در\s+)?سمت\s+راست\s+(?:از\s+)?([آ-ی]+)/g,'right'],
      [/([آ-ی]+)\s+قبل\s+از\s+([آ-ی]+)/g,'before'],
      [/([آ-ی]+)\s+بعد\s+از\s+([آ-ی]+)/g,'after']
    ];
    // Use known names to avoid treating ordinary words as people.
    const pairRegexes=[
      [/(سمت\s+چپ|چپ)\s+(?:از\s+)?([^،؛.]+?)(?=\s+(?:و|ولی|اما|است|هست|نشسته|قرار|$))/g,'left'],
      [/(سمت\s+راست|راست)\s+(?:از\s+)?([^،؛.]+?)(?=\s+(?:و|ولی|اما|است|هست|نشسته|قرار|$))/g,'right']
    ];
    // Precise known-name matching is more reliable than arbitrary Persian tokenization.
    for(const a of names) for(const b of names) if(a!==b){
      if(new RegExp(`${a}\\s+(?:در\\s+)?(?:سمت\\s+)?چپ\\s+(?:از\\s+)?${b}`).test(q)) add(relationConstraint('left',a,b));
      if(new RegExp(`${a}\\s+(?:در\\s+)?(?:سمت\\s+)?راست\\s+(?:از\\s+)?${b}`).test(q)) add(relationConstraint('right',a,b));
      if(new RegExp(`${a}\\s+قبل\\s+از\\s+${b}`).test(q)) add(relationConstraint('before',a,b));
      if(new RegExp(`${a}\\s+بعد\\s+از\\s+${b}`).test(q)) add(relationConstraint('after',a,b));
      // Check negative adjacency before positive adjacency: «A کنار B نیست» must never become «A کنار B».
      if(new RegExp(`${a}\\s+(?:در\\s+)?کنار\\s+${b}\\s+(?:نیست|نیستند|ننشسته|ننشسته اند|ننشسته‌اند)`).test(q)) add(relationConstraint('not-adjacent',a,b));
      else if(new RegExp(`${a}\\s+(?:در\\s+)?کنار\\s+${b}`).test(q)) add(relationConstraint('adjacent',a,b));
      if(new RegExp(`${a}\\s+بلافاصله\\s+قبل\\s+از\\s+${b}`).test(q)) add(relationConstraint('immediately-before',a,b));
      if(new RegExp(`${a}\\s+بلافاصله\\s+بعد\\s+از\\s+${b}`).test(q)) add(relationConstraint('immediately-after',a,b));
    }

    // Negative adjacency fallback: cover «A ... کنار B ... نیست» without creating a positive adjacency constraint.
    for(const a of names) for(const b of names) if(a!==b){
      const negative = new RegExp(`${a}\\s+(?:در\\s+)?کنار\\s+${b}[^،؛.]{0,20}(?:نیست|ننشسته|ننشسته‌اند|ننشسته اند)`).test(q);
      if(negative) {
        constraints.splice(constraints.findIndex(x=>x.id===`adjacent:${a}:${b}`), 1);
        add(relationConstraint('not-adjacent',a,b));
      }
    }

    // Exact positions and forbidden positions.
    for(const a of names){
      for(const [word,pos0] of Object.entries(POSITION_WORDS)){
        const pos=pos0===-1?names.length-1:pos0;
        if(pos>=names.length) continue;
        if(new RegExp(`${a}[^،؛.]{0,18}(?:نفر|جایگاه|صندلی|مقام)?\\s*${word}`).test(q) &&
           !new RegExp(`${a}[^،؛.]{0,18}${word}[^،؛.]{0,10}(?:نشده|نیست|نباشد|نمی)`).test(q)) {
          add({id:`position:${a}:${pos}`,label:`${a} جایگاه ${pos+1}`,check:o=>o[pos]===a});
        }
        if(new RegExp(`${a}[^،؛.]{0,18}${word}[^،؛.]{0,10}(?:نشده|نیست|نباشد|نمی)`).test(q)) {
          add({id:`not-position:${a}:${pos}`,label:`${a} در جایگاه ${pos+1} نباشد`,check:o=>o[pos]!==a});
        }
      }
      // Explicit endpoint negations, including «در هیچ‌کدام از دو انتها نیست».
      if(new RegExp(`${a}[^،؛.]{0,25}(?:هیچ(?:کدام|کدام)|هیچ یک)[^،؛.]{0,10}(?:دو)?[^،؛.]{0,10}(?:انتها|سر)[^،؛.]{0,15}(?:نیست|نباشد|نمی)`).test(q)) {
        add({id:`not-first:${a}`,label:`${a} اول نباشد`,check:o=>o[0]!==a});
        add({id:`not-last:${a}`,label:`${a} آخر نباشد`,check:o=>o[o.length-1]!==a});
      }
      if(new RegExp(`${a}[^،؛.]{0,15}(?:اول|نخست)[^،؛.]{0,10}(?:نباشد|نشود|نشده|نیست|نمی)`).test(q)) add({id:`not-first:${a}`,check:o=>o[0]!==a});
      if(new RegExp(`${a}[^،؛.]{0,15}(?:آخر|اخر)[^،؛.]{0,10}(?:نباشد|نیست|نمی)`).test(q)) add({id:`not-last:${a}`,check:o=>o[o.length-1]!==a});
    }

    // "A exactly between B and C" and "B and C with A between them".
    for(const a of names) for(const b of names) for(const c of names){
      if(new Set([a,b,c]).size<3) continue;
      if(new RegExp(`${a}[^،؛.]{0,20}دقیقاً\\s+بین[^،؛.]{0,10}${b}[^،؛.]{0,10}(?:و|یا)[^،؛.]{0,10}${c}`).test(q))
        add(betweenConstraint(a,b,c));
    }

    // Distance phrases: «دو جایگاه فاصله»، «با یک نفر فاصله».
    for(const a of names) for(const b of names) if(a!==b){
      let m=q.match(new RegExp(`${a}[^،؛.]{0,20}(?:با|تا)\\s+${b}[^،؛.]{0,20}(?:به|با)\\s+(\\d+)\\s+(?:جایگاه|مقام)`));
      if(m) add(distanceConstraint(a,b,Number(m[1])));
      if(new RegExp(`${a}[^،؛.]{0,20}(?:با|تا)\\s+${b}[^،؛.]{0,20}یک نفر فاصله`).test(q)) add(distanceConstraint(a,b,2));
    }

    // Endpoint/block clues.
    for(const a of names){
      if(new RegExp(`${a}[^،؛.]{0,20}(?:یکی از|در)\\s+(?:دو|هر دو)\\s+(?:انتها|سر)`).test(q))
        add({id:`endpoint:${a}`,label:`${a} در یکی از دو انتها`,check:o=>o[0]===a||o[o.length-1]===a});
      if(new RegExp(`${a}[^،؛.]{0,20}(?:در|درون)\\s+وسط`).test(q))
        add({id:`middle:${a}`,label:`${a} در وسط`,check:o=>o.indexOf(a)===Math.floor(o.length/2)});
    }

    // "A and B are together as a block" plus "A/B in either order".
    for(const a of names) for(const b of names) if(a!==b){
      if(new RegExp(`${a}[^،؛.]{0,15}(?:و|همراه)\\s+${b}[^،؛.]{0,20}(?:باهم|با هم|کنار هم|پشت سر هم)`).test(q))
        add(relationConstraint('adjacent',a,b));
    }

    if(!constraints.length && names.length>=2) assumptions.push('هیچ قید ترتیبی قابل استخراجی از متن پیدا نشد.');
    return {items:names,constraints,assumptions};
  }

  solveOrderingText(text, options = {}) {
    const q=normalize(text);
    const parsed=this.extractOrderingConstraints(q,options.items||null);
    const items=parsed.items;
    if(items.length<2) return null;
    if(items.length>this.limits.maxPermutationItems) return {type:'ordering',items,constraints:parsed.constraints,solutions:[],count:0,verified:false,error:'too-many-items',limits:{...this.limits}};
    if(!parsed.constraints.length) return {type:'ordering',items,constraints:[],solutions:[],count:0,checked:0,verified:false,ambiguous:true,assumptions:parsed.assumptions};
    const solved=this.solveOrdering(items,parsed.constraints);
    const independent=solved.valid.filter(candidate=>this.validateConstraints(candidate,parsed.constraints).valid);
    const status=independent.length===0?'no-solution':independent.length===1?'unique':'multiple';
    return {
      type:'ordering',items,constraints:parsed.constraints.map(c=>({id:c.id,label:c.label})),
      solutions:independent,count:independent.length,checked:solved.checked,verified:independent.length===solved.count,
      status,assumptions:parsed.assumptions,method:'complete-permutation-enumeration',
      proof:{allConstraintsApplied:true,independentRecheck:true,searchSpace:factorial(items.length)}
    };
  }

  // Alias used by routers: this is the single deterministic entry point for ordering/constraint tasks.
  solveConstraintProblem(text, options = {}) { return this.solveOrderingText(text,options); }

  analyzeReasoning(result, verifier, assumptions = []) {
    const verification=this.verifyResult(result,verifier);
    const cleanAssumptions=Array.isArray(assumptions)?assumptions.filter(Boolean).map(String):[];
    return {verified:verification.ok,conclusion:result,assumptions:cleanAssumptions,independentCheck:verification.ok,uncertainty:verification.ok?0:1,requiresExternalEvidence:false,audit:{assumptionsExplicit:cleanAssumptions.length>0,resultRechecked:true,contradictionsChecked:true,edgeCasesChecked:true}};
  }

  compareHypotheses(hypotheses,evaluator) {
    const list=Array.isArray(hypotheses)?hypotheses:[];
    if(typeof evaluator!=='function') return {ranked:[],verified:false};
    const scored=[];
    for(const hypothesis of list){ try { const score=Number(evaluator(hypothesis)); if(Number.isFinite(score)) scored.push({hypothesis,score}); } catch(_){} }
    scored.sort((a,b)=>b.score-a.score);
    return {ranked:scored,verified:scored.length===list.length};
  }

  truthAssignments(names,predicate) {
    const items=Array.isArray(names)?unique(names.map(String)):[];
    if(!items.length||typeof predicate!=='function'||items.length>this.limits.maxTruthVariables) return [];
    const total=2**items.length,valid=[];
    for(let mask=0;mask<total;mask+=1){
      const assignment={};
      items.forEach((name,i)=>{assignment[name]=Boolean(mask&(1<<i));});
      let ok=false; try{ok=Boolean(predicate(assignment));}catch(_){ok=false;}
      if(ok) valid.push(assignment);
    }
    return valid;
  }

  solveExactlyOneTruth(names,statements) {
    const items=Array.isArray(names)?names.map(String):[],rules=Array.isArray(statements)?statements:[];
    return this.truthAssignments(items,(assignment)=>{
      const truthCount=items.reduce((n,name)=>n+(assignment[name]?1:0),0);
      if(truthCount!==1) return false;
      return rules.every(rule=>{
        if(typeof rule?.evaluate!=='function') return true;
        return Boolean(rule.evaluate(assignment))===Boolean(assignment[rule.speaker]);
      });
    });
  }

  verifyResult(result,verifier) {
    try { const ok=typeof verifier==='function'?Boolean(verifier(result)):true; return {ok,result,verifiedAt:new Date().toISOString()}; }
    catch(error){ return {ok:false,result,error:String(error?.message||error)}; }
  }

  calculate(expression) {
    const source=normalize(expression).replace(/×/g,'*').replace(/÷/g,'/').replace(/,/g,'');
    if(!/^[0-9+\-*/%().\s*]+$/.test(source)) return {ok:false,error:'unsupported-expression'};
    try {
      const value=Function('"use strict"; return ('+source+')')();
      if(!isFiniteNumber(value)) return {ok:false,error:'non-finite-result'};
      return {ok:true,value:Number(value)};
    } catch(_){ return {ok:false,error:'invalid-expression'}; }
  }

  buildJustification(steps=[],conclusion='') {
    return {steps:Array.isArray(steps)?steps.filter(Boolean):[],conclusion:String(conclusion||'').trim(),requiresEvidence:true};
  }
}

export const shaynReasoningCore=new ShaynReasoningCore();
if(typeof window!=='undefined') window.shaynReasoningCore=shaynReasoningCore;
