// Shayn Reasoning Super Core — algorithmic knowledge/solver layer for Core #1.
// Original implementation of reusable reasoning methods. It stores structured
// concepts and bibliographic metadata, not copyrighted book text.

const uniq = a => [...new Set((Array.isArray(a) ? a : []).map(String))];
const num = x => Number.isFinite(Number(x)) ? Number(x) : null;

function combinations(items, k) {
  const a = Array.isArray(items) ? items : [];
  const out = [];
  const walk = (start, path) => {
    if (path.length === k) { out.push([...path]); return; }
    for (let i=start;i<a.length;i++) walk(i+1, [...path,a[i]]);
  };
  if (k >= 0 && k <= a.length) walk(0, []);
  return out;
}

function allAssignments(variableCount) {
  const n = Math.min(24, Math.max(0, Number(variableCount)||0));
  const out=[];
  const total=2**n;
  for(let mask=0;mask<total;mask++){
    const row=[];
    for(let i=0;i<n;i++) row.push(Boolean(mask & (1<<i)));
    out.push(row);
  }
  return out;
}

function evalClause(clause, assignment) {
  for(const lit of clause||[]){
    const raw=Number(lit);
    if(!Number.isInteger(raw)||raw===0) continue;
    const i=Math.abs(raw)-1;
    const v=Boolean(assignment[i]);
    if((raw>0 && v)||(raw<0 && !v)) return true;
  }
  return false;
}

function solveSAT(clauses, variableCount, options = {}) {
  const n=Math.max(0,Number(variableCount)||0);
  const formula=Array.isArray(clauses)?clauses:[];
  const maxModels=Math.max(1,Number(options.maxModels)||10000);
  const assignment=Array(n).fill(null);
  let checked=0;
  const models=[];
  const clauseState=(clause)=>{
    let undecided=false;
    for(const lit of clause||[]){
      const raw=Number(lit); if(!Number.isInteger(raw)||raw===0) continue;
      const i=Math.abs(raw)-1; const v=assignment[i];
      if(v===null){undecided=true;continue;}
      if((raw>0&&v)||(raw<0&&!v)) return 'sat';
    }
    return undecided?'open':'conflict';
  };
  const propagate=()=>{
    let changed=true;
    while(changed){
      changed=false;
      for(const clause of formula){
        let open=null, count=0, sat=false;
        for(const lit of clause||[]){
          const raw=Number(lit); if(!raw) continue;
          const i=Math.abs(raw)-1, v=assignment[i];
          if(v===null){open={i,value:raw>0};count++;}
          else if((raw>0&&v)||(raw<0&&!v)){sat=true;break;}
        }
        if(sat) continue;
        if(count===0) return false;
        if(count===1 && open && assignment[open.i]===null){
          assignment[open.i]=open.value; changed=true;
        }
      }
    }
    return true;
  };
  const chooseVar=()=>{
    const score=Array(n).fill(0);
    for(const clause of formula) for(const lit of clause||[]){
      const raw=Number(lit), i=Math.abs(raw)-1;
      if(i>=0&&i<n&&assignment[i]===null) score[i]++;
    }
    let best=-1,bestScore=-1;
    for(let i=0;i<n;i++) if(assignment[i]===null&&score[i]>bestScore){best=i;bestScore=score[i];}
    return best;
  };
  const dfs=()=>{
    if(models.length>=maxModels) return;
    const snapshot=assignment.slice();
    checked++;
    if(!propagate()){ for(let i=0;i<n;i++) assignment[i]=snapshot[i]; return; }
    const v=chooseVar();
    if(v<0){
      if(formula.every(c=>clauseState(c)==='sat')) models.push(assignment.slice());
      for(let i=0;i<n;i++) assignment[i]=snapshot[i];
      return;
    }
    for(const value of [true,false]){
      assignment[v]=value;
      dfs();
      assignment[v]=null;
      if(models.length>=maxModels) break;
    }
    for(let i=0;i<n;i++) assignment[i]=snapshot[i];
  };
  dfs();
  return {
    satisfiable:models.length>0,
    modelCount:models.length,
    models,
    checked,
    truncated:models.length>=maxModels,
    method:'DPLL-style-unit-propagation-backtracking'
  };
}

