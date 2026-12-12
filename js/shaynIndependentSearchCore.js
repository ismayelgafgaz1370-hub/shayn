// Shayn Independent Search Core v2111
// Wide live-web federation without proprietary search API keys.
// Combines public web/search indexes, research/news/open-data sources,
// persistent local indexing, ranking, deduplication, and polite on-demand crawling.
// This does NOT claim a complete copy of the entire Internet: a global index requires
// distributed server infrastructure and continuous crawling.
// Hub-and-spoke search architecture: one coordinator, specialized retrieval and memory spokes.
const FAST_SEARCH_POLICY={cacheTtlMs:120000,maxParallel:10,parallelTools:10,adaptiveConcurrency:true,earlyStopOnStrongSource:true};
const SEARCH_RUNTIME_POLICY={maxSearchWorkers:10,maxCrawlerWorkers:6,maxCrawlerPages:200,maxCrawlerDepth:8,maxFrontierItems:2000,defaultHostDelayMs:700,slowNetworkHostDelayMs:1500};
const SEARCH_SPIDER_ARCHITECTURE={center:{id:'core',label:'هستهٔ مرکزی جست‌وجوی مستقل'},spokes:[{id:'sources',label:'شبکهٔ منابع زنده'},{id:'parallel',label:'زمان‌بند جست‌وجوی موازی'},{id:'crawler',label:'خزندهٔ وب'},{id:'frontier',label:'صف و زمان‌بند نشانی‌ها'},{id:'index',label:'ایندکس اسناد'},{id:'ranking',label:'رتبه‌بندی و BM25'},{id:'dedupe',label:'حذف نتایج تکراری'},{id:'health',label:'سلامت منابع'},{id:'evidence',label:'سنجش شواهد و تناقض‌ها'},{id:'memory-docs',label:'حافظهٔ اسناد'},{id:'memory-cache',label:'حافظهٔ کش جست‌وجو'},{id:'memory-health',label:'حافظهٔ سلامت منابع'},{id:'memory-frontier',label:'حافظهٔ صف خزنده'},{id:'memory-meta',label:'حافظهٔ فرادادهٔ خزش'}],edges:[['core','sources'],['core','parallel'],['core','crawler'],['core','index'],['core','ranking'],['core','dedupe'],['core','health'],['core','evidence'],['crawler','frontier'],['frontier','index'],['index','ranking'],['sources','ranking'],['ranking','dedupe'],['dedupe','evidence'],['index','memory-docs'],['core','memory-cache'],['health','memory-health'],['frontier','memory-frontier'],['crawler','memory-meta']]};
const SEARCH_RUNTIME={lastSearchConcurrency:0,lastSearchJobs:0,lastCrawlerConcurrency:0,lastCrawlerPages:0};
function runtimeNetworkProfile(){const nav=typeof navigator!=='undefined'?navigator:{},connection=nav.connection||nav.mozConnection||nav.webkitConnection||{},type=String(connection.effectiveType||'').toLowerCase();return {cores:Math.max(1,Number(nav.hardwareConcurrency)||4),saveData:!!connection.saveData,effectiveType:type,slow:/^(slow-2g|2g)$/.test(type)};}
function adaptiveWorkerLimit(jobCount,kind='search'){const p=runtimeNetworkProfile();let cap=Math.min(kind==='crawler'?SEARCH_RUNTIME_POLICY.maxCrawlerWorkers:SEARCH_RUNTIME_POLICY.maxSearchWorkers,p.cores*(kind==='crawler'?1:4));cap=Math.max(1,cap);if(p.saveData)cap=Math.min(cap,2);if(p.slow)cap=Math.min(cap,kind==='crawler'?1:3);return Math.max(1,Math.min(10000,cap,Math.max(1,Number(jobCount)||1)));}
async function runParallelSearchJobs(jobs,budgetMs=6500){
 const limit=adaptiveWorkerLimit(jobs.length,'search');
 SEARCH_RUNTIME.lastSearchConcurrency=limit;SEARCH_RUNTIME.lastSearchJobs=jobs.length;
 const settled=new Array(jobs.length).fill(null);let cursor=0;
 async function worker(){while(true){const i=cursor++;if(i>=jobs.length)return;const job=jobs[i];try{const value=await timedSource(job.name,job.fn);settled[i]={status:'fulfilled',value};}catch(reason){settled[i]={status:'rejected',reason};}}}
 const work=Promise.all(Array.from({length:limit},()=>worker()));
 let timer=null;const completed=await Promise.race([work,new Promise(resolve=>{timer=setTimeout(()=>resolve(false),budgetMs);})]);
 if(timer!==null)clearTimeout(timer);
 settled.timedOut=completed===false;
 return settled;
}
const DB_NAME='shayn-independent-search-v24', DB_VERSION=2, STORE='documents';
const RESULT_CACHE=new Map(), INVERTED_INDEX=new Map(), MAX_CACHE_ITEMS=120;
const SOURCE_HEALTH=new Map(), ROBOTS_CACHE=new Map(), SITEMAP_CACHE=new Map(), HOST_NEXT_ALLOWED=new Map();
const SOURCE_FAILURE_STREAK=new Map(), SOURCE_LATENCY=new Map(), TERM_DF=new Map(), DOMAIN_STATS=new Map(), DOMAIN_BLOCKS=new Set(), DOC_LENGTHS=[];
const PERSIAN_STEM_SUFFIXES=['های','ها','ترین','تر','هایی','ی','ان','ات'];
function stemToken(x){let t=String(x||'');for(const s of PERSIAN_STEM_SUFFIXES)if(t.length>s.length+2&&t.endsWith(s)){t=t.slice(0,-s.length);break;}return t}
const STOPWORDS=new Set(['the','and','for','with','that','this','from','are','was','were','have','has','had','about','what','when','where','which','how','why','از','به','در','با','برای','که','این','آن','را','و','یا','چه','چگونه','چرا','کدام']);
const clean=v=>String(v??'').normalize('NFKC').replace(/\s+/g,' ').trim();
function canonicalUrl(value){try{const u=new URL(String(value||''));u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||/^(fbclid|gclid|dclid|mc_cid|mc_eid|ref|ref_src)$/i.test(k))u.searchParams.delete(k);return u.toString().replace(/\/$/,'')}catch(_){return clean(value)}}
const tokens=s=>[...new Set(clean(s).toLocaleLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/\u0660/g,'0').replace(/\u0661/g,'1').replace(/\u0662/g,'2').replace(/\u0663/g,'3').replace(/\u0664/g,'4').replace(/\u0665/g,'5').replace(/\u0666/g,'6').replace(/\u0667/g,'7').replace(/\u0668/g,'8').replace(/\u0669/g,'9').split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>1&&!STOPWORDS.has(x)).map(stemToken).filter(x=>x.length>1))];

