// Shayn Knowledge Core 1.3 — programming, computer science, software engineering and lawful/public technical knowledge router.
const SOURCES=[
{id:'python',name:'Python Docs',url:'https://docs.python.org/3/',topics:['python','programming']},
{id:'mdn',name:'MDN Web Docs',url:'https://developer.mozilla.org/en-US/docs/Web/JavaScript/',topics:['javascript','web','html','css','webapi']},
{id:'rust',name:'Rust Book',url:'https://doc.rust-lang.org/book/',topics:['rust','systems']},
{id:'cpp',name:'cppreference',url:'https://en.cppreference.com/',topics:['c','cpp','c++','algorithms','memory']},
{id:'github',name:'GitHub Docs',url:'https://docs.github.com/',topics:['github','git','actions']},
{id:'git',name:'Git Docs',url:'https://git-scm.com/docs',topics:['git','version-control']},
{id:'node',name:'Node.js Docs',url:'https://nodejs.org/docs/latest/api/',topics:['node','javascript']},
{id:'typescript',name:'TypeScript Handbook',url:'https://www.typescriptlang.org/docs/handbook/',topics:['typescript']},
{id:'react',name:'React Docs',url:'https://react.dev/learn',topics:['react','frontend']},
{id:'docker',name:'Docker Docs',url:'https://docs.docker.com/',topics:['docker','containers']},
{id:'kubernetes',name:'Kubernetes Docs',url:'https://kubernetes.io/docs/',topics:['kubernetes','devops']},
{id:'postgres',name:'PostgreSQL Docs',url:'https://www.postgresql.org/docs/',topics:['sql','database']},
{id:'linux',name:'Linux Kernel Docs',url:'https://docs.kernel.org/',topics:['linux','kernel']},
{id:'rfc',name:'RFC Editor',url:'https://www.rfc-editor.org/',topics:['networking','http','tcp','protocols']},
{id:'w3c',name:'W3C Standards',url:'https://www.w3.org/TR/',topics:['web','standards']},
{id:'whatwg',name:'WHATWG Standards',url:'https://spec.whatwg.org/',topics:['html','browser','standards']},
{id:'arxiv',name:'arXiv',url:'https://arxiv.org/',topics:['science','ai','mathematics','physics']},
{id:'pytorch',name:'PyTorch Docs',url:'https://docs.pytorch.org/',topics:['ai','machine-learning','python']},
{id:'numpy',name:'NumPy Docs',url:'https://numpy.org/doc/stable/',topics:['python','math','science']},
{id:'scipy',name:'SciPy Docs',url:'https://docs.scipy.org/doc/scipy/',topics:['python','math','science']},
{id:'huggingface',name:'Hugging Face Docs',url:'https://huggingface.co/docs',topics:['ai','models','nlp']},
{id:'onnx',name:'ONNX Docs',url:'https://onnx.ai/onnx/',topics:['ai','inference']},
{id:'owasp',name:'OWASP',url:'https://owasp.org/',topics:['security','web-security']},
{id:'ietf',name:'IETF Standards',url:'https://www.ietf.org/standards/',topics:['internet','networking','standards']},
{id:'wikipedia',name:'Wikimedia',url:'https://www.wikipedia.org/',topics:['science','technology','history']},
{id:'free-programming-books',name:'Free Programming Books — Ebook Foundation',url:'https://github.com/EbookFoundation/free-programming-books',topics:['books','programming','languages','algorithms','computer-science','education']},
{id:'free-programming-books-subjects',name:'Free Programming Books — Subjects',url:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-subjects.md',topics:['books','algorithms','data-structures','ai','cloud','compiler','architecture','computer-science','database','security','operating-systems','networks']},
{id:'free-programming-books-langs',name:'Free Programming Books — Languages',url:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-langs.md',topics:['books','programming','python','javascript','java','c','cpp','rust','go','ruby','php','kotlin','swift','typescript','zig','haskell','scala','dart','lua','perl','fortran','assembly']},
{id:'open-source-documents',name:'Awesome Open Source Documents',url:'https://github.com/44bits/awesome-opensource-documents',topics:['books','open-source','computer-science','data-science','devops','mathematics','physics','programming','database','web']},
{id:'free-tech-books',name:'FreeTechBooks',url:'https://freetechbooks.org/',topics:['books','computer-science','programming','algorithms','ai','linux']},
{id:'programming-books-pdf',name:'Programming Books Library',url:'https://github.com/sx4im/programming-books-pdf',topics:['books','programming','python','javascript','java','c','cpp','rust','go','sql']}
];

const PROGRAMMING_SCIENCES=[
'برنامه‌نویسی و مهندسی نرم‌افزار','الگوریتم و ساختمان داده','نظریه محاسبه و پیچیدگی','منطق و نظریه زبان‌ها','طراحی و پیاده‌سازی زبان‌های برنامه‌نویسی','کامپایلر و مفسر','معماری نرم‌افزار و الگوهای طراحی','مهندسی نیازمندی و طراحی سیستم','تست نرم‌افزار و دیباگ','کنترل نسخه و مهندسی کد','سیستم‌عامل و برنامه‌نویسی سیستمی','همزمانی و پردازش موازی','شبکه و برنامه‌نویسی شبکه','پایگاه داده و SQL','سیستم‌های توزیع‌شده','رایانش ابری و DevOps','امنیت نرم‌افزار و رمزنگاری','وب و مرورگر','Frontend و Backend','API و پروتکل‌ها','موبایل و برنامه‌نویسی دستگاه‌ها','گرافیک کامپیوتری و بازی‌سازی','پردازش تصویر و صدا','هوش مصنوعی و یادگیری ماشین','یادگیری عمیق و شبکه‌های عصبی','پردازش زبان طبیعی','علم داده و محاسبات علمی','رباتیک و سیستم‌های تعبیه‌شده','برنامه‌نویسی تابعی و شیءگرا','متاپروگرمینگ و جنریک‌ها','مهندسی عملکرد و بهینه‌سازی','قابلیت اطمینان و مشاهده‌پذیری','مهندسی داده','روش‌های رسمی و اثبات برنامه‌ها','اخلاق و امنیت مسئولانه در نرم‌افزار',
'ساختمان داده پیشرفته','گراف‌ها و الگوریتم‌های گراف','برنامه‌نویسی پویا','الگوریتم‌های حریصانه','محاسبات احتمالی','نظریه اطلاعات','جبر خطی محاسباتی','احتمالات و آمار برای برنامه‌نویسی','بهینه‌سازی عددی','پردازش سیگنال','هندسه محاسباتی','محاسبات موازی و GPU','معماری CPU و حافظه','Assembly و ABI','کامپایل JIT و AOT','Garbage Collection و مدیریت حافظه','سیستم‌های بلادرنگ','میکروسرویس و معماری رویدادمحور','CQRS و Event Sourcing','Saga و تراکنش توزیع‌شده','Consensus و اجماع توزیع‌شده','Replication و Sharding','Cache و مدیریت حافظه نهان','Message Queue و Streaming','طراحی API و قرارداد سرویس','GraphQL و gRPC','HTTP و TLS','DNS و شبکه‌های کامپیوتری','Linux internals','Virtualization و Containers','Infrastructure as Code','CI/CD','Observability و Distributed Tracing','SRE و Fault Tolerance','Property-Based Testing','Fuzzing و Mutation Testing','Static Analysis و Formal Verification','Secure Coding و Threat Modeling','Identity و Access Control','رمزنگاری کاربردی','مهندسی پایگاه داده و Query Optimization','Transaction Isolation و MVCC','NoSQL و NewSQL','Data Warehousing و ETL','Stream Processing','Computer Vision','Speech Processing','Reinforcement Learning','Generative AI و LLM','RAG و سیستم‌های بازیابی دانش','Vector Search و Embeddings','MLOps و ارزیابی مدل','Responsible AI'
];

const LANGUAGES=[
'Assembly','C','C++','C#','Java','Kotlin','Swift','Objective-C','Go','Rust','Python','Ruby','PHP','JavaScript','TypeScript','Dart','Scala','Haskell','Elixir','Erlang','Lua','Perl','R','MATLAB','Julia','Fortran','COBOL','Ada','Pascal','Delphi','Prolog','SQL','Bash','PowerShell','Solidity','Zig','Nim','OCaml','F#','Groovy','VHDL','Verilog','CUDA','WebAssembly'
];

const TOPICS=[
'Data Structures','Algorithms','Operating Systems','Computer Architecture','Compilers','Programming Languages','Distributed Systems','Databases','Computer Networks','Cryptography','Cybersecurity','Software Architecture','Software Engineering','Testing','DevOps','Cloud Computing','Embedded Systems','Robotics','Computer Graphics','Game Development','Computer Vision','Audio and Speech','Artificial Intelligence','Machine Learning','Deep Learning','Natural Language Processing','Data Science','Numerical Computing','Human Computer Interaction','Information Retrieval','Parallel Computing','Quantum Computing','Formal Methods','Theory of Computation','Information Theory','Discrete Mathematics','Linear Algebra','Probability and Statistics'
];

const norm=x=>String(x||'').toLowerCase().trim();
function rank(query){
  const q=norm(query);
  return SOURCES.map(s=>({...s,score:s.topics.reduce((n,t)=>n+(q.includes(t)?3:0),q.includes(s.id)?5:0)}))
    .sort((a,b)=>b.score-a.score).filter(s=>s.score>0);
}
async function retrieve(query,{limit=12,live=true,includeBooks=true}={}){
  let sources=rank(query).slice(0,limit);
  if(includeBooks&&!sources.some(s=>s.id==='free-programming-books'))
    sources=[...sources,SOURCES.find(s=>s.id==='free-programming-books')].filter(Boolean).slice(0,limit);
  const out={ok:true,query:String(query||''),sources,attempted:sources.map(s=>s.url),results:[],live:false};
  if(!live)return out;
  for(const s of sources.slice(0,4)){
    try{const c=new AbortController(),tm=setTimeout(()=>c.abort(),7000);const r=await fetch(s.url,{mode:'cors',cache:'no-store',signal:c.signal});clearTimeout(tm);out.results.push({id:s.id,url:s.url,http:r.status,reachable:r.ok});}
    catch(e){out.results.push({id:s.id,url:s.url,reachable:false,error:String(e?.message||e||'fetch_failed')});}
  }
  out.live=out.results.some(x=>x.reachable);
  return out;
}
export const shaynKnowledgeCore={
  version:'1.3.0',sources:SOURCES,programmingSciences:PROGRAMMING_SCIENCES,languages:LANGUAGES,computerScienceTopics:TOPICS,
  rank,retrieve,search:retrieve,
  bookCatalog:{programming:'https://github.com/EbookFoundation/free-programming-books',subjects:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-subjects.md',languages:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-langs.md',openDocuments:'https://github.com/44bits/awesome-opensource-documents',freeTechBooks:'https://freetechbooks.org/'},
  status(){return{ready:true,sourceCount:SOURCES.length,liveRetrieval:true,bookCatalogReady:true,programmingSciencesReady:true,programmingScienceCount:PROGRAMMING_SCIENCES.length,languageCount:LANGUAGES.length,computerScienceTopicCount:TOPICS.length,programmingBookIndex:'Ebook Foundation',policy:'public-or-authorized sources; copyrighted books are referenced, not copied'};}
};
if(typeof window!=='undefined')window.ShaynKnowledgeCore=shaynKnowledgeCore;