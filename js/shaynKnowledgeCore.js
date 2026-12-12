// Shayn Knowledge Core 1.4 — programming, computer science, software engineering and lawful/public technical knowledge router.
const SOURCES=[
{id:'python',name:'Python Docs',url:'https://docs.python.org/3/',topics:['python','programming']},{id:'mdn',name:'MDN Web Docs',url:'https://developer.mozilla.org/en-US/docs/Web/JavaScript/',topics:['javascript','web','html','css','webapi']},{id:'rust',name:'Rust Book',url:'https://doc.rust-lang.org/book/',topics:['rust','systems']},{id:'cpp',name:'cppreference',url:'https://en.cppreference.com/',topics:['c','cpp','c++','algorithms','memory']},{id:'github',name:'GitHub Docs',url:'https://docs.github.com/',topics:['github','git','actions']},{id:'git',name:'Git Docs',url:'https://git-scm.com/docs',topics:['git','version-control']},{id:'node',name:'Node.js Docs',url:'https://nodejs.org/docs/latest/api/',topics:['node','javascript']},{id:'typescript',name:'TypeScript Handbook',url:'https://www.typescriptlang.org/docs/handbook/',topics:['typescript']},{id:'react',name:'React Docs',url:'https://react.dev/learn',topics:['react','frontend']},{id:'docker',name:'Docker Docs',url:'https://docs.docker.com/',topics:['docker','containers']},{id:'kubernetes',name:'Kubernetes Docs',url:'https://kubernetes.io/docs/',topics:['kubernetes','devops']},{id:'postgres',name:'PostgreSQL Docs',url:'https://www.postgresql.org/docs/',topics:['sql','database']},{id:'linux',name:'Linux Kernel Docs',url:'https://docs.kernel.org/',topics:['linux','kernel']},{id:'rfc',name:'RFC Editor',url:'https://www.rfc-editor.org/',topics:['networking','http','tcp','protocols']},{id:'w3c',name:'W3C Standards',url:'https://www.w3.org/TR/',topics:['web','standards']},{id:'whatwg',name:'WHATWG Standards',url:'https://spec.whatwg.org/',topics:['html','browser','standards']},{id:'arxiv',name:'arXiv',url:'https://arxiv.org/',topics:['science','ai','mathematics','physics']},{id:'pytorch',name:'PyTorch Docs',url:'https://docs.pytorch.org/',topics:['ai','machine-learning','python']},{id:'numpy',name:'NumPy Docs',url:'https://numpy.org/doc/stable/',topics:['python','math','science']},{id:'scipy',name:'SciPy Docs',url:'https://docs.scipy.org/doc/scipy/',topics:['python','math','science']},{id:'huggingface',name:'Hugging Face Docs',url:'https://huggingface.co/docs',topics:['ai','models','nlp']},{id:'onnx',name:'ONNX Docs',url:'https://onnx.ai/onnx/',topics:['ai','inference']},{id:'owasp',name:'OWASP',url:'https://owasp.org/',topics:['security','web-security']},{id:'ietf',name:'IETF Standards',url:'https://www.ietf.org/standards/',topics:['internet','networking','standards']},{id:'wikipedia',name:'Wikimedia',url:'https://www.wikipedia.org/',topics:['science','technology','history']},{id:'free-programming-books',name:'Free Programming Books — Ebook Foundation',url:'https://github.com/EbookFoundation/free-programming-books',topics:['books','programming','languages','algorithms','computer-science','education']},{id:'free-programming-books-subjects',name:'Free Programming Books — Subjects',url:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-subjects.md',topics:['books','algorithms','data-structures','ai','cloud','compiler','architecture','computer-science','database','security','operating-systems','networks']},{id:'free-programming-books-langs',name:'Free Programming Books — Languages',url:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-langs.md',topics:['books','programming','python','javascript','java','c','cpp','rust','go','ruby','php','kotlin','swift','typescript','zig','haskell','scala','dart','lua','perl','fortran','assembly']},{id:'open-source-documents',name:'Awesome Open Source Documents',url:'https://github.com/44bits/awesome-opensource-documents',topics:['books','open-source','computer-science','data-science','devops','mathematics','physics','programming','database','web']},{id:'free-tech-books',name:'FreeTechBooks',url:'https://freetechbooks.org/',topics:['books','computer-science','programming','algorithms','ai','linux']},{id:'programming-books-pdf',name:'Programming Books Library',url:'https://github.com/sx4im/programming-books-pdf',topics:['books','programming','python','javascript','java','c','cpp','rust','go','sql']}];

