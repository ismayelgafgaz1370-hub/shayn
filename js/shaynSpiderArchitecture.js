// Shayn Functional Spider Architecture v1
// Architecture is defined by duties and runtime roles, not by arbitrary file names.
// User -> interface gateway -> main Shayn core.
// The independent search/browser core is a separate spider and is NOT the main core.

const clean = v => String(v ?? '').trim();

const MODULE_PLACEMENT = Object.freeze({
  interface: [
    { path: 'js/interfaceInputCore.js', role: 'فهم ورودی، نرمال‌سازی، تشخیص نیت و ساخت دستور ساختاریافته' },
    { path: 'js/colloquialUnderstanding.js', role: 'فهم معنایی و محاوره‌ای، ارجاع، ابهام و زمینه' }
  ],
  main: [
    { path: 'js/shaynCore.js', role: 'درگاه هسته مرکزی و API اجرای معماری' },
    { path: 'js/shaynCoreServices.js', role: 'هسته اجرایی اصلی؛ تصمیم‌گیری، حافظه، قابلیت‌ها و پل runtime به جست‌وجوی مستقل' },
    { path: 'js/shaynCognitiveOrchestrator.js', role: 'شناخت، برنامه‌ریزی، بازیابی، شواهد و کنترل کیفیت' },
    { path: 'js/shaynReasoningCore.js', role: 'هسته مستقل استدلال؛ فقط تحت مالکیت هسته شماره یک' },
    { path: 'js/memoryManager.js', role: 'حافظه محلی — خارج از مدار runtime' },
    { path: 'js/shaynMemoryCores.js', role: 'حافظه محلی — خارج از مدار runtime' },
    { path: 'js/longTermMemory.js', role: 'حافظه بلندمدت — خارج از مدار runtime' },
    { path: 'js/learningEngine.js', role: 'یادگیری و اصلاح از بازخورد' },
    { path: 'js/shaynKnowledgeRetrievalCore.js', role: 'بازیابی دانش برای هسته اصلی' },
    { path: 'js/shaynUniversalKnowledgeCore.js', role: 'سیاست و پوشش دانش چندحوزه‌ای' },
    { path: 'js/shaynLocalImageCore.js', role: 'تولید تصویر محلی' },
    { path: 'js/capabilityRegistry.js', role: 'ثبت قابلیت‌ها و وضعیت آن‌ها' },
    { path: 'js/shaynCoreServices.js', role: 'خدمات اجرایی، مجوز، تأیید، پایش، امنیت و مسیرهای قابلیت' }
  ],
  search: [
    { path: 'js/shaynIndependentSearchCore.js', role: 'عنکبوت مستقل جست‌وجو، منابع، خزنده، ایندکس، رتبه‌بندی، شواهد و حافظه جست‌وجو' }
  ]
});

const SYSTEMS = Object.freeze({
  interface: {
    id: 'user-interface-gateway',
    label: 'درگاه فهم و گفت‌وگو',
    role: 'فهم گفتار کاربر، نرمال‌سازی، تشخیص نیت و تبدیل درخواست به دستور ساختاریافته؛ تبدیل پاسخ هسته اصلی به گفت‌وگوی قابل‌فهم.'
  },
  main: {
    id: 'shayn-main-core',
    label: 'هسته اصلی شاین',
    coreNumber: 1,
    role: 'مرکز تصمیم‌گیری، هماهنگی، برنامه‌ریزی، استدلال، استفاده از حافظه، انتخاب قابلیت و کنترل اجرای پاسخ.'
  },
  search: {
    id: 'independent-search-core',
    label: 'هسته جست‌وجوی مستقل',
    coreNumber: 2,
    role: 'موتور مستقل وب: کشف منبع، جست‌وجوی موازی، خزیدن، ایندکس، رتبه‌بندی، حذف تکرار، ارزیابی شواهد و حافظه جست‌وجو.'
  }
});

const MAIN_LAYOUT_RINGS = Object.freeze({
  core: ['shayn-core'],
  cognitive: ['reasoning-98','knowledge-98','memory','learning','planning','verification'],
  intelligence: ['knowledge-retrieval','ai-ecosystem','global-knowledge','archive-memory'],
  capabilities: ['web','news','vision','image-generation','files','documents','voice','translation','coding','tools'],
  external: ['live-data','cloud-models','approved-agents','services']
});

