// Shayn Knowledge 98 Core v285
// Knowledge quality = breadth + retrieval + provenance + freshness + verification.
// This is a retrieval/grounding layer, not a claim that proprietary model training data was copied.

const clean=v=>String(v??'').normalize('NFKC').trim();
const SOURCE_TIERS=[
 {tier:1,label:'official',patterns:/.gov$|.gov/|who.int|un.org|worldbank.org|imf.org|nasa.gov|noaa.gov|ietf.org|w3.org|ecma-international.org|openai.com|deepmind.google|anthropic.com|ai.meta.com|mistral.ai|qwenlm.ai|deepseek.com|z.ai|cohere.com|microsoft.com|aws.amazon.com/i},
 {tier:2,label:'primary-research',patterns:/arxiv.org|pubmed.ncbi.nlm.nih.gov|europepmc.org|crossref.org|openalex.org/i},
 {tier:3,label:'reference',patterns:/wikipedia.org|wikidata.org|britannica.com/i}
];
const DOMAINS=[
 'math','statistics','physics','chemistry','biology','medicine','computer-science','software','web','networking',
 'cybersecurity','ai-ml','robotics','electronics','mechanics','automotive','marine','energy','materials','manufacturing',
 'earth-science','climate','astronomy','geography','history','philosophy','economics','finance','law','languages',
 'education','communication','research-methods','data-science','privacy','safety','engineering','agriculture','construction'
];
const KNOWLEDGE_RULES=[
 ['identity','هر ادعا باید به موضوع، نسخه یا شرایط کاربرد مشخص باشد.'],
 ['provenance','دانش مهم بدون منشأ یا سطح اعتماد نباید هم‌سطح دانش تاییدشده تلقی شود.'],
 ['freshness','اطلاعات متغیر باید با تاریخ بازیابی و منبع فعلی همراه باشد.'],
 ['conflict','در تعارض منابع، منبع معتبرتر، جدیدتر و دقیق‌تر را با ذکر شرایط انتخاب کن.'],
 ['grounding','پاسخ مستند نباید از شواهد بازیابی‌شده فراتر برود مگر اینکه بخش استنباطی صریح باشد.'],
 ['uncertainty','وقتی شواهد ناکافی یا متناقض‌اند، اطمینان را کاهش بده.'],
 ['coverage','برای پرسش چندبخشی، همه بخش‌ها را جدا شناسایی و پوشش بده.'],
 ['dedup','نسخه‌های تکراری یک واقعیت را ادغام کن و نسخه/تاریخ را حفظ کن.'],
 ['units','عدد بدون واحد یا مقیاس مناسب ناقص است.'],
 ['causality','همبستگی به‌تنهایی اثبات علت نیست.'],
 ['counterexample','یک مثال نقض می‌تواند یک ادعای بیش‌ازحد عمومی را اصلاح کند.'],
 ['calibration','اعتماد پاسخ باید با کیفیت شواهد و سختی سؤال متناسب باشد.'],
 ['synthesis','ترکیب چند منبع باید تفاوت تعریف‌ها، مقیاس‌ها و زمان‌ها را حفظ کند.'],
 ['copyright','از جمع‌آوری انبوه متن دارای حق نشر به‌عنوان حافظه خام خودداری کن؛ واقعیت‌های ضروری و ارجاع را نگه دار.'],
 ['privacy','کلیدها، رمزها، داده خصوصی و اطلاعات حساس نباید وارد دانش عمومی شوند.']
];
function sourceTier(url){
 const u=clean(url);
 return SOURCE_TIERS.find(x=>x.patterns.test(u))?.tier||4;
}
function rankSources(sources=[]){
 return [...sources].sort((a,b)=>{
   const ta=sourceTier(a?.url||a?.source||''),tb=sourceTier(b?.url||b?.source||'');
   if(ta!==tb)return ta-tb;
   return Number(b?.timestamp||0)-Number(a?.timestamp||0);
 });
}
function coverage(query,found=[]){
 const q=clean(query).toLowerCase();
 const hits=DOMAINS.filter(d=>q.includes(d)||q.includes(d.replace(/-/g,' ')));
 return {domains:hits.length?hits:['general'],resultCount:Array.isArray(found)?found.length:0};
}
export const shayn98KnowledgeCore={
 version:285,target:98,domains:DOMAINS,rules:KNOWLEDGE_RULES,
 sourceTier,rankSources,coverage,
 buildKnowledgePolicy(query,sources=[]){
   const ranked=rankSources(sources);
   return {
     target:98,
     query:clean(query),
     sourceCount:ranked.length,
     topSources:ranked.slice(0,8),
     coverage:coverage(query,ranked),
     rules:KNOWLEDGE_RULES.map(x=>x[1])
   };
 },
 status(){return {version:285,target:98,domainCount:DOMAINS.length,ruleCount:KNOWLEDGE_RULES.length,measured:false};}
};
if(typeof window!=='undefined')window.shayn98KnowledgeCore=shayn98KnowledgeCore;