const PROGRAMMING_SCIENCES=[
'برنامه‌نویسی و مهندسی نرم‌افزار','الگوریتم و ساختمان داده','نظریه محاسبه و پیچیدگی','منطق و نظریه زبان‌ها','طراحی و پیاده‌سازی زبان‌های برنامه‌نویسی','کامپایلر و مفسر','معماری نرم‌افزار و الگوهای طراحی','مهندسی نیازمندی و طراحی سیستم','تست نرم‌افزار و دیباگ','کنترل نسخه و مهندسی کد','سیستم‌عامل و برنامه‌نویسی سیستمی','همزمانی و پردازش موازی','شبکه و برنامه‌نویسی شبکه','پایگاه داده و SQL','سیستم‌های توزیع‌شده','رایانش ابری و DevOps','امنیت نرم‌افزار و رمزنگاری','وب و مرورگر','Frontend و Backend','API و پروتکل‌ها','موبایل و برنامه‌نویسی دستگاه‌ها','گرافیک کامپیوتری و بازی‌سازی','پردازش تصویر و صدا','هوش مصنوعی و یادگیری ماشین','یادگیری عمیق و شبکه‌های عصبی','پردازش زبان طبیعی','علم داده و محاسبات علمی','رباتیک و سیستم‌های تعبیه‌شده','برنامه‌نویسی تابعی و شیءگرا','متاپروگرمینگ و جنریک‌ها','مهندسی عملکرد و بهینه‌سازی','قابلیت اطمینان و مشاهده‌پذیری','مهندسی داده','روش‌های رسمی و اثبات برنامه‌ها','اخلاق و امنیت مسئولانه در نرم‌افزار','ساختمان داده پیشرفته','گراف‌ها و الگوریتم‌های گراف','برنامه‌نویسی پویا','الگوریتم‌های حریصانه','محاسبات احتمالی','نظریه اطلاعات','جبر خطی محاسباتی','احتمالات و آمار برای برنامه‌نویسی','بهینه‌سازی عددی','پردازش سیگنال','هندسه محاسباتی','محاسبات موازی و GPU','معماری CPU و حافظه','Assembly و ABI','کامپایل JIT و AOT','Garbage Collection و مدیریت حافظه','سیستم‌های بلادرنگ','میکروسرویس و معماری رویدادمحور','CQRS و Event Sourcing','Saga و تراکنش توزیع‌شده','Consensus و اجماع توزیع‌شده','Replication و Sharding','Cache و مدیریت حافظه نهان','Message Queue و Streaming','طراحی API و قرارداد سرویس','GraphQL و gRPC','HTTP و TLS','DNS و شبکه‌های کامپیوتری','Linux internals','Virtualization و Containers','Infrastructure as Code','CI/CD','Observability و Distributed Tracing','SRE و Fault Tolerance','Property-Based Testing','Fuzzing و Mutation Testing','Static Analysis و Formal Verification','Secure Coding و Threat Modeling','Identity و Access Control','رمزنگاری کاربردی','مهندسی پایگاه داده و Query Optimization','Transaction Isolation و MVCC','NoSQL و NewSQL','Data Warehousing و ETL','Stream Processing','Computer Vision','Speech Processing','Reinforcement Learning','Generative AI و LLM','RAG و سیستم‌های بازیابی دانش','Vector Search و Embeddings','MLOps و ارزیابی مدل','Responsible AI'];

const LANGUAGES=['Assembly','C','C++','C#','Java','Kotlin','Swift','Objective-C','Go','Rust','Python','Ruby','PHP','JavaScript','TypeScript','Dart','Scala','Haskell','Elixir','Erlang','Lua','Perl','R','MATLAB','Julia','Fortran','COBOL','Ada','Pascal','Delphi','Prolog','SQL','Bash','PowerShell','Solidity','Zig','Nim','OCaml','F#','Groovy','VHDL','Verilog','CUDA','WebAssembly'];

