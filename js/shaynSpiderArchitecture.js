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
    { path: 'js/shaynLocalChatCore.js', role: 'هسته مرکزی مولد و مکالمه؛ اجرای مستقل مدل زبانی Qwen' },
    { path: 'js/shaynCore.js', role: 'درگاه هسته مرکزی و API اجرای معماری' },
    { path: 'js/shaynCoreServices.js', role: 'هسته اجرایی اصلی؛ تصمیم‌گیری، حافظه، قابلیت‌ها و پل runtime به جست‌وجوی مستقل' },
    { path: 'js/shaynCognitiveOrchestrator.js', role: 'هسته شناخت و برنامه‌ریزی؛ ساخت طرح و راهنمای استدلال برای هسته مرکزی گفت‌وگو' },
    { path: 'js/memoryManager.js', role: 'زیرساخت حافظه پایدار' },
    { path: 'js/shaynMemoryCores.js', role: 'تفکیک حافظه گفتگو، دانش و یادگیری' },
    { path: 'js/longTermMemory.js', role: 'حافظه بلندمدت' },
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
    role: 'مرکز تصمیم‌گیری، هماهنگی، برنامه‌ریزی، استدلال، استفاده از حافظه، انتخاب قابلیت و کنترل اجرای پاسخ.'
  },
  search: {
    id: 'independent-search-core',
    label: 'هسته جست‌وجوی مستقل',
    role: 'موتور مستقل وب: کشف منبع، جست‌وجوی موازی، خزیدن، ایندکس، رتبه‌بندی، حذف تکرار، ارزیابی شواهد و حافظه جست‌وجو.'
  }
});

const MAIN_SPIDER = Object.freeze({
  center: 'shayn-main-core',
  spokes: [
    { id: 'understanding', label: 'درک و نیت', role: 'تحلیل معنایی، حل ارجاع و ابهام و تبدیل درخواست به هدف اجرایی.' },
    { id: 'reasoning', label: 'استدلال', role: 'تحلیل، مقایسه، علیت، مثال نقض و استنتاج.' },
    { id: 'planning', label: 'برنامه‌ریزی و هماهنگی', role: 'شکستن هدف، ترتیب مراحل و انتخاب مسیر اجرای قابلیت‌ها.' },
    { id: 'memory', label: 'حافظه', role: 'حافظه کوتاه‌مدت، بلندمدت، آرشیوی و بازیابی زمینه.' },
    { id: 'learning', label: 'یادگیری', role: 'یادگیری از بازخورد و اصلاح رفتار و مسیر پاسخ.' },
    { id: 'knowledge', label: 'دانش و بازیابی', role: 'دانش عمومی، بازیابی چندمنبعی، provenance، تازگی و ترکیب دانش.' },
    { id: 'verification', label: 'راستی‌آزمایی و کنترل کیفیت', role: 'کنترل شواهد، تناقض، عدم‌قطعیت و کیفیت پاسخ پیش از تحویل.' },
    { id: 'search-bridge', label: 'درگاه جست‌وجوی مستقل', role: 'ارسال درخواست جست‌وجو به هسته مستقل و دریافت نتیجه برای استفاده در استدلال.' },
    { id: 'vision', label: 'بینایی', role: 'درک و تحلیل تصویر و رسانه تصویری.' },
    { id: 'image-generation', label: 'ساخت تصویر', role: 'تولید تصویر بر اساس درخواست ساختاریافته.' },
    { id: 'files-documents', label: 'فایل و اسناد', role: 'خواندن، تحلیل و استخراج از فایل‌ها و اسناد.' },
    { id: 'voice', label: 'صوت و گفتار', role: 'دریافت و تولید گفتار و مدیریت مکالمه صوتی.' },
    { id: 'translation', label: 'ترجمه', role: 'ترجمه بین زبان‌ها در سطح قابلیت؛ جدا از درگاه فهم کاربر.' },
    { id: 'coding', label: 'کدنویسی', role: 'تحلیل، تولید و اصلاح کد.' },
    { id: 'tools-actions', label: 'ابزار و اجرای عملیات', role: 'اجرای عملیات واقعی از مسیر ابزارهای مجاز.' },
    { id: 'operations-control', label: 'کنترل و ایمنی', role: 'مجوزها، تأیید کاربر، صف منابع، پایش فعالیت، محدودیت و توقف اضطراری.' }
  ],
  edges: [
    ['shayn-main-core','understanding'],
    ['shayn-main-core','reasoning'],
    ['shayn-main-core','planning'],
    ['shayn-main-core','memory'],
    ['shayn-main-core','learning'],
    ['shayn-main-core','knowledge'],
    ['shayn-main-core','verification'],
    ['shayn-main-core','search-bridge'],
    ['shayn-main-core','vision'],
    ['shayn-main-core','image-generation'],
    ['shayn-main-core','files-documents'],
    ['shayn-main-core','voice'],
    ['shayn-main-core','translation'],
    ['shayn-main-core','coding'],
    ['shayn-main-core','tools-actions'],
    ['shayn-main-core','operations-control'],
    ['understanding','reasoning'],
    ['understanding','planning'],
    ['memory','reasoning'],
    ['memory','knowledge'],
    ['learning','memory'],
    ['knowledge','reasoning'],
    ['knowledge','verification'],
    ['reasoning','verification'],
    ['planning','tools-actions'],
    ['operations-control','tools-actions']
  ]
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
    ['independent-search-core','index'],
    ['independent-search-core','ranking'],
    ['independent-search-core','dedupe'],
    ['independent-search-core','health'],
    ['independent-search-core','evidence'],
    ['crawler','frontier'],
    ['frontier','index'],
    ['index','ranking'],
    ['sources','ranking'],
    ['ranking','dedupe'],
    ['dedupe','evidence'],
    ['index','memory-docs'],
    ['independent-search-core','memory-cache'],
    ['health','memory-health'],
    ['frontier','memory-frontier'],
    ['crawler','memory-meta']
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
  version: 4,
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
    centralGenerativeCore: 'shaynLocalChatCore.generate',
    cognitiveBridge: 'shaynCognitiveOrchestrator.createPlan -> shaynLocalChatCore.generate',
    searchBridge: 'shaynCoreServices -> shaynIndependentSearchCore',
    searchReturn: 'shaynIndependentSearchCore -> shaynCoreServices',
    outputGateway: 'colloquialUnderstanding.translateFromCore',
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