const MAIN_LAYOUT_NODES = Object.freeze([
 {id:'shayn-main-core',label:'هسته اصلی شاین',ring:'core',kind:'core',role:'مرکز تصمیم‌گیری و هماهنگی'},
 {id:'reasoning-98',label:'استدلال ۹۸',ring:'cognitive',kind:'cognitive',role:'تحلیل، مقایسه، علیت، مثال نقض و راستی‌آزمایی'},
 {id:'knowledge-98',label:'دانش ۹۸',ring:'cognitive',kind:'cognitive',role:'اعتبار، تازگی، پوشش و provenance'},
 {id:'memory',label:'حافظه',ring:'cognitive',kind:'memory',role:'حافظه گفتگو و دانش'},
 {id:'learning',label:'یادگیری',ring:'cognitive',kind:'learning',role:'اصلاح و یادگیری از بازخورد'},
 {id:'planning',label:'برنامه‌ریزی',ring:'cognitive',kind:'cognitive',role:'شکستن هدف به زیرمسئله'},
 {id:'verification',label:'کنترل کیفیت',ring:'cognitive',kind:'cognitive',role:'بررسی پاسخ پیش از تحویل'},
 {id:'knowledge-retrieval',label:'بازیابی دانش',ring:'intelligence',kind:'retrieval',role:'بازیابی و rerank'},
 {id:'ai-ecosystem',label:'دانش مدل‌های AI',ring:'intelligence',kind:'knowledge',role:'مستندات و مدل‌کارت‌های عمومی'},
 {id:'global-knowledge',label:'دانش جهانی',ring:'intelligence',kind:'knowledge',role:'منابع عمومی معتبر'},
 {id:'archive-memory',label:'حافظه آرشیوی',ring:'intelligence',kind:'memory',role:'حافظه حجیم و شاردشده'},
 {id:'web',label:'وب',ring:'capabilities',kind:'tool',role:'جستجوی اینترنت'},
 {id:'news',label:'اخبار',ring:'capabilities',kind:'tool',role:'اطلاعات زمان‌مند'},
 {id:'vision',label:'بینایی',ring:'capabilities',kind:'modality',role:'درک تصویر'},
 {id:'image-generation',label:'تولید تصویر',ring:'capabilities',kind:'modality',role:'تولید تصویر'},
 {id:'files',label:'فایل',ring:'capabilities',kind:'tool',role:'تحلیل فایل'},
 {id:'documents',label:'اسناد',ring:'capabilities',kind:'tool',role:'PDF/Word/Excel/PowerPoint'},
 {id:'voice',label:'صوت',ring:'capabilities',kind:'modality',role:'STT/TTS/تماس'},
 {id:'translation',label:'ترجمه',ring:'capabilities',kind:'capability',role:'ترجمه چندزبانه'},
 {id:'coding',label:'کدنویسی',ring:'capabilities',kind:'capability',role:'تحلیل و تولید کد'},
 {id:'tools',label:'ابزارها',ring:'capabilities',kind:'tool',role:'اجرای عملیات واقعی'},
 {id:'live-data',label:'داده زنده',ring:'external',kind:'external',role:'منابع جاری'},
 {id:'cloud-models',label:'مدل‌های ابری',ring:'external',kind:'external',role:'مسیر کمکی مدل‌ها'},
 {id:'approved-agents',label:'Agentهای مجاز',ring:'external',kind:'external',role:'ایزوله و تحت کنترل هسته'},
 {id:'services',label:'سرویس‌ها',ring:'external',kind:'external',role:'API و خدمات خارجی'}
]);

const MAIN_LAYOUT_LINKS = Object.freeze([
 ['shayn-main-core','reasoning-98'],['shayn-main-core','knowledge-98'],['shayn-main-core','memory'],['shayn-main-core','learning'],
 ['shayn-main-core','planning'],['shayn-main-core','verification'],
 ['knowledge-98','knowledge-retrieval'],
 ['knowledge-98','global-knowledge'],['memory','archive-memory'],['learning','memory'],
 ['knowledge-retrieval','global-knowledge'],['knowledge-retrieval','ai-ecosystem'],
 ['archive-memory','global-knowledge'],['archive-memory','ai-ecosystem'],
 ['shayn-main-core','web'],['shayn-main-core','news'],['shayn-main-core','vision'],['shayn-main-core','image-generation'],
 ['shayn-main-core','files'],['shayn-main-core','documents'],['shayn-main-core','voice'],['shayn-main-core','translation'],
 ['shayn-main-core','coding'],['shayn-main-core','tools'],
 ['web','live-data'],['news','live-data'],['tools','services'],['tools','cloud-models'],
 ['shayn-main-core','cloud-models'],['shayn-main-core','approved-agents']
]);

const MAIN_SPIDER = Object.freeze({
  center: 'shayn-main-core',
  rings: MAIN_LAYOUT_RINGS,
  nodes: MAIN_LAYOUT_NODES,
  links: MAIN_LAYOUT_LINKS,
  spokes: MAIN_LAYOUT_NODES.filter(n => n.id !== 'shayn-main-core'),
  edges: MAIN_LAYOUT_LINKS
});