const TOPICS=['Data Structures','Algorithms','Operating Systems','Computer Architecture','Compilers','Programming Languages','Distributed Systems','Databases','Computer Networks','Cryptography','Cybersecurity','Software Architecture','Software Engineering','Testing','DevOps','Cloud Computing','Embedded Systems','Robotics','Computer Graphics','Game Development','Computer Vision','Audio and Speech','Artificial Intelligence','Machine Learning','Deep Learning','Natural Language Processing','Data Science','Numerical Computing','Human Computer Interaction','Information Retrieval','Parallel Computing','Quantum Computing','Formal Methods','Theory of Computation','Information Theory','Discrete Mathematics','Linear Algebra','Probability and Statistics'];

const ADVANCED_PATTERNS=['SOLID','DRY','KISS','YAGNI','Dependency Injection','Repository','Adapter','Facade','Strategy','Observer','Command','State','Factory','Builder','Decorator','Proxy','Mediator','Chain of Responsibility','Template Method','Hexagonal Architecture','Clean Architecture','Onion Architecture','Event-Driven Architecture','CQRS','Event Sourcing','Saga','Outbox','Inbox','Circuit Breaker','Bulkhead','Retry with Backoff','Rate Limiting','Load Shedding','Cache-Aside','Write-Through Cache','Read-Through Cache','Leader Election','Distributed Lock','Idempotency Key','Optimistic Concurrency','Pessimistic Concurrency','MVCC','Sharding','Replication','Consistent Hashing','Merkle Tree','Bloom Filter'];

const ENGINEERING_CHECKLIST=['correctness','security','concurrency','consistency','availability','durability','fault tolerance','observability','performance','scalability','testability','maintainability','accessibility','compatibility','resource management','rollback and recovery','data validation','input sanitization','dependency management','versioning','backward compatibility','disaster recovery'];

const FAILURE_MODES=['race condition','deadlock','livelock','starvation','data race','lost update','dirty read','non-repeatable read','phantom read','write skew','split brain','network partition','message duplication','message reordering','at-least-once delivery','stale cache','cache stampede','thundering herd','retry storm','cascading failure','partial failure','resource leak','memory leak','use-after-free','buffer overflow','injection','authentication failure','authorization bypass','TOCTOU','deserialization vulnerability','supply-chain compromise'];

const norm=x=>String(x||'').toLowerCase().trim();
function rank(query){
 const q=norm(query);
 return SOURCES.map(s=>({...s,score:s.topics.reduce((n,t)=>n+(q.includes(t)?3:0),q.includes(s.id)?5:0)})).sort((a,b)=>b.score-a.score).filter(s=>s.score>0);
}
function analyzeProgrammingProblem(query=''){
 const q=norm(query);
 const hits=(xs)=>xs.filter(x=>q.includes(norm(x))||norm(x).split(' ').some(w=>w.length>3&&q.includes(w))).slice(0,12);
 return {query,disciplines:hits(PROGRAMMING_SCIENCES),patterns:hits(ADVANCED_PATTERNS),failureModes:hits(FAILURE_MODES),checks:ENGINEERING_CHECKLIST};
}
async function retrieve(query,{limit=12,live=true,includeBooks=true}={}){
 let sources=rank(query).slice(0,limit);
 if(includeBooks&&!sources.some(s=>s.id==='free-programming-books')) sources=[...sources,SOURCES.find(s=>s.id==='free-programming-books')].filter(Boolean).slice(0,limit);
 const out={ok:true,query:String(query||''),sources,attempted:sources.map(s=>s.url),results:[],live:false};
 if(!live)return out;
 for(const s of sources.slice(0,4)){try{const c=new AbortController(),tm=setTimeout(()=>c.abort(),7000);const r=await fetch(s.url,{mode:'cors',cache:'no-store',signal:c.signal});clearTimeout(tm);out.results.push({id:s.id,url:s.url,http:r.status,reachable:r.ok});}catch(e){out.results.push({id:s.id,url:s.url,reachable:false,error:String(e?.message||e||'fetch_failed')});}}
 out.live=out.results.some(x=>x.reachable);return out;
}