function solveCSP({variables,domains,constraints,maxSolutions=10000}={}) {
  const names=Array.isArray(variables)?variables.map(String):Object.keys(domains||{});
  const ds=Object.fromEntries(names.map(n=>[n,[...(Array.isArray(domains?.[n])?domains[n]:[])]]));
  const solutions=[], assignment={}; let checked=0, pruned=0;
  const consistent = () => (constraints||[]).every(c=>{
    try {
      if(typeof c==='function') return c(assignment);
      if(c && typeof c.check==='function') return c.check(assignment);
      return true;
    } catch(_) { return false; }
  });
  const chooseVar=()=>{
    const unassigned=names.filter(n=>assignment[n]===undefined);
    let best=null, bestCount=Infinity;
    for(const n of unassigned){
      const viable=ds[n].filter(v=>{assignment[n]=v;const ok=consistent();delete assignment[n];return ok;});
      ds[n]=viable;
      if(viable.length<bestCount){best=n;bestCount=viable.length;}
    }
    return best;
  };
  const walk=()=>{
    if(solutions.length>=maxSolutions)return;
    const name=chooseVar();
    if(name===null){checked++;solutions.push({...assignment});return;}
    if(ds[name].length===0){pruned++;return;}
    const domain=[...ds[name]];
    for(const value of domain){
      assignment[name]=value;
      if(consistent()) walk(); else pruned++;
      delete assignment[name];
      if(solutions.length>=maxSolutions)break;
    }
  };
  walk();
  return {solutions,count:solutions.length,checked,pruned,truncated:solutions.length>=maxSolutions,method:'MRV-forward-checking-backtracking'};
}

function graphAnalysis(edges, nodes=[]) {
  const es=Array.isArray(edges)?edges:[], ns=uniq(nodes.length?nodes:es.flatMap(e=>[e?.[0],e?.[1]]));
  const adj=Object.fromEntries(ns.map(n=>[n,[]]));
  for(const [a,b] of es){ if(adj[a]&&adj[b]){adj[a].push(b);adj[b].push(a);} }
  const degrees=Object.fromEntries(ns.map(n=>[n,adj[n].length]));
  const seen=new Set(), components=[];
  for(const start of ns) if(!seen.has(start)){
    const q=[start], comp=[]; seen.add(start);
    while(q.length){const x=q.shift();comp.push(x);for(const y of adj[x])if(!seen.has(y)){seen.add(y);q.push(y);}}
    components.push(comp);
  }
  return {nodes:ns,edges:es,degrees,components,connected:components.length<=1};
}

function scheduleTasks(tasks, maxSlots=100) {
  const list=Array.isArray(tasks)?tasks:[];
  const byId=Object.fromEntries(list.map(t=>[String(t.id),t]));
  const state=new Map(), order=[];
  let cycle=false;
  const visit=id=>{
    if(state.get(id)==='active'){cycle=true;return;}
    if(state.get(id)==='done')return;
    state.set(id,'active');
    for(const dep of (byId[id]?.dependsOn||[])) if(byId[String(dep)]) visit(String(dep));
    state.set(id,'done'); order.push(id);
  };
  for(const t of list) visit(String(t.id));
  const durations=order.map(id=>num(byId[id]?.duration)||0);
  const total=durations.reduce((a,b)=>a+b,0);
  return {order,totalDuration:total,cycle,withinLimit:total<=maxSlots,method:'dependency-topological-analysis'};
}

function bayes({prior,likelihoodIfTrue,likelihoodIfFalse}={}) {
  const p=num(prior), lt=num(likelihoodIfTrue), lf=num(likelihoodIfFalse);
  if([p,lt,lf].some(x=>x===null)||p<0||p>1||lt<0||lt>1||lf<0||lf>1) return {error:'invalid-probabilities'};
  const evidence=p*lt+(1-p)*lf;
  return {posterior:evidence? (p*lt/evidence):null,evidence};
}

function expectedUtility(options=[]) {
  return (Array.isArray(options)?options:[]).map(o=>{
    const outcomes=Array.isArray(o.outcomes)?o.outcomes:[];
    const utility=outcomes.reduce((s,x)=>s+(Number(x.probability)||0)*(Number(x.utility)||0),0);
    return {...o,expectedUtility:utility};
  }).sort((a,b)=>b.expectedUtility-a.expectedUtility);
}