const SEARCH_SPIDER = Object.freeze({
  center: 'independent-search-core',
  spokes: [
    { id: 'sources', label: 'شبکه منابع', role: 'منابع عمومی زنده و تخصصی.' },
    { id: 'parallel', label: 'جست‌وجوی موازی', role: 'اجرای هم‌زمان درخواست‌ها با محدودیت تطبیقی.' },
    { id: 'crawler', label: 'خزنده', role: 'دریافت و کشف صفحات در صورت نیاز.' },
    { id: 'frontier', label: 'صف خزنده', role: 'اولویت‌بندی و زمان‌بندی نشانی‌های قابل خزیدن.' },
    { id: 'index', label: 'ایندکس', role: 'ذخیره و بازیابی اسناد و واژه‌ها.' },
    { id: 'ranking', label: 'رتبه‌بندی', role: 'BM25 و ترکیب ارتباط، اعتبار و تازگی.' },
    { id: 'dedupe', label: 'حذف تکرار', role: 'حذف URL و محتوای تکراری.' },
    { id: 'health', label: 'سلامت منابع', role: 'اندازه‌گیری موفقیت، خطا و latency منابع.' },
    { id: 'evidence', label: 'ارزیابی شواهد', role: 'سنجش اعتبار، تناقض و کیفیت شواهد.' },
    { id: 'memory-docs', label: 'حافظه اسناد', role: 'حافظه پایدار ایندکس اسناد.' },
    { id: 'memory-cache', label: 'حافظه کش جست‌وجو', role: 'کش نتایج و پاسخ‌های جست‌وجویی.' },
    { id: 'memory-health', label: 'حافظه سلامت منابع', role: 'حفظ وضعیت منابع برای انتخاب بهتر.' },
    { id: 'memory-frontier', label: 'حافظه صف خزنده', role: 'حفظ frontier خزنده.' },
    { id: 'memory-meta', label: 'حافظه فراداده خزش', role: 'ثبت فراداده و سابقه خزش.' }
  ],
  edges: [
    ['independent-search-core','sources'],
    ['independent-search-core','parallel'],
    ['independent-search-core','crawler'],
    ['independent-search-core','frontier'],
    ['independent-search-core','index'],
    ['independent-search-core','ranking'],
    ['independent-search-core','dedupe'],
    ['independent-search-core','health'],
    ['independent-search-core','evidence'],
    ['independent-search-core','memory-docs'],
    ['independent-search-core','memory-cache'],
    ['independent-search-core','memory-health'],
    ['independent-search-core','memory-frontier'],
    ['independent-search-core','memory-meta']
  ]
});

const SYSTEM_LINKS = Object.freeze([
  ['user','user-interface-gateway'],
  ['user-interface-gateway','shayn-main-core'],
  ['shayn-main-core','independent-search-core'],
  ['independent-search-core','shayn-main-core'],
  ['shayn-main-core','user-interface-gateway'],
  ['user-interface-gateway','user']
]);

export const shaynSpiderArchitecture = {
  id: 'shayn-functional-spider-architecture',
  version: 5,
  center: SYSTEMS.main.id,
  userGateway: SYSTEMS.interface.id,
  independentSearchCore: SYSTEMS.search.id,
  systems: SYSTEMS,
  modulePlacement: MODULE_PLACEMENT,
  mainSpider: MAIN_SPIDER,
  searchSpider: SEARCH_SPIDER,
  systemLinks: SYSTEM_LINKS,
  runtimeWiring: Object.freeze({
    inputGateway: 'interfaceInputCore + colloquialUnderstanding',
    mainRuntime: 'shaynCoreServices.ShaynCore',
    searchBridge: 'shaynCoreServices -> shaynIndependentSearchCore',
    searchReturn: 'shaynIndependentSearchCore -> shaynCoreServices',
    outputGateway: 'colloquialUnderstanding.translateFromCore',
    reasoningRoute: 'shaynCore -> shaynReasoningCore (owner: Core #1 only)',
    reasoningMemoryIsolation: 'shaynReasoningCore has no direct memory dependency or memory link',
    localMemoryCircuit: 'disabled',
    agentsIncluded: false
  }),
  getMainNode(id) {
    const key = clean(id);
    if (key === MAIN_SPIDER.center) return { id: MAIN_SPIDER.center, ...SYSTEMS.main };
    return MAIN_SPIDER.spokes.find(x => x.id === key) || null;
  },
  getSearchNode(id) {
    const key = clean(id);
    if (key === SEARCH_SPIDER.center) return { id: SEARCH_SPIDER.center, ...SYSTEMS.search };
    return SEARCH_SPIDER.spokes.find(x => x.id === key) || null;
  },
  status() {
    return {
      version: this.version,
      mainCenter: this.center,
      userGateway: this.userGateway,
      independentSearchCore: this.independentSearchCore,
      mainSpiderSpokes: MAIN_SPIDER.spokes.length,
      mainSpiderEdges: MAIN_SPIDER.edges.length,
      searchSpiderSpokes: SEARCH_SPIDER.spokes.length,
      searchSpiderEdges: SEARCH_SPIDER.edges.length,
      systemLinks: SYSTEM_LINKS.length,
      separateSearchSpider: true,
      mainCoreIsSearchCore: false,
      userGatewayOnly: true,
      agentsIncluded: false,
      modulePlacement: MODULE_PLACEMENT,
      runtimeWiring: this.runtimeWiring
    };
  }
};

if (typeof window !== 'undefined') window.shaynSpiderArchitecture = shaynSpiderArchitecture;