const PROGRAMMING_DEEP_KNOWLEDGE={
  algorithms:['binary search','two pointers','sliding window','prefix sum','difference array','union find','BFS','DFS','topological sort','Dijkstra','Bellman-Ford','Floyd-Warshall','A*','minimum spanning tree','Kruskal','Prim','max flow','min cut','KMP','Rabin-Karp','Trie','segment tree','Fenwick tree','sparse table','monotonic stack','monotonic queue','heap','hash table','backtracking','branch and bound','divide and conquer','meet in the middle','bitmask DP','interval DP','digit DP','tree DP'],
  languages:['lexical analysis','parsing','AST','type systems','type inference','generics','traits','ownership','borrowing','lifetimes','closures','coroutines','async/await','iterators','reflection','macros','metaprogramming','FFI','ABI','calling conventions','linking','dynamic loading'],
  runtime:['process','thread','event loop','scheduler','stack','heap','virtual memory','paging','memory mapping','syscall','IPC','signals','file descriptors','locks','atomics','memory ordering','cache locality','NUMA','SIMD','JIT','GC','reference counting'],
  web:['DOM','CSSOM','render tree','layout','paint','compositing','event propagation','Web Workers','Service Worker','Cache API','IndexedDB','WebSocket','WebRTC','CORS','CSP','cookies','sessions','OAuth','OpenID Connect','HTTP caching','ETag','Content Security Policy','Subresource Integrity'],
  backend:['REST','idempotency','pagination','rate limiting','authentication','authorization','RBAC','ABAC','sessions','JWT','webhooks','queues','workers','connection pooling','transactions','dead-letter queue','backpressure','circuit breaker','distributed tracing'],
  databases:['B-tree','LSM-tree','indexes','query planner','query optimizer','execution plan','ACID','WAL','MVCC','locks','deadlocks','isolation levels','replication','partitioning','sharding','backup','point-in-time recovery','schema migration'],
  security:['threat modeling','least privilege','defense in depth','zero trust','input validation','output encoding','parameterized queries','CSRF','XSS','SSRF','SQL injection','command injection','path traversal','prototype pollution','supply-chain security','secret management','key rotation','secure headers'],
  testing:['unit testing','integration testing','end-to-end testing','contract testing','smoke testing','regression testing','load testing','stress testing','soak testing','chaos testing','snapshot testing','mocking','stubbing','test doubles','coverage','mutation testing','property-based testing','fuzz testing'],
  debugging:['reproduction','minimal reproduction','binary search over commits','git bisect','stack trace','breakpoint','watch expression','network trace','request correlation','source map','runtime version probe','dependency graph','cache invalidation','service worker inspection','feature flag inspection','race detection','memory profiling','CPU profiling'],
  architecture:['modular monolith','microservices','hexagonal architecture','ports and adapters','clean architecture','event-driven architecture','CQRS','event sourcing','saga','outbox','anti-corruption layer','strangler pattern','bulkhead','cell-based architecture','zero-downtime deployment','blue-green deployment','canary deployment'],
  engineering:['semantic versioning','dependency pinning','lockfiles','reproducible builds','artifact integrity','content hashing','source maps','CI gates','static analysis','linting','formatting','code review','documentation','migration strategy','rollback strategy','observability','SLO','SLI','SLA','incident response','postmortem']
};

const PROGRAMMING_REASONING_RULES=[
 'اول مسئله را دقیق تعریف کن و معیار موفقیت را مشخص کن',
 'فرضیات، ورودی‌ها، خروجی‌ها و محدودیت‌ها را جدا کن',
 'قبل از تغییر کد، خطا را قابل تکرار و حداقل‌سازی کن',
 'نسخه واقعی کدی که اجرا شده را با build marker، URL، commit و content hash تطبیق بده',
 'در خطاهای مرورگر Cache، Service Worker، dynamic import و query-string versioning را جداگانه بررسی کن',
 'در خطاهای شبکه status، content-type، redirect، CORS، timeout و cache را ثبت کن',
 'در خطاهای همزمانی race condition، ordering، lock و atomicity را بررسی کن',
 'در خطاهای داده consistency، transaction، isolation و idempotency را بررسی کن',
 'هر اصلاح باید کوچک، قابل اندازه‌گیری و قابل rollback باشد',
 'بعد از اصلاح، همان مسیر شکست را دوباره اجرا و نتیجه را با نسخه قبل مقایسه کن',
 'اگر شواهد کافی نیست، علت را حدس قطعی اعلام نکن؛ evidence جمع کن',
 'راه‌حل را همراه با دلیل، مراحل اجرا، تست و معیار پذیرش ارائه کن'
];