function causalChecklist({treatment,outcome,confounders=[],intervention=false}={}) {
  return {
    treatment,outcome,confounders:uniq(confounders),
    intervention:Boolean(intervention),
    checks:[
      'تفکیک همبستگی از علیت',
      'بررسی مخدوش‌گرها و مسیرهای پشتیبان',
      'تعریف مداخله و خلاف‌واقع',
      'بررسی selection bias و measurement bias',
      'آزمون بدیل‌های علّی',
      'عدم ادعای علیت بدون طراحی/شاهد کافی'
    ],
    identifiable:Boolean(intervention)||uniq(confounders).length===0
  };
}

function argumentAudit({premises=[],conclusion='',evidence=[],counterarguments=[]}={}) {
  return {
    premises:[...premises],
    conclusion:String(conclusion||''),
    evidence:[...evidence],
    counterarguments:[...counterarguments],
    gates:[
      'premise-conclusion separation','validity check','soundness/evidence check',
      'missing-premise detection','counterexample search','alternative explanation search',
      'burden-of-proof check','uncertainty calibration'
    ],
    status:'needs-domain-specific-verification'
  };
}

const SCIENCE_ATLAS = Object.freeze([
  ['logic','منطق و استدلال',['منطق گزاره‌ای','محمول‌ها','موجهات','زمانی','معرفتی','پاراکنسستنت','فازی','استنتاج','اثبات']],
  ['automated-reasoning','استدلال خودکار',['SAT','SMT','MaxSAT','QBF','رزولوشن','اثبات قضیه','model checking','formal verification']],
  ['constraint-programming','برنامه‌ریزی قیودی',['CSP','CP-SAT','domain filtering','arc consistency','all-different','global constraints','backtracking','symmetry breaking']],
  ['combinatorics','ترکیبیات',['جایگشت','ترکیب','اصل شمول و عدم شمول','اصل لانه کبوتری','گراف','شمارش']],
  ['number-theory','نظریه اعداد',['هم‌نهشتی','اعداد اول','تقسیم‌پذیری','معادلات دیوفانتینی','تابع اویلر']],
  ['probability','احتمال و آمار',['بیز','آمار استنباطی','توزیع‌ها','آزمون فرض','فاصله اطمینان','MCMC','Bootstrap']],
  ['causality','علیت',['DAG','مداخله','counterfactual','confounding','selection bias','mediation']],
  ['decision','تصمیم و ریسک',['expected utility','value of information','multi-criteria','robust decision']],
  ['game-theory','نظریه بازی',['تعادل','استراتژی','اطلاعات ناقص','بازی تکراری','طراحی سازوکار']],
  ['planning','برنامه‌ریزی و زمان‌بندی',['dependency','resource allocation','routing','scheduling','state-space search']],
  ['graph-theory','نظریه گراف',['مسیر','دور','اتصال','رنگ‌آمیزی','matching','flow','centrality']],
  ['science-reasoning','روش علمی و شواهد',['hypothesis','prediction','falsification','replication','model comparison','uncertainty']],
  ['physics','فیزیک',['مکانیک','الکترومغناطیس','ترمودینامیک','نسبیت','کوانتوم','فیزیک آماری']],
  ['chemistry','شیمی',['ساختار','واکنش','تعادل','سینتیک','ترمودینامیک','آلی','معدنی']],
  ['biology','زیست‌شناسی',['ژنتیک','تکامل','سلول','بوم‌شناسی','فیزیولوژی','زیست مولکولی']],
  ['medicine','پزشکی مبتنی بر شواهد',['تشخیص افتراقی','حساسیت/ویژگی','اپیدمیولوژی','کارآزمایی','متاآنالیز']],
  ['law','استدلال حقوقی',['تفسیر','عناصر دعوا','ادله','بار اثبات','سابقه','استدلال موافق/مخالف','بازبینی خصمانه']],
  ['linguistics','زبان و معنا',['نحو','معناشناسی','کاربردشناسی','ابهام','منطق زبان طبیعی']],
  ['philosophy','فلسفه و معرفت‌شناسی',['معرفت','شکاکیت','علیت','استقراء','اخلاق','فلسفه علم']],
  ['systems','تفکر سیستمی',['بازخورد','وابستگی','پویایی','کنترل','نقاط اهرمی']],
  ['information','نظریه اطلاعات',['آنتروپی','اطلاعات متقابل','نویز','کدگذاری','پیچیدگی']],
  ['computer-science','علوم کامپیوتر',['الگوریتم','پیچیدگی','ساختار داده','محاسبه‌پذیری','هوش مصنوعی']]
]);