function openDb(){return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return resolve(null);const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const db=r.result;for(const [name,keyPath] of [[STORE,'id'],['queryCache','key'],['sourceHealth','source'],['frontier','key'],['crawlMeta','key']])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function putMemoryRecord(store,record){const db=await openDb();if(!db)return false;return new Promise(resolve=>{try{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(record);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{db.close();resolve(false)};}catch(_){try{db.close()}catch(__){}resolve(false)}});}
async function getMemoryRecord(store,key){const db=await openDb();if(!db)return null;return new Promise(resolve=>{try{const r=db.transaction(store,'readonly').objectStore(store).get(key);r.onsuccess=()=>{db.close();resolve(r.result||null)};r.onerror=()=>{db.close();resolve(null)}}catch(_){try{db.close()}catch(__){}resolve(null)}});}
async function getMemoryRecords(store,limit=1000){const db=await openDb();if(!db)return [];return new Promise(resolve=>{try{const r=db.transaction(store,'readonly').objectStore(store).getAll();r.onsuccess=()=>{db.close();resolve((r.result||[]).slice(0,limit))};r.onerror=()=>{db.close();resolve([])}}catch(_){try{db.close()}catch(__){}resolve([])}});}
async function deleteMemoryRecord(store,key){const db=await openDb();if(!db)return false;return new Promise(resolve=>{try{const tx=db.transaction(store,'readwrite');tx.objectStore(store).delete(key);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{db.close();resolve(false)}}catch(_){try{db.close()}catch(__){}resolve(false)}});}
let MEMORY_STATE_HYDRATED=false;
async function hydrateMemoryState(){if(MEMORY_STATE_HYDRATED)return;const rows=await getMemoryRecords('sourceHealth',300);for(const row of rows)if(row&&row.source)SOURCE_HEALTH.set(row.source,{success:Number(row.success)||0,failure:Number(row.failure)||0,latency:Number(row.latency)||0,last:Number(row.last)||0,lastCount:Number(row.lastCount)||0});MEMORY_STATE_HYDRATED=true;}
async function memoryStoreStatus(){const names=[STORE,'queryCache','sourceHealth','frontier','crawlMeta'];const counts={};for(const name of names)counts[name]=(await getMemoryRecords(name,100000)).length;return {persistent:typeof indexedDB!=='undefined',stores:counts,totalRecords:Object.values(counts).reduce((a,b)=>a+b,0),cores:['document-index','query-cache','source-health','crawler-frontier','crawl-metadata']};}
async function putDocs(rows){const db=await openDb();if(!db)return 0;return new Promise(resolve=>{try{const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE);for(const row of rows)if(row?.id)s.put(row);tx.oncomplete=()=>{db.close();resolve(rows.length)};tx.onerror=()=>{db.close();resolve(0)}}catch(_){try{db.close()}catch(_){}resolve(0)}});}
async function allDocs(limit=5000){const db=await openDb();if(!db)return [];return new Promise(resolve=>{try{const r=db.transaction(STORE,'readonly').objectStore(STORE).getAll();r.onsuccess=()=>{const out=(r.result||[]).sort((a,b)=>Number(b.crawledAt||0)-Number(a.crawledAt||0)).slice(0,limit);db.close();resolve(out)};r.onerror=()=>{db.close();resolve([])}}catch(_){try{db.close()}catch(_){}resolve([])}});}
async function requestJson(url,timeoutMs=7000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function requestText(url,timeoutMs=7000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{cache:'no-store',credentials:'omit',headers:{Accept:'text/html,text/plain,*/*'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.text()}finally{clearTimeout(t)}}
const PUBLIC_FETCH_GATEWAYS=[
  u=>'https://r.jina.ai/https://'+String(u).replace(/^https?:\/\//i,''),
  u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u)
];
async function requestTextPublic(url,timeoutMs=10000){
  try{return await requestText(url,Math.min(timeoutMs,9000))}catch(primary){
    const errors=[primary?.message||String(primary)];
    const attempts=PUBLIC_FETCH_GATEWAYS.map(make=>requestText(make(url),Math.min(timeoutMs,7000)));
    try{return await Promise.any(attempts)}catch(e){for(const item of (e?.errors||[]))errors.push(item?.message||String(item));}
    throw new Error('Direct fetch failed; public fetch gateways failed: '+errors.join(' | '));
  }
}
async function requestJsonPublic(url,timeoutMs=11000){
  try{return await requestJson(url,Math.min(timeoutMs,3500))}catch(primary){
    const errors=[primary?.message||String(primary)];
    const attempts=PUBLIC_FETCH_GATEWAYS.map(async make=>JSON.parse(await requestText(make(url),Math.min(timeoutMs,2500))));
    try{return await Promise.any(attempts)}catch(e){for(const item of (e?.errors||[]))errors.push(item?.message||String(item));}
    throw new Error('Direct JSON fetch failed; public fetch gateways failed: '+errors.join(' | '));
  }
}
function stripHtml(x){return clean(String(x).replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&'))}
function decodeNewsEntities(value){
 return String(value||'').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|rdquo|ldquo|ndash|mdash|hellip|euro|pound|copy|reg);/gi,(m,k)=>{
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',ndash:'–',mdash:'—',hellip:'…',euro:'€',pound:'£',copy:'©',reg:'®'};
  if(k[0]==='#'){const n=k[1]?.toLowerCase()==='x'?parseInt(k.slice(2),16):parseInt(k.slice(1),10);try{return Number.isFinite(n)&&n>0&&n<=0x10ffff?String.fromCodePoint(n):' '}catch(_){return ' '}}
  return named[k.toLowerCase()]||m;
 }).replace(/&#?[a-z0-9]+;/gi,' ');
}
function cleanNewsText(value){
 let s=decodeNewsEntities(stripHtml(String(value||'').replace(/<!\[CDATA\[|\]\]>/g,'')));
 s=s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/g,' ').replace(/\s+/g,' ').trim();
 s=s.replace(/^(?:read more|continue reading|click here|advertisement|تبلیغات|ادامه مطلب)[:：-]?\s*/i,'');
 if(/(?:Ã.|Â.|â€|ðŸ|ï¿½)/.test(s))return '';
 return s;
}
function cleanNewsSnippet(value,maxLength=320){
 const s=cleanNewsText(value).replace(/(?:read more|continue reading|subscribe now|sign up now).*$/i,'').trim();
 if(!s)return '';
 if(s.length<=maxLength)return s;
 const head=s.slice(0,maxLength+1);
 const boundary=Math.max(head.lastIndexOf('. '),head.lastIndexOf('؟ '),head.lastIndexOf('! '),head.lastIndexOf('؛ '),head.lastIndexOf('۔ '));
 if(boundary>=Math.floor(maxLength*0.45))return head.slice(0,boundary+1).trim();
 const cut=head.lastIndexOf(' ');
 return (head.slice(0,cut>0?cut:maxLength).trim().replace(/[,:;،؛—-]+$/,'')+'…');
}

function scoreResult(row,q){const qt=tokens(q),set=new Set(tokens([row.title,row.content,row.description].filter(Boolean).join(' ')));let score=qt.reduce((n,x)=>n+(set.has(x)?8:0),0);const title=clean(row.title).toLocaleLowerCase(),query=clean(q).toLocaleLowerCase();if(title===query)score+=45;if(title.includes(query)||query.includes(title))score+=20;score+=Number(row.authority||0);if(row.publishedAt){const age=Math.max(0,(Date.now()-new Date(row.publishedAt).getTime())/86400000);score+=Math.max(0,15-Math.min(15,age/30))}return score}
function dedupe(rows){const seen=new Set(),out=[],titleBuckets=new Map();for(const r of rows){const key=canonicalUrl(r.url)||clean(r.title).toLocaleLowerCase();if(!key||seen.has(key))continue;const tk=tokens(r.title||'').slice(0,12).join(' ');let duplicate=false;if(tk&&titleBuckets.has(tk)){const prev=titleBuckets.get(tk);const a=new Set(tokens(prev)),b=new Set(tokens(r.title||''));const inter=[...a].filter(x=>b.has(x)).length,union=new Set([...a,...b]).size;if(union&&inter/union>=0.82)duplicate=true;}if(duplicate)continue;seen.add(key);if(tk)titleBuckets.set(tk,r.title||'');out.push(r)}return out}

function rebuildTermDf(rows){TERM_DF.clear();DOC_LENGTHS.length=0;for(const r of rows){const body=tokens([r.description,r.content].filter(Boolean).join(' '));DOC_LENGTHS.push(body.length||1);const seen=new Set(tokens([r.title,r.description,r.content].filter(Boolean).join(' ')));for(const t of seen)TERM_DF.set(t,(TERM_DF.get(t)||0)+1);}}
function avgDocumentLength(){return DOC_LENGTHS.length?DOC_LENGTHS.reduce((a,b)=>a+b,0)/DOC_LENGTHS.length:160}
function bm25Score(row,q,corpusSize=1000){const qt=tokens(q),title=tokens(row.title||''),body=tokens([row.description,row.content].filter(Boolean).join(' '));const dl=body.length||1,k1=1.2,b=0.75,avgdl=avgDocumentLength();let s=0;for(const term of qt){const tf=body.filter(x=>x===term).length;if(!tf)continue;const df=TERM_DF.get(term)||0,idf=Math.log(1+(corpusSize-df+0.5)/(df+0.5));s+=idf*((tf*(k1+1))/(tf+k1*(1-b+b*dl/avgdl)));if(title.includes(term))s+=idf*3;}return s}
function extractPageMetadata(html,url){const get=(re)=>html.match(re)?.[1]?.trim()||'';const jsonld=String(html).match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i)?.[1]||'';let ld={};try{const parsed=JSON.parse(jsonld);ld=Array.isArray(parsed)?(parsed.find(x=>x&&typeof x==='object')||{}):parsed||{};}catch(_){};const canonical=canonicalUrl(get(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)||url);const author=ld.author?.name||get(/<meta[^>]+(?:name|property)=["']author["'][^>]+content=["']([^"']+)["']/i);const publishedAt=ld.datePublished||ld.dateCreated||get(/<meta[^>]+(?:property|name)=["'](?:article:published_time|datePublished|pubdate)["'][^>]+content=["']([^"']+)["']/i);const lang=get(/<html[^>]+lang=["']([^"']+)["']/i);return {canonical,author,publishedAt,language:lang,headline:ld.headline||'',articleBody:ld.articleBody||''};}
function contradictionSignals(rows,q){const nums=r=>[...String(r.content||'').matchAll(/(?:\d+(?:\.\d+)?%?|\b\d{2,}\b)/g)].map(m=>m[0]);const groups=new Map();for(const r of rows.slice(0,40)){const key=tokens(r.title||'').filter(t=>tokens(q).includes(t)).slice(0,3).join('|');if(!key)continue;const n=nums(r).slice(0,5).join(',');if(n){const a=groups.get(key)||new Map();a.set(n,(a.get(n)||0)+1);groups.set(key,a)}}return [...groups.entries()].filter(([,m])=>m.size>1).map(([topic,m])=>({topic,variants:[...m.entries()].map(([value,count])=>({value,count}))}));}
async function timedSource(name,fn){const t=performance.now();try{const rows=await fn();const out=Array.isArray(rows)?rows:[];registerHealth(name,true,performance.now()-t,out.length);SOURCE_FAILURE_STREAK.set(name,0);return out}catch(e){registerHealth(name,false,performance.now()-t,0);SOURCE_FAILURE_STREAK.set(name,(SOURCE_FAILURE_STREAK.get(name)||0)+1);throw e}}
function registerHealth(name,ok,latencyMs,count){const x=SOURCE_HEALTH.get(name)||{success:0,failure:0,latency:0,last:0};if(ok)x.success++;else x.failure++;x.latency=Math.round((x.latency*(x.success+x.failure-1)+latencyMs)/Math.max(1,x.success+x.failure));x.last=Date.now();x.lastCount=count;SOURCE_HEALTH.set(name,x);void putMemoryRecord('sourceHealth',{source:name,...x});}
function sourceHealthSnapshot(){return [...SOURCE_HEALTH.entries()].map(([source,x])=>({source,...x,successRate:Math.round(100*x.success/Math.max(1,x.success+x.failure))})).sort((a,b)=>b.successRate-a.successRate)}

function urlFeatures(url){try{const u=new URL(url),p=u.pathname.toLocaleLowerCase();return {host:u.hostname.toLocaleLowerCase(),path:p,https:u.protocol==='https:',depth:p.split('/').filter(Boolean).length};}catch(_){return {host:'',path:'',https:false,depth:0}}}
function urlQuality(row){const f=urlFeatures(row.url||'');let s=f.https?2:0;if(f.host.startsWith('www.'))s+=1;if(f.depth>8)s-=2;if(/login|signup|privacy|terms|tag|category|search/i.test(f.path))s-=3;if(/\.(pdf|html?)$/i.test(f.path))s+=1;return s}
function entityMatch(row,q){const qt=tokens(q),text=tokens([row.title,row.description].filter(Boolean).join(' '));const hits=qt.filter(x=>text.includes(x)).length;return qt.length?hits/qt.length:0}
function sourceDiversityBonus(rows){const groups=new Set(rows.slice(0,20).map(r=>sourceGroup(r.source)));return Math.min(8,groups.size*1.5)}
function domainStats(rows){DOMAIN_STATS.clear();for(const r of rows){try{const h=new URL(r.url).hostname.toLowerCase();const x=DOMAIN_STATS.get(h)||{docs:0,authority:0};x.docs++;x.authority=Math.max(x.authority,Number(r.authority||0)+domainAuthority(r.url));DOMAIN_STATS.set(h,x)}catch(_){}}}
function domainReputation(row){try{const h=new URL(row.url).hostname.toLowerCase(),x=DOMAIN_STATS.get(h);if(!x)return 0;return Math.min(10,x.authority/6)+Math.min(3,Math.log1p(x.docs));}catch(_){return 0}}
function phraseMatch(row,q){const nq=clean(q).toLocaleLowerCase();const text=clean([row.title,row.description,row.content].filter(Boolean).join(' ')).toLocaleLowerCase();return nq.length>3&&text.includes(nq)?14:0}
function semanticCoverage(row,q){const qt=tokens(q),txt=new Set(tokens([row.title,row.description,row.content].filter(Boolean).join(' ')));if(!qt.length)return 0;return qt.filter(t=>txt.has(t)).length/qt.length*12}
function fieldBoost(row,q){const qt=tokens(q),title=new Set(tokens(row.title||'')),desc=new Set(tokens(row.description||'')),body=new Set(tokens(row.content||''));return qt.reduce((s,t)=>s+(title.has(t)?9:0)+(desc.has(t)?3:0)+(body.has(t)?1:0),0)}
function authorityConfidence(row){const a=Number(row.authority||0),d=domainAuthority(row.url||'');return Math.min(12,(a+d)*0.45)}
function sourceHealthBoost(row){const h=SOURCE_HEALTH.get(row.source);if(!h)return 0;const rate=h.success/Math.max(1,h.success+h.failure);return Math.max(-3,Math.min(4,(rate-0.5)*8))}
function domainRisk(row){const s=String(row.url||'').toLocaleLowerCase();if(/casino|porn|viagra|betting|gambling|pharmacy|torrent|download-free/i.test(s))return -18;try{const host=new URL(s).hostname;const parts=host.split('.');if(parts.length>5)return -2;}catch(_){}return 0}


function normalizeRows(rows,source){
 return rows.filter(Boolean).map(r=>{
  const title=cleanNewsText(r.title||'');
  const description=cleanNewsText(r.description||'');
  const content=cleanNewsText(r.content||r.description||'');
  return {...r,title,description,source:r.source||source,crawledAt:r.crawledAt||Date.now(),content};
 }).filter(r=>(r.title&&r.title.length>=4)||r.content.length>24);
}
async function publicSiteSearch(q,n,site,source,patterns){
  const url='https://r.jina.ai/http://www.google.com/search?q='+encodeURIComponent('site:'+site+' '+q);
  const html=await requestText(url,9000);
  const rows=[]; const re=patterns;
  for(const m of html.matchAll(re)){
    const title=clean(m[2]||'').replace(/<[^>]+>/g,' '); const u=m[1]||'';
    if(title&&/^https?:\/\//i.test(u)) rows.push({title,url:canonicalUrl(u),description:'نتیجه عمومی از '+source,content:q,authority:16,source,type:'video'});
    if(rows.length>=n)break;
  }
  return normalizeRows(rows,source);
}
async function youtubeSearch(q,n){return publicSiteSearch(q,n,'youtube.com','YouTube',/<a[^>]+href=["'](https?:\/\/(?:www\.)?youtube\.com\/(?:watch\?v=[^"']+|shorts\/[^"']+))["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,title:clean(r.title.replace(/<[^>]+>/g,' ')),type:'video'})));}
async function aparatSearch(q,n){return publicSiteSearch(q,n,'aparat.com','Aparat',/<a[^>]+href=["'](https?:\/\/(?:www\.)?aparat\.com\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,type:'video'})));}
async function instagramSearch(q,n){return publicSiteSearch(q,n,'instagram.com','Instagram',/<a[^>]+href=["'](https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,type:'social'})));}
async function commonsImages(q,n){const d=await requestJsonPublic('https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(q)+'&gsrnamespace=6&gsrlimit='+Math.min(20,Math.max(1,n))+'&prop=imageinfo&iiprop=url|mime&iiurlwidth=1200&format=json&origin=*',10000);const pages=Object.values(d.query?.pages||{});return normalizeRows(pages.map(x=>{const info=x.imageinfo?.[0]||{};const imageUrl=info.thumburl||info.url||'';return {title:String(x.title||'').replace(/^File:/i,''),url:info.descriptionurl||('https://commons.wikimedia.org/wiki/'+encodeURIComponent(String(x.title||''))),imageUrl,mime:info.mime||'image/jpeg',type:'image',description:'تصویر از Wikimedia Commons',content:q,authority:24,source:'Wikimedia Commons'} }).filter(x=>/^https?:\/\//i.test(x.imageUrl)),'Wikimedia Commons')}
async function vimeoSearch(q,n){return publicSiteSearch(q,n,'vimeo.com','Vimeo',/<a[^>]+href=["'](https?:\/\/(?:www\.)?vimeo\.com\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,type:'video'})));}
async function dailymotionSearch(q,n){return publicSiteSearch(q,n,'dailymotion.com','Dailymotion',/<a[^>]+href=["'](https?:\/\/(?:www\.)?dailymotion\.com\/video\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,type:'video'})));}
async function redditSearch(q,n){return publicSiteSearch(q,n,'reddit.com','Reddit',/<a[^>]+href=["'](https?:\/\/(?:www\.)?reddit\.com\/r\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,type:'social'})));}
async function pinterestSearch(q,n){return publicSiteSearch(q,n,'pinterest.com','Pinterest',/<a[^>]+href=["'](https?:\/\/(?:www\.)?pinterest\.com\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi).then(rows=>rows.map(r=>({...r,type:'social'})));}
async function wikipediaPeople(q,n=40){
 const query=clean(q).replace(/^(اطلاعات|زندگینامه|بیوگرافی|زندگی|درباره|who is|biography|profile)\\s*/i,'');
 const langs=['fa','en','ar','tr','es','fr','de','it','pt','ru','ja','ko','zh'];
 const settled=await Promise.allSettled(langs.map(lang=>requestJsonPublic('https://'+lang+'.wikipedia.org/w/rest.php/v1/search/page?q='+encodeURIComponent(query)+'&limit='+Math.min(10,Math.max(4,Math.ceil(n/langs.length))),9000)));
 const rows=[];
 settled.forEach((res,i)=>{if(res.status==='fulfilled')for(const page of (res.value.pages||[])){const key=page.key||page.title||'';rows.push({title:page.title||key,url:key?'https://'+langs[i]+'.wikipedia.org/wiki/'+encodeURIComponent(String(key).replace(/ /g,'_')):'',description:clean(page.description||''),content:clean(String(page.excerpt||'').replace(/<[^>]+>/g,' ')),authority:24,source:'Wikipedia '+langs[i].toUpperCase()});}});
 return normalizeRows(rows,'Wikipedia People').slice(0,n);
}
async function wikipedia(q,n){const lang=/[\u0600-\u06ff]/.test(q)?'fa':'en';const d=await requestJson('https://'+lang+'.wikipedia.org/w/rest.php/v1/search/page?q='+encodeURIComponent(q)+'&limit='+n);return normalizeRows((d.pages||[]).map(p=>({title:p.title,url:p.key?'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(String(p.key).replace(/ /g,'_')):'',description:p.description,content:String(p.excerpt||'').replace(/<[^>]+>/g,' '),authority:18})),'Wikipedia')}
async function wikidataPeople(q,n=30){
 const terms=clean(q).replace(/^(اطلاعات|زندگینامه|بیوگرافی|زندگی|درباره|who is|biography|profile)\\s*/i,'');
 const d=await requestJsonPublic('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(terms)+'&language=fa&uselang=fa&format=json&limit='+Math.min(50,n)+'&origin=*',9000);
 return normalizeRows((d.search||[]).map(x=>({title:x.label||x.id,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id),description:x.description||'شخص / چهره عمومی',content:[x.match?.text,x.description,terms].filter(Boolean).join(' — '),authority:26,source:'Wikidata People'})),'Wikidata People');
}
async function dbpediaPeople(q,n=20){
 const d=await requestJsonPublic('https://lookup.dbpedia.org/api/search?query='+encodeURIComponent(clean(q))+'&format=json&maxResults='+Math.min(50,n),9000);
 return normalizeRows((d.docs||[]).map(x=>({title:x.label||x.name||'',url:x.resource||'',description:clean((x.comment||[])[0]||''),content:clean([...(x.comment||[]),...(x.typeName||[])].join(' ')),authority:22,source:'DBpedia'})),'DBpedia');
}
async function footballPeopleSearch(q,n=30){
 const d=await requestJsonPublic('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(clean(q)+' footballer')+'&language=en&uselang=en&format=json&limit='+Math.min(50,n)+'&origin=*',9000);
 return normalizeRows((d.search||[]).map(x=>({title:x.label||x.id,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id),description:x.description||'Footballer / football personality',content:[x.match?.text,x.description,clean(q)].filter(Boolean).join(' — '),authority:27,source:'Wikidata Football'})),'Wikidata Football');
}
async function actorPeopleSearch(q,n=30){
 const d=await requestJsonPublic('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(clean(q)+' actor actress')+'&language=en&uselang=en&format=json&limit='+Math.min(50,n)+'&origin=*',9000);
 return normalizeRows((d.search||[]).map(x=>({title:x.label||x.id,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id),description:x.description||'Actor / actress / film personality',content:[x.match?.text,x.description,clean(q)].filter(Boolean).join(' — '),authority:27,source:'Wikidata Actors'})),'Wikidata Actors');
}
async function wikidata(q,n){const d=await requestJson('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(q)+'&language=fa&uselang=fa&format=json&limit='+n+'&origin=*');return normalizeRows((d.search||[]).map(x=>({title:x.label||x.id,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id),description:x.description,content:x.match?.text||x.description,authority:22})),'Wikidata')}
async function crossref(q,n){const d=await requestJson('https://api.crossref.org/works?query.bibliographic='+encodeURIComponent(q)+'&rows='+n);return normalizeRows((d.message?.items||[]).map(x=>({title:Array.isArray(x.title)?x.title[0]:'',url:x.URL||'',description:x.publisher||'',content:[x.abstract,x.container-title?.[0],x.author?.map(a=>a.family).join(' ')].filter(Boolean).join(' — '),publishedAt:x.published?.['date-time']||x.created?.['date-time'],authority:25})),'Crossref')}
async function openalex(q,n){const d=await requestJson('https://api.openalex.org/works?search='+encodeURIComponent(q)+'&per-page='+n);return normalizeRows((d.results||[]).map(x=>({title:x.title||'',url:x.primary_location?.landing_page_url||x.doi||'',description:x.primary_location?.source?.display_name||'',content:x.concepts?.map(c=>c.display_name).join(' ')||'',publishedAt:x.publication_date,authority:24})),'OpenAlex')}
async function pubmed(q,n){const s=await requestJson('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term='+encodeURIComponent(q)+'&retmode=json&retmax='+n);const ids=s.esearchresult?.idlist||[];if(!ids.length)return [];const d=await requestJson('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id='+ids.join(',')+'&retmode=json');return normalizeRows(ids.map(id=>{const x=d.result?.[id]||{};return {title:x.title||'',url:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/',description:x.fulljournalname||'',content:x.sortpubdate||'',publishedAt:x.pubdate,authority:28}}),'PubMed')}
async function europePmc(q,n){const d=await requestJson('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query='+encodeURIComponent(q)+'&format=json&pageSize='+n);return normalizeRows((d.resultList?.result||[]).map(x=>({title:x.title||'',url:x.id?'https://europepmc.org/article/MED/'+x.id:'',description:x.journalTitle||'',content:[x.abstractText,x.authorString].filter(Boolean).join(' — '),publishedAt:x.firstPublicationDate,authority:27})),'Europe PMC')}
async function internetArchive(q,n){const d=await requestJson('https://archive.org/advancedsearch.php?q='+encodeURIComponent(q)+'&fl[]=identifier,title,description,date&rows='+n+'&page=1&output=json');return normalizeRows((d.response?.docs||[]).map(x=>({title:x.title||x.identifier||'',url:x.identifier?'https://archive.org/details/'+x.identifier:'',description:typeof x.description==='string'?x.description:'',content:typeof x.description==='string'?x.description:'',publishedAt:x.date,authority:16})),'Internet Archive')}
function requestJsonp(url,timeoutMs=9000){return new Promise((resolve,reject)=>{if(typeof document==='undefined')return reject(new Error('JSONP unavailable'));const cb='__shayn_jsonp_'+Date.now()+'_'+Math.random().toString(36).slice(2);const script=document.createElement('script');let timer;window[cb]=data=>{clearTimeout(timer);delete window[cb];script.remove();resolve(data)};script.onerror=()=>{clearTimeout(timer);delete window[cb];script.remove();reject(new Error('JSONP request failed'))};timer=setTimeout(()=>{delete window[cb];script.remove();reject(new Error('JSONP timeout'))},timeoutMs);script.src=url+'&callback='+encodeURIComponent(cb);document.head.appendChild(script)})}
async function gdelt(q,n){const url='https://api.gdeltproject.org/api/v2/doc/doc?query='+encodeURIComponent(q)+'&mode=artlist&format=json&maxrecords='+n+'&sort=HybridRel';const d=await requestJsonPublic(url,11000);return normalizeRows((d.articles||[]).map(x=>({title:x.title||'',url:x.url||'',description:x.domain||x.sourcecountry||'',content:x.seendate||'',publishedAt:x.seendate,authority:20})),'GDELT')}
async function stackNetwork(q,n){const sites=['stackoverflow','superuser','serverfault','askubuntu','math','askubuntu'];const settled=await Promise.allSettled([...new Set(sites)].map(site=>requestJson('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q='+encodeURIComponent(q)+'&site='+site+'&pagesize='+Math.min(50,n),7000)));const rows=[];settled.forEach((r,i)=>{if(r.status==='fulfilled')rows.push(...normalizeRows((r.value.items||[]).map(x=>({title:x.title||'',url:x.link||'',description:sites[i],content:(x.tags||[]).join(' '),publishedAt:x.creation_date?new Date(x.creation_date*1000).toISOString():undefined,authority:21})),'Stack Exchange Network'));});return rows}
async function npmSearch(q,n){const d=await requestJson('https://registry.npmjs.org/-/v1/search?text='+encodeURIComponent(q)+'&size='+Math.min(100,n),8000);return normalizeRows((d.objects||[]).map(x=>({title:x.package?.name||'',url:x.package?.links?.npm||'',description:x.package?.description||'',content:[x.package?.keywords?.join(' '),x.package?.version].filter(Boolean).join(' — '),publishedAt:x.package?.date,authority:20})),'npm Registry')}
async function mdnSearch(q,n){const d=await requestJson('https://developer.mozilla.org/api/v1/search?q='+encodeURIComponent(q)+'&locale=en-US',8000);return normalizeRows((d.documents||[]).slice(0,n).map(x=>({title:x.title||'',url:x.mdn_url?'https://developer.mozilla.org'+x.mdn_url:'',description:x.summary||'',content:x.summary||'',authority:27})),'MDN Web Docs')}
async function googleNewsRss(q,n){return fetchRssFeed('https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=fa&gl=IR&ceid=IR:fa','Google News RSS',n)}
async function commonCrawlSearch(q,n){const hosts=['*.ir','*.gov','*.edu','*.org'];const settled=await Promise.allSettled(hosts.map(host=>cachedRequestJson('https://index.commoncrawl.org/CC-MAIN-2026-47-index?url='+encodeURIComponent(host)+'&matchType=domain&output=json&filter=status:200&collapse=urlkey&pageSize='+Math.min(100,n),9000)));const rows=[];settled.forEach(r=>{if(r.status==='fulfilled'&&Array.isArray(r.value))rows.push(...r.value.slice(0,n).map(x=>({title:x.url||'',url:x.url||'',description:'Common Crawl',content:q,authority:13,publishedAt:x.timestamp})));});return normalizeRows(rows,'Common Crawl Web Index')}
async function stackExchange(q,n){const d=await requestJson('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q='+encodeURIComponent(q)+'&site=stackoverflow&pagesize='+n);return normalizeRows((d.items||[]).map(x=>({title:x.title||'',url:x.link||'',description:'Stack Overflow',content:(x.tags||[]).join(' '),publishedAt:x.creation_date?new Date(x.creation_date*1000).toISOString():undefined,authority:21})),'Stack Overflow')}

async function arxiv(q,n){const xml=await requestText('https://export.arxiv.org/api/query?search_query=all:'+encodeURIComponent(q)+'&start=0&max_results='+n,9000);const entries=[...String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].map(m=>{const x=m[1],get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\s\S]*?)<\/'+k+'>','i'))?.[1]||'').trim();const link=x.match(/<link[^>]+href=["']([^"']+)["'][^>]*\/>/i)?.[1]||'';return {title:stripHtml(get('title')),url:link,description:stripHtml(get('summary')),content:stripHtml(get('summary')),publishedAt:get('published'),authority:29};});return normalizeRows(entries,'arXiv')}
async function semanticScholar(q,n){const d=await requestJson('https://api.semanticscholar.org/graph/v1/paper/search?query='+encodeURIComponent(q)+'&limit='+n+'&fields=title,abstract,url,year,authors,venue',9000);return normalizeRows((d.data||[]).map(x=>({title:x.title||'',url:x.url||'',description:[x.venue,x.year].filter(Boolean).join(' — '),content:[x.abstract,(x.authors||[]).map(a=>a.name).join(' ')].filter(Boolean).join(' — '),publishedAt:x.year?String(x.year)+'-01-01':'',authority:28})),'Semantic Scholar')}
async function githubSearch(q,n){const d=await requestJson('https://api.github.com/search/repositories?q='+encodeURIComponent(q)+'&sort=stars&order=desc&per_page='+Math.min(100,n),9000);return normalizeRows((d.items||[]).map(x=>({title:x.full_name||x.name||'',url:x.html_url||'',description:x.description||'',content:[x.description,(x.topics||[]).join(' '),x.language||''].filter(Boolean).join(' — '),publishedAt:x.updated_at,authority:23})),'GitHub Public Repositories')}
async function hackerNews(q,n){const d=await requestJson('https://hn.algolia.com/api/v1/search?query='+encodeURIComponent(q)+'&tags=story&hitsPerPage='+Math.min(100,n),9000);return normalizeRows((d.hits||[]).map(x=>({title:x.title||'',url:x.url||('https://news.ycombinator.com/item?id='+x.objectID),description:x.story_text||'',content:x.story_text||x.title||'',publishedAt:x.created_at,authority:20})),'Hacker News')}
function parseFeedXml(xml,source,n=30){
 const raw=String(xml||'');
 const blocks=[...raw.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].slice(0,n);
 const get=(x,k)=>x.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>','i'))?.[1]||'';
 const unbox=v=>stripHtml(String(v||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&quot;/g,'"').replace(/&#39;/g,"'"));
 return normalizeRows(blocks.map(m=>{
  const x=m[2],linkTag=x.match(/<link\b([^>]*)\/?>/i),href=linkTag?.[1]?.match(/href=["']([^"']+)["']/i)?.[1]||'';
  const link=unbox(get(x,'link'))||href;
  const title=cleanNewsText(unbox(get(x,'title')));
  const desc=cleanNewsText(unbox(get(x,'description')||get(x,'summary')||get(x,'content')));
  const date=unbox(get(x,'pubDate')||get(x,'published')||get(x,'updated')||get(x,'dc:date'));
  return {title,url:link,description:desc,content:desc,publishedAt:date,authority:24};
 }).filter(x=>x.title||x.url),source).filter(x=>!isCorruptNewsRow(x));
}
async function fetchRssFeed(url,source,n=30){
 let last;
 try{const xml=await requestTextPublic(url,11000);const rows=parseFeedXml(xml,source,n);if(rows.length)return rows;last=new Error('Feed returned no parseable entries');}catch(e){last=e}
 try{
  const api='https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url);
  const data=await requestJsonPublic(api,11000);
  const rows=normalizeRows((data.items||[]).slice(0,n).map(x=>({title:cleanNewsText(x.title||''),url:x.link||'',description:cleanNewsText(x.description||''),content:cleanNewsText(x.content||x.description||''),publishedAt:x.pubDate||'',authority:24})),source).filter(x=>!isCorruptNewsRow(x));
  if(rows.length)return rows;
  throw new Error('RSS conversion returned no entries');
 }catch(e){throw new Error((last?.message||'RSS fetch failed')+' | RSS2JSON: '+(e?.message||String(e)))}
}
async function directRss(url,source,n=20){return fetchRssFeed(url,source,n)}
function newsTopicTokens(q){
 const s=clean(q).toLocaleLowerCase();
 const generic=new Set(['خبر','اخبار','آخرین','امروز','جدیدترین','latest','news','breaking','today','current','2026','the','and','فناوری','تکنولوژی']);
 const base=tokens(q).filter(t=>!generic.has(t));
 const crypto=/ارز دیجیتال|رمزارز|رمز ارز|cryptocurrency|crypto|bitcoin|بیت.?کوین|ethereum|اتریوم|تتر|stablecoin|بلاک.?چین/i.test(s);
 if(crypto)base.push('cryptocurrency','bitcoin','ethereum','tether','usdt','blockchain','stablecoin','defi','web3','tokenized','tokenization','nasdaq','kraken','coinbase','exchange','etf','digital','asset','assets');
 if(/فناوری|تکنولوژی|technology|tech/i.test(s))base.push('technology','technologies','tech','software','hardware','digital','internet','artificial','intelligence','ai','app','apps','device','devices','gadget','gadgets','computer','smartphone','robotics','chip','chips','gaming','electric','vehicle','vehicles','youtube','platform');
 if(/علم|علوم|science|scientific|دانش/i.test(s))base.push('science','scientific','research','study','studies','space','physics','biology','chemistry','astronomy','medicine','health','nature','nasa');
 return [...new Set(base)];
}
function newsTopicMatch(row,q){
 const s=clean(q).toLocaleLowerCase();
 const sourceText=String(row?.source||'').toLocaleLowerCase()+' '+String(row?.url||'').toLocaleLowerCase();
 const iranTopic=/ایران|iran|ایرانی/i.test(s);
 const iranNewsSource=/irna|isna|mehr news|khabaronline|farsnews|tasnim|irinn|irna\.ir|isna\.ir|mehrnews\.com|khabaronline\.ir/i.test(sourceText);
 const scienceTopic=/علم|علوم|science|scientific|دانش/i.test(s);
 const scienceNewsSource=/(?:science news|science\.org|sciencedaily|nature|scientific american|new scientist|nasa science)/i.test(sourceText);
 if(iranTopic&&iranNewsSource)return true;
 if(scienceTopic&&scienceNewsSource)return true;
 const crypto=/ارز دیجیتال|رمزارز|رمز ارز|cryptocurrency|crypto|bitcoin|بیت.?کوین|ethereum|اتریوم|تتر|stablecoin|بلاک.?چین/i.test(s);
 const text=cleanNewsText([row.title,row.description,row.content].join(' ')).toLocaleLowerCase();
 const specific=tokens(text),wanted=new Set(newsTopicTokens(q));
 if(!wanted.size)return true;
 const hits=[...wanted].filter(t=>specific.includes(t));
 if(crypto)return hits.length>0;
 if(/فناوری|تکنولوژی|technology|tech/i.test(s)){
  const techSource=/techcrunch|ars technica|the verge|bbc technology/i.test(String(row.source||''));
  return hits.length>0||techSource;
 }
 return hits.length>0;
}
function isCorruptNewsRow(row){
 const title=cleanNewsText(row?.title||''),body=cleanNewsText(row?.description||row?.content||'');
 if(title.length<8||/[?]{3,}|�/.test(title))return true;
 if(/^[\W\d_]+$/.test(title))return true;
 const visible=(title+' '+body).trim();
 if(/(?:Ã.|Â.|â€|ðŸ|ï¿½)/.test(visible))return true;
 return false;
}
function isNewsSource(row){const s=String(row?.source||'');return /^(GDELT|IRNA|ISNA|Mehr News|Khabaronline|TechCrunch|Ars Technica|The Verge|BBC Technology|Reuters|Associated Press|Google News RSS|Direct News Feeds|Science News|Science|CoinDesk|Cointelegraph|Decrypt|Blockworks|Bitcoin Magazine|The Block|ScienceDaily|Nature|Scientific American|New Scientist|NASA Science)$/i.test(s)||/\b(?:Reuters|Associated Press|BBC|TechCrunch|The Verge|Ars Technica|CoinDesk|Cointelegraph|Decrypt|Blockworks|Bitcoin Magazine|The Block|ScienceDaily|Nature|Scientific American|New Scientist|NASA)\b/i.test(s+' '+String(row?.url||''));}
async function directRssViaPublicGateway(url,source,n=20){return fetchRssFeed(url,source,n)}
async function directNewsSources(q,n){
 const feeds=[
 ['IRNA','https://www.irna.ir/rss'],['ISNA','https://www.isna.ir/rss'],['Mehr News','https://www.mehrnews.com/rss'],['Khabaronline','https://www.khabaronline.ir/rss'],
 ['TechCrunch','https://techcrunch.com/feed/'],['Ars Technica','https://feeds.arstechnica.com/arstechnica/index'],['The Verge','https://www.theverge.com/rss/index.xml'],['BBC Technology','https://feeds.bbci.co.uk/news/technology/rss.xml'],
 ['Science News','https://www.sciencenews.org/feed'],['Science','https://www.science.org/rss/news_current.xml'],['ScienceDaily','https://www.sciencedaily.com/rss/all.xml'],['Nature','https://www.nature.com/nature.rss'],['Scientific American','https://rss.sciam.com/ScientificAmerican-Global'],['New Scientist','https://www.newscientist.com/feed/home/'],['NASA Science','https://science.nasa.gov/feed/'],
 ['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],['Cointelegraph','https://cointelegraph.com/rss'],['Decrypt','https://decrypt.co/feed'],['Blockworks','https://blockworks.co/feed'],['Bitcoin Magazine','https://bitcoinmagazine.com/.rss/full/'],['The Block','https://www.theblock.co/rss.xml']
 ];
 const settled=await Promise.allSettled(feeds.map(async([name,url])=>fetchRssFeed(url,name,Math.max(25,n))));
 const rows=[];
 settled.forEach((r,i)=>{if(r.status==='fulfilled'){const sourceRows=r.value.filter(v=>newsTopicMatch(v,q));rows.push(...sourceRows.slice(0,n));}});
 return rows;
}
function newsSearchVariants(q){
 const s=clean(q),out=[s];
 if(/ارز دیجیتال|رمزارز|رمز ارز|cryptocurrency|crypto|bitcoin|بیت.?کوین|ethereum|اتریوم|تتر/i.test(s)){
  out.push(
   'cryptocurrency market latest news','Bitcoin Ethereum crypto market news','اخبار بیت کوین اتریوم ارز دیجیتال',
   'crypto regulation exchange ETF stablecoin news','Bitcoin price market today','Ethereum price market today',
   'crypto exchange security hack latest','stablecoin ETF regulation latest','blockchain DeFi Web3 latest news',
   'Nasdaq tokenized stocks Kraken BNY crypto news','Iran cryptocurrency market news','US crypto regulation latest'
  );
 }else{
  out.push(s+' latest news','"'+s+'" خبر امروز',s+' breaking news',s+' today latest',s+' recent developments',s+' latest updates',s+' news analysis',s+' top stories',s+' current events',s+' latest reports',s+' خبر فوری');
 }
 return [...new Set(out)].slice(0,13);
}
async function googleNewsMultiQuery(q,n){
 const variants=newsSearchVariants(q);
 const settled=await Promise.allSettled(variants.map((v,i)=>googleNewsRss(v,Math.max(8,Math.ceil(n/variants.length)))));
 const rows=[];settled.forEach(r=>{if(r.status==='fulfilled')rows.push(...r.value)});
 return dedupe(rows);
}
function expandNewsQuery(q){let s=clean(q);const map=[['ارز دیجیتال','cryptocurrency crypto digital assets'],['رمزارز','cryptocurrency crypto'],['بیت کوین','bitcoin btc'],['بیت‌کوین','bitcoin btc'],['اتریوم','ethereum eth'],['تتر','tether usdt'],['آخرین اخبار','latest news'],['اخبار','news'],['امروز','today'],['ایران','Iran'],['آمریکا','United States USA'],['فناوری','technology tech'],['علم','science scientific research'],['علوم','science scientific research'],['هوش مصنوعی','artificial intelligence AI'],['جنگ','war conflict'],['اقتصاد','economy economics'],['بورس','stock market equities'],['دلار','USD dollar'],['طلا','gold'],['نفت','oil crude'],['علم','science scientific research'],['علوم','science scientific research']];for(const [a,b] of map)if(s.includes(a))s+=' '+b;return s}
function diversify(rows){const counts=new Map();return [...rows].sort((a,b)=>{const pa=counts.get(a.source)||0,pb=counts.get(b.source)||0;return (Number(b.searchScore||0)-Math.min(pb,4)*2)-(Number(a.searchScore||0)-Math.min(pa,4)*2)}).map(r=>{counts.set(r.source,(counts.get(r.source)||0)+1);return r})}
async function enrichTop(rows,limit=18){const top=rows.slice(0,Math.max(0,Math.min(30,limit)));const enriched=await Promise.all(top.map(async row=>{const url=canonicalUrl(row.url);if(!/^https?:/i.test(url))return row;try{const html=await requestText(url,4500);const text=stripHtml(html);const meta=html.match(/<meta[^>]+(?:name|property)=[\"'](?:description|og:description)[\"'][^>]+content=[\"']([^\"']+)[\"'][^>]*>/i)?.[1]||html.match(/<meta[^>]+content=[\"']([^\"']+)[\"'][^>]+(?:name|property)=[\"'](?:description|og:description)[\"'][^>]*>/i)?.[1]||'';const imageRaw=(html.match(/<meta[^>]+(?:property|name)=[\"'](?:og:image|twitter:image|twitter:image:src)[\"'][^>]+content=[\"']([^\"']+)[\"'][^>]*>/i)?.[1]||html.match(/<meta[^>]+content=[\"']([^\"']+)[\"'][^>]+(?:property|name)=[\"'](?:og:image|twitter:image|twitter:image:src)[\"'][^>]*>/i)?.[1]||html.match(/<link[^>]+rel=[\"'](?:image_src|image)[\"'][^>]+href=[\"']([^\"']+)[\"'][^>]*>/i)?.[1]||'');let imageUrl=row.imageUrl||imageRaw;try{if(imageUrl)imageUrl=new URL(imageUrl,url).href}catch(_){imageUrl=''}return {...row,url,content:clean((row.content||'')+' '+meta+' '+text.slice(0,7000)).slice(0,9000),imageUrl,articleFetched:true}}catch(_){return row}}));const map=new Map(enriched.map(r=>[canonicalUrl(r.url),r]));return rows.map(r=>map.get(canonicalUrl(r.url))||r)}
function normalizeQuery(q){return clean(q).toLocaleLowerCase().replace(/[«»“”‘’]/g,' ').replace(/\s+/g,' ').trim()}
function queryVariants(q){const s=clean(q),out=[s];const map=[['آخرین اخبار','latest news breaking'],['اخبار','news headlines'],['فناوری','technology tech'],['هوش مصنوعی','artificial intelligence ai'],['یادگیری ماشین','machine learning'],['رمزارز','cryptocurrency crypto'],['ارز دیجیتال','cryptocurrency digital assets'],['اقتصاد','economy economics'],['بورس','stock market equities'],['دلار','usd dollar exchange rate'],['طلا','gold'],['نفت','oil crude'],['ایران','Iran'],['پژوهش','research study paper'],['مقاله','paper article'],['دانشگاه','university academic'],['کد','code programming'],['خطا','error bug']];for(const [a,b] of map)if(s.includes(a))out.push(s+' '+b);return [...new Set(out)]}
function sourceBoost(source,q){const s=String(source||'').toLocaleLowerCase();if(/خبر|اخبار|امروز|latest|news|breaking/i.test(q))return /gdelt|irna|isna|mehr|khabaronline|bbc|verge|techcrunch|ars/i.test(s)?18:0;if(isResearch(q))return /pubmed|europe pmc|arxiv|semantic scholar|crossref|openalex/i.test(s)?20:0;if(isCode(q))return /github|stack overflow|stack exchange|hacker news/i.test(s)?18:0;return /wikipedia|wikidata/i.test(s)?4:0}
function qualityScore(row,q){const title=clean(row.title),content=clean(row.content||row.description),qt=tokens(q),tt=tokens(title),ct=tokens(content);let s=scoreResult(row,q)+sourceBoost(row.source,q);const titleHits=qt.filter(t=>tt.includes(t)).length,bodyHits=qt.filter(t=>ct.includes(t)).length;s+=titleHits*7+Math.min(bodyHits,8)*2;if(titleHits>=Math.min(2,qt.length))s+=12;if(/^https?:\/\/[^/]+\/[^/]+/.test(row.url||''))s+=3;if(/spam|casino|viagra|click here|subscribe now/i.test(content))s-=25;if(/\.gov$|\.edu$|who.int|nih.gov|nature.com|science.org/i.test(row.url||''))s+=10;return s}
function cacheGet(key){const x=RESULT_CACHE.get(key);if(!x||Date.now()-x.time>120000){RESULT_CACHE.delete(key);return null}return x.value}
function cacheSet(key,value){const time=Date.now();if(RESULT_CACHE.size>=MAX_CACHE_ITEMS)RESULT_CACHE.delete(RESULT_CACHE.keys().next().value);RESULT_CACHE.set(key,{time,value});void putMemoryRecord('queryCache',{key,time,value});return value}
async function cacheGetPersistent(key){const memory=cacheGet(key);if(memory)return memory;const row=await getMemoryRecord('queryCache',key);if(!row||Date.now()-Number(row.time||0)>FAST_SEARCH_POLICY.cacheTtlMs){if(row)void deleteMemoryRecord('queryCache',key);return null;}RESULT_CACHE.set(key,{time:row.time,value:row.value});return row.value}
async function cachedRequestJson(url,timeoutMs=7000){for(let i=0;i<2;i++){try{return await requestJson(url,timeoutMs)}catch(e){if(i===1)throw e;await new Promise(r=>setTimeout(r,180))}}}
async function cachedRequestText(url,timeoutMs=7000){for(let i=0;i<2;i++){try{return await requestText(url,timeoutMs)}catch(e){if(i===1)throw e;await new Promise(r=>setTimeout(r,180))}}}
async function robotsAllowed(target){try{const u=new URL(target),key=u.origin,hit=ROBOTS_CACHE.get(key);const txt=hit&&Date.now()-hit.time<3600000?hit.text:await cachedRequestText(key+'/robots.txt',5000);if(!hit||Date.now()-hit.time>=3600000)ROBOTS_CACHE.set(key,{time:Date.now(),text:txt});const lines=String(txt).split(/\r?\n/),ua=/^user-agent:\s*\*/i,test=[];let active=false;for(const line of lines){const x=line.trim();if(/^user-agent:/i.test(x))active=/^user-agent:\s*\*/i.test(x);else if(active&&/^disallow:/i.test(x))test.push(x.replace(/^disallow:/i,'').trim());}const path=u.pathname||'/';return !test.some(p=>p&&path.startsWith(p));}catch(_){return true}}
async function sitemapUrls(target,max=50){try{const u=new URL(target),key=u.origin,hit=SITEMAP_CACHE.get(key);const root=hit&&Date.now()-hit.time<3600000?hit.text:await cachedRequestText(key+'/sitemap.xml',6000);if(!hit||Date.now()-hit.time>=3600000)SITEMAP_CACHE.set(key,{time:Date.now(),text:root});const queue=[...String(root).matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m=>canonicalUrl(m[1])).filter(Boolean),out=[],seen=new Set();while(queue.length&&out.length<max){const loc=queue.shift();if(!loc||seen.has(loc))continue;seen.add(loc);if(/sitemap[^/]*\.xml(?:\.gz)?$/i.test(loc)){try{const child=await cachedRequestText(loc,5000);for(const x of [...String(child).matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m=>canonicalUrl(m[1])).filter(Boolean))if(queue.length+out.length<max*4)queue.push(x)}catch(_){}}else out.push(loc)}return out.slice(0,max)}catch(_){return []}}
async function crawl(url,options={}){const target=canonicalUrl(url);if(!/^https?:/i.test(target))return {ok:false,url:target,error:'invalid-url'};try{const u0=new URL(target),hostKey=u0.origin,minGap=Math.max(150,Number(options.hostDelayMs)||700);const wait=Math.max(0,(HOST_NEXT_ALLOWED.get(hostKey)||0)-Date.now());if(wait)await new Promise(r=>setTimeout(r,wait));HOST_NEXT_ALLOWED.set(hostKey,Date.now()+minGap);if(options.respectRobots!==false && !(await robotsAllowed(target)))return {ok:false,url:target,error:'robots-disallowed'};const html=await cachedRequestText(target,Number(options.timeoutMs)||9000);const title=html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||target;const meta=html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["'][^>]*>/i)?.[1]||'';const text=stripHtml(html).slice(0,30000);const links=[...String(html).matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map(m=>{try{return canonicalUrl(new URL(m[1],target).toString())}catch(_){return ''}}).filter(x=>x.startsWith(new URL(target).origin)).slice(0,200);const md=extractPageMetadata(html,target);const doc={id:md.canonical||target,url:md.canonical||target,title:stripHtml(title),description:stripHtml(meta),content:text,links,authority:12,crawledAt:Date.now(),author:md.author,publishedAt:md.publishedAt,language:md.language,headline:md.headline,articleBody:md.articleBody};await putDocs([doc]);return {ok:true,document:doc}}catch(e){return {ok:false,url:target,error:e?.message||String(e)}}}
async function commonCrawlUrl(url){const target=canonicalUrl(url);try{const d=await cachedRequestJson('https://index.commoncrawl.org/CC-MAIN-2026-47-index?url='+encodeURIComponent(target)+'&output=json',9000);const lines=String(d||'').split('\n').filter(Boolean).slice(0,20);return {ok:lines.length>0,documents:lines.map(x=>{try{const j=JSON.parse(x);return {url:j.url,timestamp:j.timestamp,status:j.status,mime:j.mime}}catch(_){return null}}).filter(Boolean)}}catch(e){return {ok:false,documents:[],error:e?.message||String(e)}}}
async function buildLocalIndex(rows){for(const r of rows){const id=r.id||canonicalUrl(r.url)||r.title;if(!id)continue;const text=tokens([r.title,r.description,r.content].filter(Boolean).join(' '));for(const t of new Set(text)){let set=INVERTED_INDEX.get(t);if(!set){set=new Set();INVERTED_INDEX.set(t,set)}set.add(id)}}}
function localCandidateIds(q){const ids=new Map();for(const t of tokens(q)){for(const id of (INVERTED_INDEX.get(t)||[]))ids.set(id,(ids.get(id)||0)+1)}return ids}


async function openverseImages(q,n=20){
 const d=await requestJsonPublic('https://api.openverse.org/v1/images/?q='+encodeURIComponent(q)+'&page_size='+Math.min(50,n),11000);
 return normalizeRows((d.results||[]).slice(0,n).map(x=>({title:x.title||'Openverse image',url:x.foreign_landing_url||x.url||'',imageUrl:x.url||'',description:clean([x.creator,x.license,x.source].filter(Boolean).join(' — ')),content:x.title||'',authority:19,type:'image',mime:x.filetype?'image/'+x.filetype:undefined})),'Openverse Images');
}
async function openLibrarySearch(q,n=20){
 const d=await requestJsonPublic('https://openlibrary.org/search.json?q='+encodeURIComponent(q)+'&limit='+n,10000);
 return normalizeRows((d.docs||[]).slice(0,n).map(x=>({title:x.title||'بدون عنوان',url:x.key?'https://openlibrary.org'+x.key:'',description:[x.author_name?.slice(0,3).join(', '),x.first_publish_year?'سال انتشار: '+x.first_publish_year:'',x.edition_count?'نسخه‌ها: '+x.edition_count:''].filter(Boolean).join(' — '),content:x.title||'',publishedAt:x.first_publish_year?String(x.first_publish_year):'',authority:20})),'Open Library');
}
async function wiktionarySearch(q,n=20){
 const d=await requestJsonPublic('https://en.wiktionary.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q)+'&srlimit='+n+'&format=json&origin=*',9000);
 return normalizeRows((d.query?.search||[]).slice(0,n).map(x=>({title:x.title,url:'https://en.wiktionary.org/wiki/'+encodeURIComponent(x.title.replace(/ /g,'_')),description:stripHtml(x.snippet||''),content:stripHtml(x.snippet||''),authority:18})),'Wiktionary');
}
async function wikisourceSearch(q,n=20){
 const d=await requestJsonPublic('https://en.wikisource.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q)+'&srlimit='+n+'&format=json&origin=*',9000);
 return normalizeRows((d.query?.search||[]).slice(0,n).map(x=>({title:x.title,url:'https://en.wikisource.org/wiki/'+encodeURIComponent(x.title.replace(/ /g,'_')),description:stripHtml(x.snippet||''),content:stripHtml(x.snippet||''),authority:18})),'Wikisource');
}
async function locSearch(q,n=20){
 const d=await requestJsonPublic('https://www.loc.gov/search/?q='+encodeURIComponent(q)+'&fo=json&c='+n,10000);
 return normalizeRows((d.results||[]).slice(0,n).map(x=>({title:x.title||x.id||'Library of Congress',url:x.id||'',description:stripHtml(x.description||x.date||''),content:stripHtml([x.title,x.description,x.notes].flat().filter(Boolean).join(' ')),publishedAt:x.date||'',authority:22})),'Library of Congress');
}
async function gutenbergSearch(q,n=20){
 const d=await requestJsonPublic('https://gutendex.com/books/?search='+encodeURIComponent(q),10000);
 return normalizeRows((d.results||[]).slice(0,n).map(x=>({title:x.title||'Project Gutenberg book',url:x.formats?.['text/html']||x.formats?.['application/epub+zip']||'',description:[(x.authors||[]).map(a=>a.name).join(', '),x.download_count?'دانلود: '+x.download_count:''].filter(Boolean).join(' — '),content:x.title||'',authority:20})),'Project Gutenberg');
}
async function zenodoSearch(q,n=20){
 const d=await requestJsonPublic('https://zenodo.org/api/records/?q='+encodeURIComponent(q)+'&size='+n,11000);
 return normalizeRows((d.hits?.hits||[]).slice(0,n).map(x=>({title:x.metadata?.title||'Zenodo record',url:x.links?.html||'',description:clean([x.metadata?.description,x.metadata?.creators?.map(a=>a.name).join(', '),x.metadata?.publication_date].filter(Boolean).join(' — ')),content:x.metadata?.description||'',publishedAt:x.metadata?.publication_date||'',authority:23})),'Zenodo');
}
async function doajSearch(q,n=20){
 const d=await requestJsonPublic('https://doaj.org/api/search/articles/'+encodeURIComponent(q)+'?pageSize='+n,11000);
 return normalizeRows((d.results||[]).slice(0,n).map(x=>{const b=x.bibjson||{};return {title:b.title||'DOAJ article',url:b.link?.[0]?.url||'',description:clean([b.journal?.title,b.year,b.author?.map(a=>a.name).join(', ')].filter(Boolean).join(' — ')),content:b.abstract||'',publishedAt:b.year||'',authority:22}}),'DOAJ');
}
async function dataCiteSearch(q,n=20){
 const d=await requestJsonPublic('https://api.datacite.org/dois?query='+encodeURIComponent(q)+'&page[size]='+n,11000);
 return normalizeRows((d.data||[]).slice(0,n).map(x=>({title:x.attributes?.titles?.[0]?.title||'DataCite DOI',url:x.attributes?.url||('https://doi.org/'+x.id),description:clean([x.attributes?.publisher,x.attributes?.publicationYear,x.attributes?.types?.resourceTypeGeneral].filter(Boolean).join(' — ')),content:x.attributes?.descriptions?.[0]?.description||'',publishedAt:x.attributes?.publicationYear?String(x.attributes.publicationYear):'',authority:21})),'DataCite');
}
async function openCitationsSearch(q,n=20){
 const d=await requestJsonPublic('https://api.openalex.org/works?search='+encodeURIComponent(q)+'&per-page='+n,11000);
 return normalizeRows((d.results||[]).slice(0,n).map(x=>({title:x.display_name||'OpenCitations discovery',url:x.primary_location?.landing_page_url||x.doi||'',description:clean([x.publication_year,x.authorships?.slice(0,3).map(a=>a.author?.display_name).join(', '),x.cited_by_count?'استناد: '+x.cited_by_count:''].filter(Boolean).join(' — ')),content:x.abstract_inverted_index?Object.keys(x.abstract_inverted_index).join(' '):x.display_name||'',publishedAt:x.publication_date||'',authority:21})),'OpenCitations/OpenAlex');
}
async function orcidSearch(q,n=20){
 const d=await requestJsonPublic('https://pub.orcid.org/v3.0/expanded-search/?q='+encodeURIComponent(q)+'&rows='+n,10000);
 return normalizeRows((d['expanded-result']||[]).slice(0,n).map(x=>({title:[x['given-names'],x['family-name']].filter(Boolean).join(' '),url:x['orcid-id']?'https://orcid.org/'+x['orcid-id']:'',description:clean([x['institution-name'],x['email']].filter(Boolean).join(' — ')),content:clean([x['given-names'],x['family-name'],x['institution-name']].filter(Boolean).join(' ')),authority:19})),'ORCID');
}
async function hfSearch(q,n=20){
 const d=await requestJsonPublic('https://huggingface.co/api/models?search='+encodeURIComponent(q)+'&limit='+n,11000);
 return normalizeRows((d||[]).slice(0,n).map(x=>({title:x.id||'Hugging Face model',url:x.id?'https://huggingface.co/'+x.id:'',description:clean([x.pipeline_tag,x.library_name,x.downloads?'دانلود: '+x.downloads:''].filter(Boolean).join(' — ')),content:x.id||'',authority:20})),'Hugging Face');
}
async function hfDatasetSearch(q,n=20){
 const d=await requestJsonPublic('https://huggingface.co/api/datasets?search='+encodeURIComponent(q)+'&limit='+n,11000);
 return normalizeRows((d||[]).slice(0,n).map(x=>({title:x.id||'Hugging Face dataset',url:x.id?'https://huggingface.co/datasets/'+x.id:'',description:clean([x.description,x.downloads?'دانلود: '+x.downloads:''].filter(Boolean).join(' — ')),content:x.id||x.description||'',authority:20})),'Hugging Face Datasets');
}
async function openmlSearch(q,n=20){
 const d=await requestJsonPublic('https://www.openml.org/api/v1/json/data/list/data_name/'+encodeURIComponent(q)+'?limit='+n,10000).catch(()=>null);
 const rows=d?.data_set_description||[];
 return normalizeRows((Array.isArray(rows)?rows:[]).slice(0,n).map(x=>({title:x.name||'OpenML dataset',url:x.did?'https://www.openml.org/d/'+x.did:'https://www.openml.org/search?type=data&q='+encodeURIComponent(q),description:clean([x.version?'نسخه '+x.version:'',x.status].filter(Boolean).join(' — ')),content:x.name||'',authority:19})),'OpenML');
}
async function devToSearch(q,n=20){
 const d=await requestJsonPublic('https://dev.to/api/articles?per_page='+n+'&page=1&tag='+encodeURIComponent(tokens(q)[0]||''),10000);
 return normalizeRows((d||[]).slice(0,n).map(x=>({title:x.title||'DEV article',url:x.url||'',description:clean([x.description,x.tag_list?.join(', ')].filter(Boolean).join(' — ')),content:x.description||x.title||'',publishedAt:x.published_at||'',authority:17})),'DEV Community');
}
async function blueskySearch(q,n=20){
 const d=await requestJsonPublic('https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q='+encodeURIComponent(q)+'&limit='+Math.min(100,n),10000);
 return normalizeRows((d.posts||[]).slice(0,n).map(x=>({title:clean(x.record?.text||'پست Bluesky').slice(0,140),url:x.uri?'https://bsky.app/profile/'+(x.author?.handle||x.author?.did)+'/post/'+String(x.uri).split('/').pop():'',description:clean(x.record?.text||''),content:clean(x.record?.text||''),publishedAt:x.record?.createdAt||'',authority:14})),'Bluesky');
}
async function mastodonSearch(q,n=20){
 const d=await requestJsonPublic('https://mastodon.social/api/v2/search?q='+encodeURIComponent(q)+'&type=statuses&resolve=true&limit='+Math.min(40,n),10000);
 return normalizeRows((d.statuses||[]).slice(0,n).map(x=>({title:clean(stripHtml(x.content||'')).slice(0,140),url:x.url||'',description:clean(stripHtml(x.content||'')),content:clean(stripHtml(x.content||'')),publishedAt:x.created_at||'',authority:14})),'Mastodon');
}
async function stackExchangeSearch(q,n=20){
 const d=await requestJsonPublic('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q='+encodeURIComponent(q)+'&site=stackoverflow&pagesize='+Math.min(100,n),10000);
 return normalizeRows((d.items||[]).slice(0,n).map(x=>({title:x.title||'Stack Overflow',url:x.link||'',description:clean([x.answer_count?'پاسخ: '+x.answer_count:'',x.is_answered?'پاسخ‌داده‌شده':''].filter(Boolean).join(' — ')),content:x.title||'',publishedAt:x.creation_date?new Date(x.creation_date*1000).toISOString():'',authority:21})),'Stack Overflow API');
}
async function packageRegistrySearch(q,n=20){
 const [p,npm,crates]=await Promise.allSettled([
  requestJsonPublic('https://pypi.org/pypi/'+encodeURIComponent(tokens(q)[0]||q)+'/json',8000),
  requestJsonPublic('https://registry.npmjs.org/-/v1/search?text='+encodeURIComponent(q)+'&size='+Math.min(20,n),8000),
  requestJsonPublic('https://crates.io/api/v1/crates?q='+encodeURIComponent(q)+'&per_page='+Math.min(20,n),8000)
 ]);
 const rows=[];
 if(p.status==='fulfilled'&&p.value?.info)rows.push({title:p.value.info.name,url:p.value.info.project_url||p.value.info.home_page||'',description:p.value.info.summary||'',content:p.value.info.description||p.value.info.summary||'',authority:20,source:'PyPI'});
 if(npm.status==='fulfilled')rows.push(...(npm.value.objects||[]).slice(0,n).map(x=>({title:x.package?.name||'npm',url:x.package?.links?.npm||'',description:x.package?.description||'',content:x.package?.readme||x.package?.description||'',authority:20,source:'npm Registry'})));
 if(crates.status==='fulfilled')rows.push(...(crates.value.crates||[]).slice(0,n).map(x=>({title:x.name||'crates.io',url:x.id?'https://crates.io/crates/'+x.id:'',description:x.description||'',content:x.description||'',authority:20,source:'crates.io'})));
 return normalizeRows(rows,'Package Registries');
}


async function sportsSearch(q,n=20){
 const d=await requestJsonPublic('https://www.thesportsdb.com/api/v1/json/3/search_all_leagues.php?l='+encodeURIComponent(q),9000).catch(()=>null);
 const rows=(d?.countrys||d?.leagues||[]).slice(0,n).map(x=>({title:x.strLeague||x.strSport||'Sports result',url:x.strWebsite||('https://www.thesportsdb.com/'),description:clean([x.strSport,x.strCountry,x.strLeagueAlternate].filter(Boolean).join(' — ')),content:clean([x.strLeague,x.strSport,x.strCountry].filter(Boolean).join(' ')),authority:18,source:'TheSportsDB'}));
 return normalizeRows(rows,'TheSportsDB');
}
async function tvMazeSearch(q,n=20){
 const d=await requestJsonPublic('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q),9000);
 return normalizeRows((d||[]).slice(0,n).map(x=>({title:x.show?.name||'TV show',url:x.show?.url||'',description:clean([x.show?.type,x.show?.language,x.show?.premiered,x.show?.status].filter(Boolean).join(' — ')),content:stripHtml(x.show?.summary||x.show?.name||''),publishedAt:x.show?.premiered||'',authority:19,source:'TVmaze'})),'TVmaze');
}
async function musicBrainzSearch(q,n=20){
 const d=await requestJsonPublic('https://musicbrainz.org/ws/2/release/?query='+encodeURIComponent(q)+'&fmt=json&limit='+Math.min(100,n),10000);
 return normalizeRows((d.releases||[]).slice(0,n).map(x=>({title:x.title||'Music release',url:x.id?'https://musicbrainz.org/release/'+x.id:'',description:clean([x['artist-credit']?.map(a=>a.name).join(', '),x.date,x.country].filter(Boolean).join(' — ')),content:x.title||'',publishedAt:x.date||'',authority:18,source:'MusicBrainz'})),'MusicBrainz');
}
async function metMuseumSearch(q,n=20){
 const d=await requestJsonPublic('https://collectionapi.metmuseum.org/public/collection/v1/search?q='+encodeURIComponent(q),10000);
 const ids=(d?.objectIDs||[]).slice(0,n);
 const parts=await Promise.all(ids.slice(0,Math.min(20,ids.length)).map(id=>requestJsonPublic('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+id,7000).catch(()=>null)));
 return normalizeRows(parts.filter(Boolean).map(x=>({title:x.title||'Museum object',url:x.objectURL||'',description:clean([x.artistDisplayName,x.objectDate,x.culture,x.department].filter(Boolean).join(' — ')),content:clean([x.title,x.medium,x.creditLine,x.objectDate].filter(Boolean).join(' ')),publishedAt:x.objectDate||'',authority:21,source:'The Met Museum'})),'The Met Museum');
}
async function nasaSearch(q,n=20){
 const d=await requestJsonPublic('https://images-api.nasa.gov/search?q='+encodeURIComponent(q)+'&media_type=image,video&page_size='+Math.min(100,n),10000);
 return normalizeRows((d.collection?.items||[]).slice(0,n).map(x=>({title:x.data?.[0]?.title||'NASA media',url:x.links?.[0]?.href||'',description:clean(x.data?.[0]?.description||''),content:clean(x.data?.[0]?.description||x.data?.[0]?.title||''),publishedAt:x.data?.[0]?.date_created||'',authority:22,source:'NASA Images',type:x.data?.[0]?.media_type==='image'?'image':'video',imageUrl:x.links?.[0]?.href||undefined})),'NASA Images');
}
async function openFoodFactsSearch(q,n=20){
 const d=await requestJsonPublic('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+'&json=1&page_size='+Math.min(100,n),10000);
 return normalizeRows((d.products||[]).slice(0,n).map(x=>({title:x.product_name||'Food product',url:x.url||'',description:clean([x.brands,x.categories,x.countries].filter(Boolean).join(' — ')),content:clean([x.product_name,x.ingredients_text,x.categories].filter(Boolean).join(' ')),authority:16,source:'Open Food Facts'})),'Open Food Facts');
}
async function mealDbSearch(q,n=20){
 const d=await requestJsonPublic('https://www.themealdb.com/api/json/v1/1/search.php?s='+encodeURIComponent(q),9000);
 return normalizeRows((d.meals||[]).slice(0,n).map(x=>({title:x.strMeal||'Recipe',url:'https://www.themealdb.com/meal/'+x.idMeal,description:clean([x.strCategory,x.strArea,x.strTags].filter(Boolean).join(' — ')),content:clean([x.strMeal,x.strInstructions].filter(Boolean).join(' ')),authority:17,source:'TheMealDB'})),'TheMealDB');
}
async function openStreetMapSearch(q,n=20){
 const d=await requestJsonPublic('https://nominatim.openstreetmap.org/search?format=jsonv2&q='+encodeURIComponent(q)+'&limit='+Math.min(50,n),10000);
 return normalizeRows((d||[]).slice(0,n).map(x=>({title:x.display_name||'OpenStreetMap place',url:x.osm_id?'https://www.openstreetmap.org/'+x.osm_type+'/'+x.osm_id:'https://www.openstreetmap.org/',description:clean([x.type,x.category,x.address?.city,x.address?.country].filter(Boolean).join(' — ')),content:x.display_name||'',authority:17,source:'OpenStreetMap'})),'OpenStreetMap');
}

function intentOf(q){const s=clean(q).toLocaleLowerCase();if(/^(how|why|what|who|when|where|چگونه|چرا|چیست|چه کسی|کی|کجا)/i.test(s))return 'answer';if(isNews(s))return 'news';if(isResearch(s))return 'research';if(isCode(s))return 'code';if(/خرید|قیمت|فروشگاه|product|buy|price/i.test(s))return 'commerce';return 'web'}
function intentBoost(row,q){const intent=intentOf(q),s=String(row.source||'').toLocaleLowerCase(),u=String(row.url||'').toLocaleLowerCase();if(intent==='answer')return /wikipedia|wikidata|nih.gov|who.int|britannica/i.test(s+' '+u)?10:0;if(intent==='commerce')return /archive|github/i.test(s)?-3:0;if(intent==='research')return /pubmed|europe pmc|arxiv|semantic scholar|crossref|openalex/i.test(s)?12:0;if(intent==='code')return /github|stack overflow|stack exchange/i.test(s)?12:0;return 0}
function languageBoost(row,q){const fa=/[\u0600-\u06ff]/.test(q),txt=[row.title,row.description,row.content].join(' ');const rowFa=/[\u0600-\u06ff]/.test(txt);return fa===rowFa?4:0}
function domainAuthority(url){try{const h=new URL(url).hostname.toLocaleLowerCase();if(/\.gov(?:\.|$)|\.gov\.[a-z]{2}$/.test(h))return 14;if(/\.edu(?:\.|$)|\.ac\.[a-z]{2}$/.test(h))return 11;if(/who.int|nih.gov|nature.com|science.org|ieee.org|acm.org/.test(h))return 10;if(/wikipedia.org|wikidata.org/.test(h))return 6;return 0}catch(_){return 0}}
function topicalAuthority(row,q){const s=String(row.source||'').toLocaleLowerCase(),u=String(row.url||'').toLocaleLowerCase(),x=clean(q).toLocaleLowerCase();if(isNews(x)&&/irna|isna|mehr|khabaronline|bbc|gdelt|reuters|apnews|theverge|techcrunch|arstechnica/.test(s+' '+u))return 9;if(isResearch(x)&&/pubmed|europe pmc|arxiv|semantic scholar|crossref|openalex|nature|science|ieee|acm/.test(s+' '+u))return 9;if(isCode(x)&&/github|stackoverflow|stack exchange/.test(s+' '+u))return 9;if(/اقتصاد|دلار|بورس|طلا|نفت|رمزارز|ارز دیجیتال/.test(x)&&/irna|isna|mehr|khabaronline|wikidata|gdelt/.test(s+' '+u))return 6;return 0}
function enhancedQualityScore(row,q){return qualityScore(row,q)+intentBoost(row,q)+languageBoost(row,q)+domainAuthority(row.url||'')+topicalAuthority(row,q)}
function freshnessScore(row,q){if(!row.publishedAt)return 0;const t=Date.parse(row.publishedAt);if(!Number.isFinite(t))return 0;const ageH=Math.max(0,(Date.now()-t)/3600000);if(isNews(q))return Math.max(0,40-ageH*1.2);return Math.max(0,10-ageH/72)}
function parsePublishedMs(row){const raw=row?.publishedAt||row?.date||row?.timestamp||'';const t=Date.parse(String(raw));return Number.isFinite(t)?t:0}
function newsSourceTrust(row){
 const s=String(row?.source||'').toLocaleLowerCase(),u=String(row?.url||'').toLocaleLowerCase();
 if(/reuters|ap news|associated press/.test(s+' '+u))return 24;
 if(/irna|isna|mehr news|khabaronline|bbc|google news|gdelt/.test(s+' '+u))return 19;
 if(/coindesk|cointelegraph|decrypt|blockworks|bitcoin magazine|the block/.test(s+' '+u))return 19;
 if(/techcrunch|ars technica|the verge/.test(s+' '+u))return 16;
 if(/hacker news/.test(s+' '+u))return 5;
 if(/wikipedia|wikidata|openalex|crossref|pubmed|europe pmc|internet archive/.test(s+' '+u))return -18;
 return 0;
}
function newsFreshness(row,q){if(!isNews(q))return 0;const t=parsePublishedMs(row);if(!t)return -8;const ageH=(Date.now()-t)/3600000;if(ageH< -2)return -20;return Math.max(-35,70-Math.max(0,ageH)*2.2)}
function newsRelevance(row,q){
 if(!isNews(q))return 0;
 const qt=new Set(newsTopicTokens(q)),title=new Set(tokens(row?.title||'')),desc=new Set(tokens(row?.description||'')),body=new Set(tokens(row?.content||''));
 if(!qt.size)return 0;
 let th=0,dh=0,bh=0;for(const t of qt){if(title.has(t))th++;if(desc.has(t))dh++;if(body.has(t))bh++;}
 const crypto=/ارز دیجیتال|رمزارز|رمز ارز|cryptocurrency|crypto|bitcoin|بیت.?کوین|ethereum|اتریوم|تتر/i.test(q);
 const raw=String([row?.title,row?.description,row?.content].join(' '));
 const cryptoHit=crypto&&/bitcoin|ethereum|crypto|blockchain|stablecoin|defi|web3|بیت.?کوین|اتریوم|تتر|رمزارز/i.test(raw)?18:0;
 return th*18+dh*6+Math.min(bh,5)*2+cryptoHit;
}
function newsPenalty(row){const s=String(row?.source||'').toLocaleLowerCase(),u=String(row?.url||'').toLocaleLowerCase(),t=String(row?.title||'').toLocaleLowerCase();let p=0;if(/tag|category|search|archive|author|login|privacy|terms/.test(u))p-=14;if(/wikipedia|wikidata|internet archive/.test(s))p-=28;if(/sponsored|advertisement|promo|opinion/.test(t))p-=7;return p}

function reciprocalRankFusion(groups){const map=new Map();groups.forEach(group=>group.forEach((r,i)=>{const key=canonicalUrl(r.url)||clean(r.title).toLocaleLowerCase();if(!key)return;const x=map.get(key)||{row:r,rrf:0,appearances:0};x.rrf+=1/(60+i+1);x.appearances++;if((r.content||'').length>(x.row.content||'').length)x.row=r;map.set(key,x)}));return [...map.values()].map(x=>({...x.row,searchScore:Number(x.row.searchScore||0)+x.rrf*100+x.appearances*3}))}
async function sourceHealth(url){try{const t=await cachedRequestText(url,3500);return {ok:true,bytes:String(t).length}}catch(e){return {ok:false,error:e?.message||String(e)}}}
function isResearch(q){return /doi|paper|research|article|مقاله|پژوهش|علمی|دانشگاه|تحقیق/i.test(q)}
function isNews(q){
 const s=clean(q).toLocaleLowerCase();
 const explicitNews=/(?:خبر|اخبار|خبرها|خبر فوری|سرتیتر|headline|headlines|news|breaking)/i.test(s);
 if(explicitNews)return true;
 if(/(?:آخرین|جدیدترین|latest|recent)/i.test(s)&&/(?:تحولات|رویدادها|گزارش‌ها|وضعیت جهانی|developments|updates|events)/i.test(s))return true;
 return false;
}
function isCode(q){return /code|کد|javascript|python|api|error|خطا|programming/i.test(q)}
function temporalIntent(q){const s=clean(q).toLocaleLowerCase();return /امروز|الان|اکنون|فعلی|فعلاً|آخرین|جدیدترین|latest|today|now|current|breaking/i.test(s)?'fresh':/دیروز|هفته گذشته|ماه گذشته|سال گذشته|yesterday|last week|last month|last year/i.test(s)?'historical':'timeless'}
function temporalBoost(row,q){const mode=temporalIntent(q);if(!row.publishedAt)return mode==='fresh'?-6:0;const t=Date.parse(row.publishedAt);if(!Number.isFinite(t))return 0;const ageH=Math.max(0,(Date.now()-t)/3600000);if(mode==='fresh')return Math.max(0,55-ageH*1.6);if(mode==='historical')return ageH>168?8:0;return Math.max(0,6-ageH/720)}
function sourceGroup(source){const s=String(source||'').toLocaleLowerCase();if(/irna|isna|mehr|khabaronline|bbc|gdelt|techcrunch|verge|ars technica|coindesk|cointelegraph|decrypt|blockworks|bitcoin magazine|the block/.test(s))return 'news';if(/pubmed|europe pmc|arxiv|semantic scholar|crossref|openalex/.test(s))return 'research';if(/github|stack overflow|stack exchange|hacker news/.test(s))return 'code';if(/wikipedia|wikidata/.test(s))return 'reference';if(/archive/.test(s))return 'archive';return 'web'}
function adaptiveVariants(q){const base=queryVariants(q);const intent=intentOf(q);const extras=[];if(intent==='news')extras.push(clean(q)+' latest news',clean(q)+' today',clean(q)+' ایران',clean(q)+' خبر');if(intent==='research')extras.push(clean(q)+' systematic review',clean(q)+' primary research');if(intent==='code')extras.push(clean(q)+' documentation',clean(q)+' repository');if(intent==='answer')extras.push(clean(q)+' explanation',clean(q)+' official');return [...new Set([...base,...extras])].slice(0,6)}
function provenance(row){return {source:row.source||'unknown',url:canonicalUrl(row.url)||'',publishedAt:row.publishedAt||null,authority:Number(row.authority||0),group:sourceGroup(row.source)}}
function evidenceClusters(rows,q){const qt=new Set(tokens(q));const clusters=new Map();for(const r of rows){const key=tokens(r.title||'').filter(t=>qt.has(t)).slice(0,3).join('|')||sourceGroup(r.source);const arr=clusters.get(key)||[];arr.push(r);clusters.set(key,arr)}return [...clusters.values()].filter(x=>x.length>1).map(x=>({size:x.length,sources:[...new Set(x.map(r=>r.source).filter(Boolean))],agreement:x.length>=3?'multi-source':'limited'}))}
function calibratedAnswer(q,rows,news=false){return extractiveAnswer(q,rows,news);}

async function cryptoPrice(q,n=8){
  const s=clean(q).toLocaleLowerCase();
  const isBtc=/بیت\s*کوی?ین|بیت‌کوی?ین|btc|bitcoin/.test(s);
  const isEth=/اتریوم|ethereum|eth/.test(s);
  if(!isBtc&&!isEth)return [];
  const ids=[isBtc?'bitcoin':'',isEth?'ethereum':''].filter(Boolean).join(',');
  const d=await requestJsonPublic('https://api.coingecko.com/api/v3/simple/price?ids='+encodeURIComponent(ids)+'&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true',10000);
  const rows=[];
  if(isBtc&&d.bitcoin?.usd!=null)rows.push({title:'قیمت بیت‌کوین',url:'https://www.coingecko.com/en/coins/bitcoin',description:'قیمت زنده از CoinGecko',content:'قیمت فعلی بیت‌کوین: '+Number(d.bitcoin.usd).toLocaleString('en-US')+' دلار آمریکا؛ تغییر ۲۴ ساعت: '+(Number(d.bitcoin.usd_24h_change||0).toFixed(2))+'٪',publishedAt:d.bitcoin.last_updated_at?new Date(d.bitcoin.last_updated_at*1000).toISOString():undefined,authority:30,source:'CoinGecko'});
  if(isEth&&d.ethereum?.usd!=null)rows.push({title:'قیمت اتریوم',url:'https://www.coingecko.com/en/coins/ethereum',description:'قیمت زنده از CoinGecko',content:'قیمت فعلی اتریوم: '+Number(d.ethereum.usd).toLocaleString('en-US')+' دلار آمریکا؛ تغییر ۲۴ ساعت: '+(Number(d.ethereum.usd_24h_change||0).toFixed(2))+'٪',publishedAt:d.ethereum.last_updated_at?new Date(d.ethereum.last_updated_at*1000).toISOString():undefined,authority:30,source:'CoinGecko'});
  return normalizeRows(rows,'CoinGecko');
}
async function dollarPrice(){
  const d=await requestJsonPublic('https://nerkhara.com/api/v1/latest/usd.json',10000);
  const item=d?.item;
  if(!item||item.price==null) return [];
  return normalizeRows([{title:'قیمت دلار آمریکا در بازار آزاد',url:item.page?.fa||'https://nerkhara.com/dollar/',description:'نرخ زنده بازار آزاد تهران از NerkhAra',content:'قیمت فعلی دلار: '+Number(item.price).toLocaleString('fa-IR')+' تومان؛ تغییر ۲۴ ساعت: '+Number(item.change_pct||0).toLocaleString('fa-IR',{maximumFractionDigits:2})+'٪؛ بروزرسانی: '+String(item.updated_utc||d.generated_utc||''),publishedAt:item.updated_utc,authority:30,source:'NerkhAra'}],'NerkhAra');
}
function extractiveAnswer(q,rows,news=false){
  let usable=rows.filter(r=>String(r.description||r.content||'').trim().length>20);
  const ql=String(q||'').toLowerCase();
  const cryptoIntent=/(ارز دیجیتال|رمزارز|رمز ارز|بیت کوین|بیت‌کوین|اتریوم|کریپتو|crypto|cryptocurrency|bitcoin|ethereum|btc|eth)/i.test(ql);
  if(news&&cryptoIntent){
    const cryptoRe=/(crypto|cryptocurrency|bitcoin|ethereum|btc|eth|blockchain|defi|web3|stablecoin|token|exchange|nasdaq|kraken|coinbase|bybit|coin|رمزارز|بیت.?کوین|اتریوم|بلاک.?چین|صرافی|توکن|دیفای|وب۳)/i;
    const cryptoRows=usable.filter(r=>cryptoRe.test(String(r.title||'')+' '+String(r.description||r.content||'')));
    if(cryptoRows.length)usable=cryptoRows;else usable=[];
  }
  usable=usable.filter(r=>!/(anthropic|corporate structure|long-term benefit trust|harvard law professor|فارسیEnglishTürkçe|استانداردبزرگکوچک)/i.test(String(r.title||'')+' '+String(r.description||r.content||'')));
  usable=usable.slice(0,8);
  if(!usable.length)return '';
  return usable.slice(0,4).map((r,i)=>{
    const title=cleanNewsText(r.title||'بدون عنوان')||'بدون عنوان';
    const body=cleanNewsSnippet(r.description||r.content||'',320).replace(/^(?:[-–—•]+\s*)+/, '');
    return (i+1)+') '+title+(body?' — '+body:'');
  }).join('\n');
}
export const shaynIndependentSearchCore={
 id:'shayn-independent-search-core',name:'Shayn Independent Search Engine',
 async search(q,options={}){
    q=clean(q);if(!q)return {ok:false,results:[],providers:[],independent:true,live:false,diagnostics:[]};
    await hydrateMemoryState();const cacheKey=normalizeQuery(q)+'|'+String(options.max_results||10000);const forceLive=options.forceLive===true||Number(options.cacheTtlMs)===0;const cached=forceLive?null:await cacheGetPersistent(cacheKey);if(cached)return {...cached,cacheHit:true};
    const requested=Math.max(5,Math.min(10000,Number(options.max_results)||10000));
    const news=isNews(q),research=isResearch(q),code=isCode(q),intent=intentOf(q),imageIntent=/(عکس|تصویر|عکس\\s*نشان|نشون|نمایش|image|photo|picture)/i.test(q)&&!/(بساز|تولید|ایجاد|نقاشی|پوستر)/i.test(q),priceIntent=/(قیمت|نرخ|چنده|چند(?:ه| است)?|ارزش|price|rate)/i.test(q),cryptoPriceIntent=priceIntent&&/(بیت\\s*کوی?ین|بیت‌کوی?ین|btc|bitcoin|اتریوم|ethereum|eth|رمزارز|ارز دیجیتال|کریپتو)/i.test(q),dollarPriceIntent=priceIntent&&/(دلار|usd|dollar)/i.test(q),queryForNews=news?expandNewsQuery(q):q;
    const diagnostics=[],jobs=[];const addJob=(name,fn)=>jobs.push({name,fn});
    if(cryptoPriceIntent){addJob('CoinGecko Crypto Price',()=>cryptoPrice(q,Math.min(8,Math.max(2,requested))));}
    if(dollarPriceIntent&&!cryptoPriceIntent){addJob('NerkhAra USD Free Market',()=>dollarPrice());}
    if(imageIntent){addJob('Wikimedia Commons Images',()=>commonsImages(q,Math.min(8,Math.max(3,requested))));addJob('Openverse Images',()=>openverseImages(q,Math.min(8,Math.max(3,requested))));}
    if(/youtube|یوتیوب|ویدئو|ویدیو/i.test(q)) addJob('YouTube',()=>youtubeSearch(q,Math.min(10,Math.max(4,requested))));
    if(/aparat|آپارات/i.test(q)) addJob('Aparat',()=>aparatSearch(q,Math.min(10,Math.max(4,requested))));
    if(/instagram|اینستاگرام|اینستا/i.test(q)) addJob('Instagram',()=>instagramSearch(q,Math.min(10,Math.max(4,requested))));
    if(/vimeo|ویمئو/i.test(q)) addJob('Vimeo',()=>vimeoSearch(q,Math.min(10,Math.max(4,requested))));
    if(/dailymotion|دیلی موشن/i.test(q)) addJob('Dailymotion',()=>dailymotionSearch(q,Math.min(10,Math.max(4,requested))));
    if(/reddit|ردیت/i.test(q)) addJob('Reddit',()=>redditSearch(q,Math.min(10,Math.max(4,requested))));
    if(/pinterest|پینترست/i.test(q)) addJob('Pinterest',()=>pinterestSearch(q,Math.min(10,Math.max(4,requested))));
    if(/ورزش|فوتبال|بسکتبال|تنیس|والیبال|sport|football|soccer|basketball|tennis|olympic|المپیک/i.test(q)) addJob('TheSportsDB',()=>sportsSearch(q,Math.min(30,Math.max(8,requested))));
    if(/فوتبالیست|بازیکن فوتبال|مربی فوتبال|footballer|soccer player|football player|coach/i.test(q)) addJob('Wikidata Football People',()=>footballPeopleSearch(q,Math.min(30,Math.max(8,requested))));
    if(/فوتبالیست|بازیکن فوتبال|مربی فوتبال|footballer|soccer player|football player|coach|اطلاعات.*شخص|زندگینامه|بیوگرافی|چهره مشهور|افراد مشهور|بازیگر|actor|actress|celebrity/i.test(q)) addJob('Wikipedia People Multilingual',()=>wikipediaPeople(q,Math.min(40,Math.max(12,requested))));
    if(/فیلم|سینما|سریال|بازیگر|movie|film|cinema|tv show|series|actor/i.test(q)) addJob('TVmaze',()=>tvMazeSearch(q,Math.min(30,Math.max(8,requested))));
    if(/بازیگر|هنرمند|کارگردان|ستاره سینما|actor|actress|director|film star/i.test(q)) addJob('Wikidata Actors',()=>actorPeopleSearch(q,Math.min(30,Math.max(8,requested))));
    if(/موسیقی|آهنگ|خواننده|album|song|music|artist/i.test(q)) addJob('MusicBrainz',()=>musicBrainzSearch(q,Math.min(30,Math.max(8,requested))));
    if(/هنر|موزه|تابلو|نقاشی|art|museum|painting|artist/i.test(q)) addJob('The Met Museum',()=>metMuseumSearch(q,Math.min(20,Math.max(6,requested))));
    if(/ناسا|فضا|سیاره|ستاره|کهکشان|nasa|space|planet|star|galaxy/i.test(q)) addJob('NASA Images',()=>nasaSearch(q,Math.min(30,Math.max(8,requested))));
    if(/غذا|غذایی|محصول غذایی|خوراک|food|recipe|meal|غذا درست|آشپزی/i.test(q)) {addJob('Open Food Facts',()=>openFoodFactsSearch(q,Math.min(30,Math.max(8,requested))));addJob('TheMealDB',()=>mealDbSearch(q,Math.min(20,Math.max(6,requested))));}
    if(/مکان|آدرس|شهر|جاذبه|گردشگری|سفر|place|address|city|tourism|travel|attraction/i.test(q)) addJob('OpenStreetMap',()=>openStreetMapSearch(q,Math.min(30,Math.max(8,requested))));

    if(!news&&!imageIntent&&!cryptoPriceIntent&&!dollarPriceIntent){
      addJob('Open Library',()=>openLibrarySearch(q,Math.min(30,Math.max(8,requested))));
      addJob('Wiktionary',()=>wiktionarySearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Wikisource',()=>wikisourceSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Library of Congress',()=>locSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Project Gutenberg',()=>gutenbergSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Zenodo',()=>zenodoSearch(q,Math.min(30,Math.max(8,requested))));
      addJob('DOAJ',()=>doajSearch(q,Math.min(30,Math.max(8,requested))));
      addJob('DataCite',()=>dataCiteSearch(q,Math.min(30,Math.max(8,requested))));
      addJob('ORCID',()=>orcidSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Hugging Face',()=>hfSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Hugging Face Datasets',()=>hfDatasetSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('DEV Community',()=>devToSearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Bluesky',()=>blueskySearch(q,Math.min(20,Math.max(6,requested))));
      addJob('Mastodon',()=>mastodonSearch(q,Math.min(20,Math.max(6,requested))));
      if(code)addJob('Stack Overflow API',()=>stackExchangeSearch(q,Math.min(40,Math.max(8,requested))));
      if(code)addJob('Package Registries',()=>packageRegistrySearch(q,Math.min(20,Math.max(6,requested))));
    }
    if(!news&&!imageIntent&&!cryptoPriceIntent&&!dollarPriceIntent){addJob('Wikipedia',()=>wikipedia(q,Math.min(50,Math.max(10,requested))));addJob('Wikidata',()=>wikidata(q,Math.min(50,Math.max(8,requested))));addJob('DBpedia People & Entities',()=>dbpediaPeople(q,Math.min(20,Math.max(6,requested))));addJob('OpenAlex',()=>openalex(q,Math.min(100,Math.max(10,requested))));addJob('Internet Archive',()=>internetArchive(q,Math.min(50,Math.max(8,requested))));}
    if(news){['Reuters','Associated Press','BBC Technology','TechCrunch','The Verge'].forEach(site=>addJob(site+' discovery',()=>googleNewsRss('site:'+site.toLowerCase().replace(/\s+/g,'')+' '+queryForNews,Math.min(12,Math.max(5,requested)))));addJob('GDELT expanded',()=>gdelt(queryForNews,Math.min(100,Math.max(20,requested))));addJob('GDELT original',()=>gdelt(q,Math.min(60,Math.max(15,requested))));addJob('Direct News Feeds',()=>directNewsSources(queryForNews,Math.min(30,Math.max(15,requested))));addJob('Google News RSS',()=>googleNewsRss(queryForNews,Math.min(30,Math.max(10,requested))));addJob('Google News Multi-query',()=>googleNewsMultiQuery(q,Math.min(40,Math.max(20,requested))));const parallelNewsVariants=newsSearchVariants(q).slice(0,3);parallelNewsVariants.forEach((v,i)=>{addJob('Google News parallel '+(i+1),()=>googleNewsRss(v,Math.min(18,Math.max(8,requested))));if(i===0)addJob('GDELT parallel '+(i+1),()=>gdelt(v,Math.min(25,Math.max(10,requested))));});}
    if(research){addJob('Crossref',()=>crossref(q,Math.min(100,Math.max(10,requested))));addJob('Europe PMC',()=>europePmc(q,Math.min(100,Math.max(10,requested))));addJob('PubMed',()=>pubmed(q,Math.min(100,Math.max(10,requested))));addJob('arXiv',()=>arxiv(q,Math.min(100,Math.max(10,requested))));addJob('Semantic Scholar',()=>semanticScholar(q,Math.min(100,Math.max(10,requested))));}
    if(code){addJob('Stack Overflow',()=>stackExchange(q,Math.min(100,Math.max(10,requested))));addJob('Stack Exchange Network',()=>stackNetwork(q,Math.min(50,Math.max(10,requested))));addJob('GitHub Public Repositories',()=>githubSearch(q,Math.min(100,Math.max(10,requested))));addJob('Hacker News',()=>hackerNews(q,Math.min(100,Math.max(10,requested))));addJob('npm Registry',()=>npmSearch(q,Math.min(50,Math.max(10,requested))));addJob('MDN Web Docs',()=>mdnSearch(q,Math.min(30,Math.max(8,requested))));}
    if(!imageIntent&&!cryptoPriceIntent&&!dollarPriceIntent&&(intent==='web'||intent==='answer')){addJob('Wikimedia broad',()=>wikipedia(queryVariants(q)[0],Math.min(40,Math.max(12,requested))));}
    if(!cryptoPriceIntent&&!dollarPriceIntent&&intent==='web'){addJob('Hacker News broad',()=>hackerNews(q,Math.min(40,Math.max(8,requested))));}
    if(!cryptoPriceIntent&&!dollarPriceIntent&&/نرخ|قیمت|داده|statistics|statistic|data/i.test(q)){addJob('Wikidata data',()=>wikidata(q,Math.min(60,Math.max(12,requested))));}
    const variants=adaptiveVariants(q);if(variants.length>1&&!news&&!imageIntent&&!cryptoPriceIntent&&!dollarPriceIntent){addJob('Multi-query Wikipedia',async()=>{const parts=await Promise.all(variants.slice(1,4).map(v=>wikipedia(v,12).catch(()=>[])));return parts.flat()});}if(variants.length>1&&news&&!cryptoPriceIntent){addJob('Multi-query GDELT',async()=>{const parts=await Promise.all(variants.slice(0,12).map(v=>gdelt(v,Math.min(50,Math.max(12,requested))).catch(()=>[])));return parts.flat()})}
    const settled=await runParallelSearchJobs(jobs,news?18000:6500),live=[];
    settled.forEach((x,i)=>{if(!x){diagnostics.push({source:jobs[i].name,status:'pending'});return;}if(x.status==='fulfilled'){const rows=Array.isArray(x.value)?x.value:[];live.push(...rows);diagnostics.push({source:jobs[i].name,status:'success',count:rows.length});}else diagnostics.push({source:jobs[i].name,status:'failed',error:x.reason?.message||String(x.reason)});});if(settled.timedOut)diagnostics.push({source:'search scheduler',status:'partial-results-deadline'});
    const local=await allDocs(5000);const corpusForDf=[...local,...live];rebuildTermDf(corpusForDf);await buildLocalIndex(local);const localIds=localCandidateIds(q);let normalized=normalizeRows([...live,...local],'Shayn').map(r=>({...r,url:canonicalUrl(r.url)}));if(news)normalized=normalized.filter(r=>isNewsSource(r)&&!isCorruptNewsRow(r)&&newsTopicMatch(r,q));domainStats(normalized);rebuildTermDf(normalized);
    const sourceGroups=[...new Set(normalized.map(r=>sourceGroup(r.source)))].map(g=>normalized.filter(r=>sourceGroup(r.source)===g)).filter(Boolean);
    const fused=reciprocalRankFusion(sourceGroups.length?sourceGroups:[normalized]);
    const ranked=dedupe(fused.map(r=>({...r,searchScore:enhancedQualityScore(r,q)+(localIds.get(r.id||canonicalUrl(r.url))||0)*6+freshnessScore(r,q)+temporalBoost(r,q)+(news?newsFreshness(r,q)+newsRelevance(r,q)+newsSourceTrust(r)+newsPenalty(r):0)}))).sort((a,b)=>b.searchScore-a.searchScore);
    const diversified=diversify(ranked).slice(0,Math.min(requested,500)),enriched=await enrichTop(diversified,news?10:4);
    const final=dedupe(enriched.filter(r=>!news||(!isCorruptNewsRow(r)&&newsTopicMatch(r,q))).map(r=>({...r,searchScore:enhancedQualityScore(r,q)+bm25Score(r,q,Math.max(100,normalized.length))+freshnessScore(r,q)+temporalBoost(r,q)+entityMatch(r,q)*10+semanticCoverage(r,q)+phraseMatch(r,q)+fieldBoost(r,q)+domainReputation(r)+authorityConfidence(r)+sourceHealthBoost(r)+domainRisk(r)+urlQuality(r)+(news?newsFreshness(r,q)+newsRelevance(r,q)+newsSourceTrust(r)+newsPenalty(r):0)}))).sort((a,b)=>b.searchScore-a.searchScore).slice(0,Math.min(requested,200));
    await putDocs(final);const providers=[...new Set(final.map(x=>x.source).filter(Boolean))];
    const contradictions=contradictionSignals(final,q);const diversityBonus=sourceDiversityBonus(final);const result={ok:final.length>0,query:q,results:final.map(r=>({...r,provenance:provenance(r)})),providers,sourceCount:final.length,sourcesAttempted:diagnostics.length,diagnostics,deepSearch:requested>20,requested,independent:true,live:true,apiKeyRequired:false,agentRequired:false,coverage:'wide-public-web-federation',intent,imageIntent,temporalIntent:temporalIntent(q),queryVariants:adaptiveVariants(q),evidenceClusters:evidenceClusters(final,q),contradictions,sourceDiversityBonus:diversityBonus,sourceHealth:sourceHealthSnapshot(),rankingSignals:['bm25','phraseMatch','fieldBoost','semanticCoverage','domainReputation','authorityConfidence','sourceHealth','domainRisk','freshness','authority','diversity'],sourceFailures:[...SOURCE_FAILURE_STREAK.entries()].filter(([,n])=>n>0).map(([source,failures])=>({source,failures})),answer:imageIntent?'':((cryptoPriceIntent||dollarPriceIntent)?extractiveAnswer(q,final,false):calibratedAnswer(q,final,news)),cacheHit:false};if(!forceLive)cacheSet(cacheKey,result);return result;
  },
async crawl(url,options={}){return crawl(String(url||''),options)},
 async crawlFrontier(seed,options={}){
  const max=Math.max(1,Math.min(SEARCH_RUNTIME_POLICY.maxCrawlerPages,Number(options.maxPages)||20));
  const maxDepth=Math.max(0,Math.min(SEARCH_RUNTIME_POLICY.maxCrawlerDepth,Number(options.maxDepth)||3));
  const sameOrigin=options.sameOrigin!==false,seen=new Set(),queued=new Set(),docs=[],seedUrl=canonicalUrl(seed);
  if(!seedUrl)return {ok:false,seed:'',pages:0,documents:[],discovered:0};
  let origin;try{origin=new URL(seedUrl).origin}catch(_){return {ok:false,seed:seedUrl,pages:0,documents:[],discovered:0,error:'invalid-url'};}
  const profile=runtimeNetworkProfile(),concurrency=adaptiveWorkerLimit(max,'crawler');
  const hostDelayMs=Math.max(SEARCH_RUNTIME_POLICY.defaultHostDelayMs,Number(options.hostDelayMs)||0,(profile.slow||profile.saveData)?SEARCH_RUNTIME_POLICY.slowNetworkHostDelayMs:0);
  SEARCH_RUNTIME.lastCrawlerConcurrency=concurrency;
  const priority=(u,depth,kind='link')=>{let score=100-depth*14,lower=u.toLowerCase();if(kind==='sitemap')score+=32;if(['.pdf','.doc','.docx','.xls','.xlsx','.ppt','.pptx'].some(ext=>lower.endsWith(ext)))score+=8;if(['/article/','/news/','/blog/'].some(part=>lower.includes(part)))score+=6;return score;};
  const queue=[{url:seedUrl,depth:0,score:priority(seedUrl,0,'seed'),kind:'seed'}];queued.add(seedUrl);
  if(options.resume){const saved=await getMemoryRecord('frontier','frontier:'+seedUrl);if(saved&&Date.now()-Number(saved.updatedAt||0)<86400000){for(const item of saved.items||[])if(item&&item.url&&!queued.has(item.url)){queue.push(item);queued.add(item.url);}}}
  const sitemap=await sitemapUrls(seedUrl,Math.min(100,max*4));
  for(const u of sitemap)if(!queued.has(u)){queue.push({url:u,depth:0,score:priority(u,0,'sitemap'),kind:'sitemap'});queued.add(u);}
  let processed=0;
  const saveFrontier=()=>putMemoryRecord('frontier',{key:'frontier:'+seedUrl,seed:seedUrl,items:queue.slice(0,SEARCH_RUNTIME_POLICY.maxFrontierItems),updatedAt:Date.now()});
  const worker=async()=>{while(processed<max){queue.sort((a,b)=>b.score-a.score);const item=queue.shift();if(!item)return;const u=item.url;if(!u||seen.has(u)||item.depth>maxDepth)continue;let parsed;try{parsed=new URL(u)}catch(_){continue;}if(sameOrigin&&parsed.origin!==origin)continue;seen.add(u);processed++;const result=await crawl(u,{...options,hostDelayMs,timeoutMs:options.timeoutMs||9000});if(result.ok){docs.push(result.document);for(const link of result.document.links||[]){if(seen.has(link)||queued.has(link)||queue.length>=SEARCH_RUNTIME_POLICY.maxFrontierItems)continue;try{const lu=new URL(link);if(sameOrigin&&lu.origin!==origin)continue;const depth=item.depth+1;if(depth<=maxDepth){queue.push({url:link,depth,score:priority(link,depth,'link'),kind:'link'});queued.add(link);}}catch(_){}}}if(processed%5===0)await saveFrontier();}};
  await Promise.all(Array.from({length:Math.min(concurrency,max)},()=>worker()));
  SEARCH_RUNTIME.lastCrawlerPages=docs.length;await saveFrontier();
  await putMemoryRecord('crawlMeta',{key:'last-crawl',seed:seedUrl,pages:docs.length,processed,discovered:seen.size,remaining:queue.length,concurrency,hostDelayMs,finishedAt:Date.now()});
  return {ok:docs.length>0,seed:seedUrl,pages:docs.length,documents:docs,discovered:seen.size,queueRemaining:queue.length,maxDepth,concurrency,hostDelayMs,resumable:queue.length>0};
 },
 async crawlIndexForUrl(url){try{return await commonCrawlUrl(String(url||''))}catch(_){return {ok:false,documents:[],error:'Common Crawl index unavailable'}}},
 async searchLocal(q,limit=20){const docs=await allDocs(10000);await buildLocalIndex(docs);const ids=localCandidateIds(q);return docs.map(r=>({...r,searchScore:enhancedQualityScore(r,q)+(ids.get(r.id||canonicalUrl(r.url))||0)*8+freshnessScore(r,q)})).sort((a,b)=>b.searchScore-a.searchScore).slice(0,Math.max(1,Math.min(200,limit)))},
 async memoryStatus(){return memoryStoreStatus()},
 async status(){await hydrateMemoryState();const memory=await memoryStoreStatus();return {independent:true,apiKeyRequired:false,localIndexAvailable:typeof indexedDB!=='undefined',memoryCores:memory,spiderArchitecture:SEARCH_SPIDER_ARCHITECTURE,runtimePolicy:{parallelCeiling:FAST_SEARCH_POLICY.maxParallel,adaptiveConcurrency:true,actualSearchConcurrency:SEARCH_RUNTIME.lastSearchConcurrency,crawlerConcurrency:SEARCH_RUNTIME.lastCrawlerConcurrency,maxCrawlerPages:SEARCH_RUNTIME_POLICY.maxCrawlerPages,maxCrawlerDepth:SEARCH_RUNTIME_POLICY.maxCrawlerDepth,defaultHostDelayMs:SEARCH_RUNTIME_POLICY.defaultHostDelayMs},publicSources:['Wikipedia','Wikidata','Wiktionary','Wikisource','Wikimedia Commons','Openverse Images','OpenAlex','Crossref','Europe PMC','PubMed','GDELT','IRNA','ISNA','Mehr News','Khabaronline','TechCrunch','Ars Technica','The Verge','BBC Technology','Reuters/AP discovery','CoinDesk','Cointelegraph','Decrypt','Blockworks','Bitcoin Magazine','The Block','Internet Archive','Open Library','Project Gutenberg','Library of Congress','Zenodo','DOAJ','DataCite','ORCID','Hugging Face','Hugging Face Datasets','OpenML','TheSportsDB','TVmaze','MusicBrainz','The Met Museum','NASA Images','Open Food Facts','TheMealDB','OpenStreetMap','Stack Overflow','Stack Exchange Network','GitHub Public Repositories','Hacker News','npm Registry','PyPI','crates.io','DEV Community','Bluesky','Mastodon','YouTube','Aparat','Instagram','Vimeo','Dailymotion','Reddit','Pinterest','Common Crawl index'],crawler:'adaptive concurrent on-demand crawl with robots.txt + recursive sitemap-index discovery + persisted resumable frontier + depth/page budgets + per-host rate limiting + same-origin controls',coverage:'wide public-web federation',globalIndex:false,agentRequired:false,verticals:['web','news','research','code','documentation','packages','reference','books','archives','datasets','models','social','video','images','developers','open-data','sports','cinema','television','music','art','history','space','food','travel','maps','entertainment'],searchStrategy:'Persian-aware stemming + federated public indexes + books/archives/datasets/models/social/video/images/web/news/research/code/documentation/package/open-data verticals + adaptive multi-query retrieval + intent/temporal detection + RRF fusion + source-group diversification + local inverted index + authority/relevance/freshness/language/domain ranking + spam penalty + near-duplicate removal + provenance + evidence calibration + direct enrichment + persistent cache + retry + BM25-style term scoring + crawl metadata + recursive sitemap-index discovery + priority frontier + depth limits + per-host rate limiting + contradiction signals + source health telemetry',note:'A literal all-Internet index cannot be created inside a static browser page; web-scale search needs distributed crawling, storage and ranking infrastructure. Shayn therefore searches multiple live public indexes and can expand its own local index.'}}
};
if(typeof window!=='undefined')window.shaynIndependentSearchCore=shaynIndependentSearchCore;