function deepProgrammingKnowledge(query=''){
 const q=norm(query);
 const matched={};
 for(const [area,items] of Object.entries(PROGRAMMING_DEEP_KNOWLEDGE)){
   const hits=items.filter(x=>q.includes(norm(x))||norm(x).split(' ').some(w=>w.length>3&&q.includes(w))).slice(0,20);
   if(hits.length)matched[area]=hits;
 }
 return {query,matched,reasoningRules:PROGRAMMING_REASONING_RULES,areas:Object.keys(PROGRAMMING_DEEP_KNOWLEDGE)};
}


const CODING_SKILLS={
  fundamentals:['problem decomposition','requirements analysis','pseudocode','flowcharts','control flow','functions','modules','data types','error handling','input validation','output formatting','complexity analysis','recursion','iteration','state management'],
  code_quality:['clean code','readability','naming','cohesion','coupling','refactoring','DRY','KISS','YAGNI','SOLID','code smells','technical debt','API design','documentation','comments','style guides'],
  algorithms:['searching','sorting','hashing','trees','graphs','dynamic programming','greedy algorithms','backtracking','string algorithms','geometry algorithms','randomized algorithms','approximation algorithms','complexity optimization'],
  languages:['C','C++','C#','Java','Kotlin','Swift','Objective-C','Go','Rust','Python','Ruby','PHP','JavaScript','TypeScript','Dart','Scala','Haskell','Elixir','Erlang','Lua','Perl','R','Julia','Fortran','COBOL','Ada','Pascal','Prolog','SQL','Bash','PowerShell','Solidity','Zig','Nim','OCaml','F#','Groovy','VHDL','Verilog','CUDA','WebAssembly','Assembly'],
  frontend:['HTML','CSS','JavaScript','TypeScript','DOM','CSS architecture','responsive design','accessibility','internationalization','localization','state management','component architecture','React','Vue','Angular','Svelte','Web Components','performance optimization','browser APIs'],
  backend:['HTTP','REST','GraphQL','gRPC','WebSocket','Webhooks','API gateways','authentication','authorization','sessions','caching','queues','workers','background jobs','file processing','streaming','rate limiting','pagination','validation','service design'],
  databases:['SQL','schema design','normalization','denormalization','indexes','query optimization','transactions','ACID','MVCC','replication','partitioning','sharding','migrations','backup','recovery','NoSQL','key-value','document','graph databases','data warehousing'],
  systems:['operating systems','processes','threads','IPC','syscalls','memory management','virtual memory','file systems','network programming','concurrency','parallelism','atomics','locks','schedulers','CPU architecture','cache locality','SIMD','embedded programming','real-time systems'],
  devops:['Git','branching','merging','rebase','cherry-pick','bisect','CI/CD','Docker','Kubernetes','Linux','shell scripting','reverse proxy','DNS','TLS','load balancing','infrastructure as code','deployment','blue-green deployment','canary deployment','rollback','monitoring'],
  testing:['unit testing','integration testing','end-to-end testing','system testing','contract testing','regression testing','smoke testing','load testing','stress testing','soak testing','fuzzing','mutation testing','property-based testing','test doubles','coverage','test automation'],
  debugging:['reproduction','logging','stack traces','breakpoints','profiling','memory profiling','CPU profiling','network inspection','source maps','dependency tracing','binary search','git bisect','minimal reproduction','runtime instrumentation','cache debugging','service worker debugging','race detection','deadlock analysis'],
  security:['secure coding','threat modeling','least privilege','input validation','output encoding','XSS','CSRF','SSRF','SQL injection','command injection','path traversal','authentication security','authorization security','cryptography','key management','secret management','dependency security','supply-chain security','security testing'],
  architecture:['modular design','layered architecture','MVC','MVVM','clean architecture','hexagonal architecture','domain-driven design','microservices','modular monolith','event-driven architecture','CQRS','event sourcing','saga','outbox','distributed systems','fault tolerance','high availability'],
  ai:['machine learning','deep learning','neural networks','NLP','computer vision','speech processing','LLM applications','RAG','embeddings','vector search','model evaluation','prompt engineering','inference optimization','MLOps','data pipelines'],
  tools:['GitHub','GitHub Actions','npm','pnpm','yarn','pip','Poetry','Cargo','Maven','Gradle','CMake','Make','GCC','Clang','MSVC','GDB','LLDB','Valgrind','Chrome DevTools','VS Code','Docker CLI','kubectl'],
  engineering:['code review','design review','architecture review','dependency management','semantic versioning','reproducible builds','artifact integrity','observability','SLO','SLI','incident response','postmortems','performance engineering','capacity planning','disaster recovery','migration planning','rollback planning'],
  professional:['reading unfamiliar code','understanding legacy systems','API integration','SDK integration','library selection','technical research','documentation research','writing technical specifications','estimating work','risk analysis','trade-off analysis','pair programming','mentoring','knowledge transfer']
};
const CODING_SKILL_METHODS=[
'تحلیل مسئله و تبدیل نیازمندی به طراحی قابل اجرا',
'انتخاب الگوریتم، ساختمان داده و معماری مناسب',
'نوشتن کد از صفر و تکمیل کد ناقص',
'خواندن و فهمیدن کدهای ناشناخته و قدیمی',
'دیباگ مرحله‌به‌مرحله و پیدا کردن علت ریشه‌ای',
'تست، بازتولید خطا و ساخت حداقل نمونه قابل تکرار',
'Refactor بدون تغییر رفتار مورد انتظار',
'بهینه‌سازی زمان، حافظه، شبکه و I/O',
'طراحی API و قرارداد بین اجزا',
'بررسی امنیت و آسیب‌پذیری قبل از انتشار',
'کار با Git و بازگردانی امن تغییرات',
'طراحی CI/CD و استقرار قابل rollback',
'مستندسازی تصمیمات و روش تعمیر',
'اعتبارسنجی نتیجه با تست و شواهد، نه حدس'
];
function codingSkills(query=''){
 const q=norm(query); const matched={};
 for(const [area,items] of Object.entries(CODING_SKILLS)){
   const h=items.filter(x=>q.includes(norm(x))||norm(x).split(' ').some(w=>w.length>3&&q.includes(w)));
   if(h.length)matched[area]=h.slice(0,30);
 }
 return {query,skillAreas:Object.keys(CODING_SKILLS),matched,methods:CODING_SKILL_METHODS};
}