const BOOK_ATLAS = Object.freeze([
  ['Handbook of Satisfiability','SAT و حل‌پذیری'],
  ['Handbook of Automated Reasoning','اثبات و استدلال خودکار'],
  ['Handbook of Constraint Programming','برنامه‌ریزی قیودی'],
  ['Decision Procedures','روش‌های تصمیم و SMT'],
  ['Artificial Intelligence: A Modern Approach','جست‌وجو، برنامه‌ریزی و استدلال هوشمند'],
  ['Knowledge Representation and Reasoning','بازنمایی دانش و استنتاج'],
  ['Planning Algorithms','برنامه‌ریزی و جست‌وجوی فضای حالت'],
  ['Causality','استنباط علّی و خلاف‌واقع'],
  ['The Book of Why','استدلال علّی'],
  ['Probability Theory: The Logic of Science','استنتاج احتمالاتی'],
  ['Concrete Mathematics','ترکیبیات و استدلال گسسته'],
  ['How to Solve It','راهبردهای حل مسئله'],
  ['The Art of Computer Programming','الگوریتم و ترکیبیات'],
  ['The Feynman Lectures on Physics','مدل‌سازی و استدلال فیزیکی'],
  ['The Elements of Statistical Learning','استنباط و پیش‌بینی آماری'],
  ['Bayesian Data Analysis','مدل‌سازی بیزی'],
  ['Reasoning About Knowledge','استدلال معرفتی چندعامل'],
  ['On Formally Undecidable Propositions','حدود اثبات صوری'],
  ['Novum Organum','روش تجربی و استقراء'],
  ['Organon','منطق و ساختار برهان'],
  ['Posterior Analytics','برهان و دانش علمی'],
  ['Sophistical Refutations','شناخت مغالطات'],
  ['Topics','استدلال جدلی و بررسی مواضع']
]);

const METHODS = Object.freeze([
  'deduction','induction','abduction','analogy','counterexample','contradiction-proof',
  'case-analysis','constraint-satisfaction','complete-enumeration','SAT','SMT-style reasoning',
  'model-counting','#SAT','graph-analysis','topological-scheduling','optimization',
  'Bayesian-update','causal-DAG-check','counterfactual-check','expected-utility',
  'argument-audit','legal-evidence-audit','source-criticism','hypothesis-testing',
  'falsification','dimensional-analysis','order-of-magnitude','sensitivity-analysis',
  'adversarial-review','independent-recheck','uncertainty-calibration'
]);

export const shaynReasoningSuperCore = {
  id:'shayn-reasoning-super-core',
  version:'1.0.0',
  scienceAtlas:SCIENCE_ATLAS,
  bookAtlas:BOOK_ATLAS,
  methods:METHODS,
  solveSAT,
  solveCSP,
  combinations,
  graphAnalysis,
  scheduleTasks,
  bayes,
  expectedUtility,
  causalChecklist,
  argumentAudit,
  status(){
    return {
      id:this.id,version:this.version,
      scienceCount:this.scienceAtlas.length,bookReferenceCount:this.bookAtlas.length,
      methodCount:this.methods.length,
      capabilities:[
        'formal-logic','constraint-solving','complete-search','model-counting',
        'graph-reasoning','planning','probabilistic-reasoning','causal-reasoning',
        'decision-analysis','argument-audit','legal-reasoning-framework',
        'scientific-method','adversarial-verification','independent-recheck'
      ],
      note:'اطلس‌ها و نمایه‌های کتاب‌ها دانش ساختاری/متادیتا هستند؛ متن کامل آثار دارای حق نشر ذخیره نمی‌شود.'
    };
  }
};
if(typeof window!=='undefined') window.shaynReasoningSuperCore=shaynReasoningSuperCore;