export const shaynKnowledgeCore={version:'1.6.0',sources:SOURCES,programmingSciences:PROGRAMMING_SCIENCES,languages:LANGUAGES,computerScienceTopics:TOPICS,advancedPatterns:ADVANCED_PATTERNS,engineeringChecklist:ENGINEERING_CHECKLIST,failureModes:FAILURE_MODES,deepProgrammingKnowledge,programmingDeepKnowledge:PROGRAMMING_DEEP_KNOWLEDGE,programmingReasoningRules:PROGRAMMING_REASONING_RULES,codingSkills:CODING_SKILLS,codingSkillMethods:CODING_SKILL_METHODS,codingSkillsSearch:codingSkills,analyzeProgrammingProblem,rank,retrieve,search:retrieve,bookCatalog:{programming:'https://github.com/EbookFoundation/free-programming-books',subjects:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-subjects.md',languages:'https://github.com/EbookFoundation/free-programming-books/blob/main/books/free-programming-books-langs.md',openDocuments:'https://github.com/44bits/awesome-opensource-documents',freeTechBooks:'https://freetechbooks.org/'},status(){return{ready:true,sourceCount:SOURCES.length,liveRetrieval:true,bookCatalogReady:true,programmingSciencesReady:true,programmingScienceCount:PROGRAMMING_SCIENCES.length,languageCount:LANGUAGES.length,computerScienceTopicCount:TOPICS.length,advancedPatternCount:ADVANCED_PATTERNS.length,failureModeCount:FAILURE_MODES.length,deepKnowledgeAreas:Object.keys(PROGRAMMING_DEEP_KNOWLEDGE).length,deepKnowledgeItemCount:Object.values(PROGRAMMING_DEEP_KNOWLEDGE).reduce((n,x)=>n+x.length,0),codingSkillAreaCount:Object.keys(CODING_SKILLS).length,codingSkillCount:Object.values(CODING_SKILLS).reduce((n,x)=>n+x.length,0),reasoningRuleCount:PROGRAMMING_REASONING_RULES.length,engineeringChecks:ENGINEERING_CHECKLIST.length,programmingBookIndex:'Ebook Foundation',policy:'public-or-authorized sources; copyrighted books are referenced, not copied'};}};
if(typeof window!=='undefined')window.ShaynKnowledgeCore=shaynKnowledgeCore;