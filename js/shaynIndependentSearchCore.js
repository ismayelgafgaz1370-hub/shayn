// Shayn Independent Search Core v392
// Wide live-web federation without proprietary search API keys.
// Combines public web/search indexes, research/news/open-data sources,
// persistent local indexing, ranking, deduplication, and polite on-demand crawling.
// This does NOT claim a complete copy of the entire Internet: a global index requires
// distributed server infrastructure and continuous crawling.
const FAST_SEARCH_POLICY={cacheTtlMs:0,maxParallel:10,earlyStopOnStrongSource:false,sourceTimeoutMs:9000,retries:2};
 const VERSION=392, DB_NAME='shayn-independent-search-v2', STORE='documents';
const clean=v=>String(v??'').normalize('NFKC').replace(/\s+/g,' ').trim();
function canonicalUrl(value){try{const u=new URL(String(value||''));u.hash='';return u.toString().replace(/\/$/,'')}catch(_){return clean(value)}}
const tokens=s=>[...new Set(clean(s).toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>1))];

function openDb(){return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return resolve(null);const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{try{r.result.createObjectStore(STORE,{keyPath:'id'});}catch(_){}};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function putDocs(rows){const db=await openDb();if(!db)return 0;return new Promise(resolve=>{try{const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE);for(const row of rows)if(row?.id)s.put(row);tx.oncomplete=()=>{db.close();resolve(rows.length)};tx.onerror=()=>{db.close();resolve(0)}}catch(_){try{db.close()}catch(_){}resolve(0)}});}
async function allDocs(limit=5000){const db=await openDb();if(!db)return [];return new Promise(resolve=>{try{const r=db.transaction(STORE,'readonly').objectStore(STORE).getAll();r.onsuccess=()=>{const out=(r.result||[]).sort((a,b)=>Number(b.crawledAt||0)-Number(a.crawledAt||0)).slice(0,limit);db.close();resolve(out)};r.onerror=()=>{db.close();resolve([])}}catch(_){try{db.close()}catch(_){}resolve([])}});}
async function requestJson(url,timeoutMs=7000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function requestJsonPost(url,body,timeoutMs=9000,headers={}){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json',Accept:'application/json',...headers},body:JSON.stringify(body),signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function requestText(url,timeoutMs=7000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{cache:'no-store',credentials:'omit',headers:{Accept:'text/html,text/plain,*/*'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.text()}finally{clearTimeout(t)}}

function crawlCanonicalUrl(url){try{const u=new URL(String(url||''));if(!/^https?:$/.test(u.protocol))return '';u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^gclid$|^fbclid$/.test(k))u.searchParams.delete(k);return u.href}catch(_){return ''}}
function extractPageLinks(html,baseUrl,limit=60){const out=[];const re=/<a\\b[^>]*href\\s*=\\s*["']([^"']+)["']/gi;let m;while((m=re.exec(String(html||'')))&&out.length<limit){const u=crawlCanonicalUrl(new URL(m[1],baseUrl).href);if(u&&!out.includes(u))out.push(u)}return out}
function extractSitemapLinks(xml,limit=200){const out=[];const re=/<loc>\\s*([^<]+?)\\s*<\\/loc>/gi;let m;while((m=re.exec(String(xml||'')))&&out.length<limit){const u=crawlCanonicalUrl(m[1]);if(u&&!out.includes(u))out.push(u)}return out}
const CRAWL_QUEUE_KEY='shayn.search.crawl.queue.v1';
function readCrawlQueue(){try{const v=JSON.parse(localStorage.getItem(CRAWL_QUEUE_KEY)||'[]');return Array.isArray(v)?v:[]}catch(_){return[]}}
function writeCrawlQueue(items){try{localStorage.setItem(CRAWL_QUEUE_KEY,JSON.stringify([...new Set(items.map(crawlCanonicalUrl).filter(Boolean))].slice(0,500)))}catch(_){}}
function enqueueCrawlLinks(links){const q=readCrawlQueue();writeCrawlQueue([...q,...links])}
async function crawlQueueStep(limit=3){
  const q=readCrawlQueue(),next=q.splice(0,Math.max(1,Math.min(5,limit)));
  writeCrawlQueue(q);
  const docs=[];
  for(const url of next){try{const r=await crawlPage(url,{maxLinks:12,timeoutMs:6500});if(r?.row)docs.push(r.row);if(r?.links?.length)enqueueCrawlLinks(r.links.slice(0,12));}catch(_){}}
  return docs;
}
async function crawlPage(url,options={}){
  const maxLinks=Math.max(0,Math.min(80,Number(options.maxLinks)||30));
  const html=await requestText(url,Math.min(12000,Number(options.timeoutMs)||9000));
  const title=(html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]||'').replace(/<[^>]+>/g,' ');
  const content=stripHtml(html).slice(0,30000);
  const links=extractPageLinks(html,url,maxLinks);
  const row={id:canonicalUrl(url),url:canonicalUrl(url),title:cleanRichText(title)||canonicalUrl(url),content,crawledAt:Date.now(),source:'Shayn Crawler',articleFetched:true};
  await putDocs([row]);
  return {ok:true,row,links};
}
async function crawl(seedUrl,options={}){
  const maxPages=Math.max(1,Math.min(20,Number(options.maxPages)||5));
  const queue=[crawlCanonicalUrl(seedUrl)].filter(Boolean),seen=new Set(),documents=[];
  while(queue.length&&documents.length<maxPages){
    const url=queue.shift();if(seen.has(url))continue;seen.add(url);
    try{const r=await crawlPage(url,options);documents.push(r.row);for(const link of r.links||[])if(!seen.has(link)&&queue.length<maxPages*4)queue.push(link)}catch(_){}
  }
  return {ok:documents.length>0,documents,visited:[...seen],count:documents.length};
}
async function commonCrawlUrl(url){
  const target=crawlCanonicalUrl(url);if(!target)return {ok:false,documents:[],error:'Invalid URL'};
  return crawl(target,{maxPages:1});
}
function stripHtml(x){return clean(String(x).replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&'))}
function cleanRichText(x){return clean(stripHtml(String(x??'')))}
function parseQuery(q){const raw=clean(q),sites=[...raw.matchAll(/(?:^|\s)site:([a-z0-9._-]+(?:\.[a-z]{2,})?)/ig)].map(m=>m[1].toLowerCase()),filetypes=[...raw.matchAll(/(?:^|\s)filetype:([a-z0-9]+)/ig)].map(m=>m[1].toLowerCase()),excluded=[...raw.matchAll(/(?:^|\s)-([\p{L}\p{N}_-]{2,})/gu)].map(m=>m[1].toLocaleLowerCase());const phrases=[...raw.matchAll(/"([^"]+)"/g)].map(m=>m[1].toLocaleLowerCase());const text=raw.replace(/site:[^\s]+/ig,' ').replace(/filetype:[^\s]+/ig,' ').replace(/(?:^|\s)-[\p{L}\p{N}_-]+/gu,' ').replace(/"([^"]+)"/g,' $1 ');return {raw,text:clean(text),sites,filetypes,excluded,phrases};}
function scoreResult(row,q){const spec=parseQuery(q),queryTokens=tokens(spec.text),titleTokens=tokens(row.title||''),bodyTokens=tokens([row.content,row.description].filter(Boolean).join(' ')),all=titleTokens.concat(bodyTokens),freq=new Map();for(const t of all)freq.set(t,(freq.get(t)||0)+1);const dl=Math.max(1,bodyTokens.length),avgdl=180;let score=0;for(const term of queryTokens){const tf=freq.get(term)||0;if(!tf)continue;const k1=1.5,b=.75;const bm25=((tf*(k1+1))/(tf+k1*(1-b+b*(dl/avgdl))));const titleBoost=titleTokens.includes(term)?3.2:1;score+=bm25*titleBoost*6;}const title=clean(row.title).toLocaleLowerCase(),query=clean(spec.text).toLocaleLowerCase();if(query&&title===query)score+=55;if(query&&(title.includes(query)||query.includes(title)))score+=24;for(const phrase of spec.phrases)if((title+' '+clean(row.content||'').toLocaleLowerCase()).includes(phrase))score+=18;const url=canonicalUrl(row.url||'').toLowerCase();if(spec.sites.length&&!spec.sites.some(s=>url.includes(s)))return -Infinity;if(spec.filetypes.length&&!spec.filetypes.some(f=>url.endsWith('.'+f)||url.includes('.'+f+'?')))return -Infinity;if(spec.excluded.some(x=>(title+' '+clean(row.content||'')).toLocaleLowerCase().includes(x)))return -Infinity;score+=Math.min(30,Number(row.authority||0));if(row.publishedAt){const ts=new Date(row.publishedAt).getTime();if(Number.isFinite(ts)){const ageH=Math.max(0,(Date.now()-ts)/3600000);score+=Math.max(0,24-Math.min(24,ageH/12));}}if(row.articleFetched)score+=6;score+=proximityScore(row,q);const domain=domainOf(row.url);if(domain&&/reuters\\.com|apnews\\.com|bbc\\.com|bbc\\.co\\.uk|nature\\.com|science\\.org|who\\.int|nih\\.gov|github\\.com|stackoverflow\\.com/i.test(domain))score+=10;if(row.source)score+=Math.min(8,String(row.source).length/12);return score;}
function dedupe(rows){const seen=new Set(),out=[];for(const r of rows){const key=canonicalUrl(r.url||r.title).toLocaleLowerCase();if(!key||seen.has(key))continue;seen.add(key);out.push(r)}return out}
function normalizeRows(rows,source){return rows.filter(Boolean).map(r=>({...r,source:r.source||source,crawledAt:r.crawledAt||Date.now(),content:cleanRichText(r.content||r.description||'')})).filter(r=>r.title||r.content)}
async function wikipedia(q,n){const lang=/[\u0600-\u06ff]/.test(q)?'fa':'en';const d=await requestJson('https://'+lang+'.wikipedia.org/w/rest.php/v1/search/page?q='+encodeURIComponent(q)+'&limit='+n);return normalizeRows((d.pages||[]).map(p=>({title:p.title,url:p.key?'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(String(p.key).replace(/ /g,'_')):'',description:p.description,content:String(p.excerpt||'').replace(/<[^>]+>/g,' '),authority:18})),'Wikipedia')}
async function wikidata(q,n){const d=await requestJson('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(q)+'&language=fa&uselang=fa&format=json&limit='+n+'&origin=*');return normalizeRows((d.search||[]).map(x=>({title:x.label||x.id,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id),description:x.description,content:x.match?.text||x.description,authority:22})),'Wikidata')}
async function crossref(q,n){const d=await requestJson('https://api.crossref.org/works?query.bibliographic='+encodeURIComponent(q)+'&rows='+n);return normalizeRows((d.message?.items||[]).map(x=>({title:Array.isArray(x.title)?x.title[0]:'',url:x.URL||'',description:x.publisher||'',content:[x.abstract,x.container-title?.[0],x.author?.map(a=>a.family).join(' ')].filter(Boolean).join(' — '),publishedAt:x.published?.['date-time']||x.created?.['date-time'],authority:25})),'Crossref')}
async function openalex(q,n){const d=await requestJson('https://api.openalex.org/works?search='+encodeURIComponent(q)+'&per-page='+n);return normalizeRows((d.results||[]).map(x=>({title:x.title||'',url:x.primary_location?.landing_page_url||x.doi||'',description:x.primary_location?.source?.display_name||'',content:x.concepts?.map(c=>c.display_name).join(' ')||'',publishedAt:x.publication_date,authority:24})),'OpenAlex')}
async function pubmed(q,n){const s=await requestJson('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term='+encodeURIComponent(q)+'&retmode=json&retmax='+n);const ids=s.esearchresult?.idlist||[];if(!ids.length)return [];const d=await requestJson('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id='+ids.join(',')+'&retmode=json');return normalizeRows(ids.map(id=>{const x=d.result?.[id]||{};return {title:x.title||'',url:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/',description:x.fulljournalname||'',content:x.sortpubdate||'',publishedAt:x.pubdate,authority:28}}),'PubMed')}
async function europePmc(q,n){const d=await requestJson('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query='+encodeURIComponent(q)+'&format=json&pageSize='+n);return normalizeRows((d.resultList?.result||[]).map(x=>({title:x.title||'',url:x.id?'https://europepmc.org/article/MED/'+x.id:'',description:x.journalTitle||'',content:[x.abstractText,x.authorString].filter(Boolean).join(' — '),publishedAt:x.firstPublicationDate,authority:27})),'Europe PMC')}
async function internetArchive(q,n){const d=await requestJson('https://archive.org/advancedsearch.php?q='+encodeURIComponent(q)+'&fl[]=identifier,title,description,date&rows='+n+'&page=1&output=json');return normalizeRows((d.response?.docs||[]).map(x=>({title:x.title||x.identifier||'',url:x.identifier?'https://archive.org/details/'+x.identifier:'',description:typeof x.description==='string'?x.description:'',content:typeof x.description==='string'?x.description:'',publishedAt:x.date,authority:16})),'Internet Archive')}
async function gdelt(q,n){const d=await requestJson('https://api.gdeltproject.org/api/v2/doc/doc?query='+encodeURIComponent(q)+'&mode=artlist&format=json&maxrecords='+n+'&sort=HybridRel');return normalizeRows((d.articles||[]).map(x=>({title:x.title||'',url:x.url||'',description:x.domain||x.sourcecountry||'',content:x.seendate||'',publishedAt:x.seendate,authority:20})),'GDELT')}
async function stackExchange(q,n){const d=await requestJson('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q='+encodeURIComponent(q)+'&site=stackoverflow&pagesize='+n);return normalizeRows((d.items||[]).map(x=>({title:x.title||'',url:x.link||'',description:'Stack Overflow',content:(x.tags||[]).join(' '),publishedAt:x.creation_date?new Date(x.creation_date*1000).toISOString():undefined,authority:21})),'Stack Overflow')}
async function duckDuckGo(q,n){const d=await requestJson('https://api.duckduckgo.com/?q='+encodeURIComponent(q)+'&format=json&no_html=1&skip_disambig=1&no_redirect=1');const rows=[];if(d.AbstractURL||d.AbstractText)rows.push({title:d.Heading||q,url:d.AbstractURL||'',description:d.AbstractText||'',content:d.AbstractText||'',authority:20});for(const topic of (d.RelatedTopics||[])){if(topic.Topics){for(const x of topic.Topics||[])rows.push({title:x.Text||'',url:x.FirstURL||'',description:x.Text||'',content:x.Text||'',authority:14});}else rows.push({title:topic.Text||'',url:topic.FirstURL||'',description:topic.Text||'',content:topic.Text||'',authority:14});}return normalizeRows(rows.slice(0,n),'DuckDuckGo Instant');}
async function googleNewsRss(q,n){const url='https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=fa&gl=IR&ceid=IR:fa';const xml=await requestText(url,9000);const items=[...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,n).map(m=>{const x=m[1],get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\s\S]*?)<\\/'+k+'>','i'))?.[1]||'').replace(/<!\\[CDATA\\[|\\]\\]>/g,'').trim();return {title:stripHtml(get('title')),url:get('link'),description:stripHtml(get('description')),content:stripHtml(get('description')),publishedAt:get('pubDate'),authority:23};});return normalizeRows(items,'Google News RSS');}
async function hackerNews(q,n){const d=await requestJson('https://hn.algolia.com/api/v1/search?query='+encodeURIComponent(q)+'&tags=story&hitsPerPage='+Math.min(50,n));return normalizeRows((d.hits||[]).map(x=>({title:x.title||'',url:x.url||('https://news.ycombinator.com/item?id='+x.objectID),description:x.story_text||'',content:x.story_text||'',publishedAt:x.created_at,authority:19})),'Hacker News');}
async function safeSource(name,fn){let last=null;for(let i=0;i<FAST_SEARCH_POLICY.retries;i++){try{return {name,status:'success',rows:await fn()};}catch(e){last=e;await new Promise(r=>setTimeout(r,150*(i+1)));}}return {name,status:'failed',rows:[],error:last?.message||String(last)};}

async function directRss(url,source,n=20){const xml=await requestText(url,7000);const items=[...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,n).map(m=>{const x=m[1],get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\s\S]*?)<\\/'+k+'>','i'))?.[1]||'').replace(/<!\\[CDATA\\[|\\]\\]>/g,'').trim();return {title:stripHtml(get('title')),url:get('link'),description:stripHtml(get('description')),content:stripHtml(get('description')),publishedAt:get('pubDate')||get('dc:date'),authority:24};});return normalizeRows(items,source)}
async function directNewsSources(q,n){const feeds=[['TechCrunch','https://techcrunch.com/feed/'],['Ars Technica','https://feeds.arstechnica.com/arstechnica/index'],['The Verge','https://www.theverge.com/rss/index.xml'],['BBC Technology','https://feeds.bbci.co.uk/news/technology/rss.xml']];const key=tokens(q);const rows=[];const settled=await Promise.allSettled(feeds.map(([name,url])=>directRss(url,name,Math.max(20,n))));settled.forEach((r)=>{if(r.status==='fulfilled'){const matched=r.value.filter(v=>{const hay=tokens([v.title,v.content].join(' '));return !key.length||key.some(k=>hay.includes(k));});rows.push(...matched.slice(0,n));}});return rows}
async function directCryptoNewsSources(q,n){const feeds=[['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],['Cointelegraph','https://cointelegraph.com/rss'],['The Block','https://www.theblock.co/rss.xml']];const rows=[];const settled=await Promise.allSettled(feeds.map(([name,url])=>directRss(url,name,Math.max(25,n))));settled.forEach((r)=>{if(r.status==='fulfilled')rows.push(...r.value.slice(0,n));});return rows}
function expandNewsQuery(q){let s=clean(q);const map=[['ارز دیجیتال','cryptocurrency crypto digital assets bitcoin ethereum blockchain'],['رمزارز','cryptocurrency crypto bitcoin ethereum blockchain'],['بیت کوین','bitcoin btc cryptocurrency'],['بیت‌کوین','bitcoin btc cryptocurrency'],['اتریوم','ethereum eth cryptocurrency'],['تتر','tether usdt stablecoin cryptocurrency'],['تکنولوژی','technology tech AI software internet gadgets cybersecurity cloud'],['فناوری','technology tech AI software internet gadgets cybersecurity cloud'],['هوش مصنوعی','artificial intelligence AI machine learning generative AI'],['امنیت سایبری','cybersecurity cyber security vulnerabilities malware'],['ارز','currency dollar euro rial toman exchange rate forex'],['دلار','dollar usd exchange rate'],['یورو','euro eur exchange rate'],['آخرین اخبار','latest news'],['اخبار','news'],['امروز','today'],['ایران','Iran'],['آمریکا','United States USA']];for(const [a,b] of map)if(s.includes(a))s+=' '+b;return s}
function isCryptoNews(q){return /ارز\s*دیجیتال|رمزارز|کریپتو|بیت.?کوین|اتریوم|تتر|بلاک.?چین|crypto|cryptocurrency|bitcoin|ethereum|tether|blockchain/i.test(q)}
function diversify(rows){const counts=new Map();return [...rows].sort((a,b)=>{const pa=counts.get(a.source)||0,pb=counts.get(b.source)||0;return (Number(b.searchScore||0)-Math.min(pb,4)*2)-(Number(a.searchScore||0)-Math.min(pa,4)*2)}).map(r=>{counts.set(r.source,(counts.get(r.source)||0)+1);return r})}
async function enrichTop(rows,limit=18){const top=rows.slice(0,Math.max(0,Math.min(24,limit)));const enriched=await Promise.all(top.map(async row=>{const url=canonicalUrl(row.url);if(!/^https?:/i.test(url))return row;try{const html=await requestText(url,7000);const text=stripHtml(html);const meta=html.match(/<meta[^>]+(?:name|property)=[\"'](?:description|og:description)[\"'][^>]+content=[\"']([^\"']+)[\"'][^>]*>/i)?.[1]||'';return {...row,url,content:clean((row.content||'')+' '+meta+' '+text.slice(0,7000)).slice(0,9000),articleFetched:true}}catch(_){return row}}));const map=new Map(enriched.map(r=>[canonicalUrl(r.url),r]));return rows.map(r=>map.get(canonicalUrl(r.url))||r)}
function isResearch(q){return /doi|paper|research|article|مقاله|پژوهش|علمی|دانشگاه|تحقیق/i.test(q)}
function isNews(q){return /خبر|اخبار|امروز|آخرین|latest|news|breaking|2026/i.test(q)}
function isCode(q){return /code|کد|javascript|python|api|error|خطا|programming/i.test(q)}
function isCurrencyNews(q){return /ارز|دلار|یورو|پوند|درهم|ریال|تومان|نرخ ارز|بازار ارز|exchange rate|currency|forex|usd|eur|gbp|aed|rial/i.test(q)}function queryVariants(q){
  const base=clean(q), out=[base];
  const stripped=base.replace(/^(?:لطفاً|لطفا|میشه|می‌شه|می شه|بگو|بگو که|برام|برای من)\\s+/i,'');
  if(stripped&&stripped!==base)out.push(stripped);
  const expanded=expandNewsQuery(base);
  if(expanded!==base)out.push(expanded);
  const entities=[...base.matchAll(/[\\p{L}\\p{N}][\\p{L}\\p{N}_-]{2,}/gu)].map(m=>m[0]).slice(0,8);
  if(entities.length>1)out.push(entities.join(' '));
  return [...new Set(out.map(clean).filter(Boolean))].slice(0,4);
}
function domainOf(url){try{return new URL(url).hostname.replace(/^www\\./i,'').toLowerCase()}catch(_){return ''}}
function pageType(row){
  const u=String(row.url||'').toLowerCase(), t=String(row.title||'').toLowerCase();
  if(/github\\.com|stackoverflow\\.com|stackexchange\\.com/.test(u))return 'code';
  if(/doi\\.org|pubmed|europepmc|arxiv|crossref|openalex/.test(u))return 'research';
  if(/news|reuters|bbc|guardian|cnn|apnews|coindesk|cointelegraph|theblock/.test(u)||/news|اخبار|خبر/.test(t))return 'news';
  if(/wikipedia|wikidata/.test(u))return 'reference';
  return 'web';
}
function proximityScore(row,q){
  const qt=tokens(parseQuery(q).text).slice(0,12), text=tokens([row.title,row.description,row.content].filter(Boolean).join(' '));
  if(!qt.length||!text.length)return 0;
  let hits=0, best=0;
  for(let i=0;i<text.length;i++){
    if(!qt.includes(text[i]))continue;
    hits++;
    let local=0;
    for(let j=Math.max(0,i-5);j<=Math.min(text.length-1,i+5);j++)if(qt.includes(text[j]))local++;
    best=Math.max(best,local);
  }
  return Math.min(12,hits*0.7+best*1.6);
}
function newsTopicTerms(q){return tokens(q).filter(x=>!['خبر','اخبار','آخرین','امروز','latest','news','today','breaking'].includes(x))}
function normalizeNewsDate(value){
  const s=clean(value); if(!s)return '';
  if(/^\d{8}T\d{6}Z?$/.test(s)){const m=s.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);if(m)return new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6])).toISOString();}
  const d=new Date(s); return Number.isFinite(d.getTime())?d.toISOString():'';
}
function semanticNewsScore(row,q){
  const expanded=expandNewsQuery(q);
  const queryTokens=new Set(newsTopicTerms(expanded).map(x=>x.toLocaleLowerCase()));
  const title=tokens(row.title||''), body=tokens([row.description,row.content].filter(Boolean).join(' '));
  const titleHits=[...queryTokens].filter(t=>title.includes(t)).length;
  const bodyHits=[...queryTokens].filter(t=>body.includes(t)).length;
  const coverage=queryTokens.size?((titleHits*3+bodyHits)/Math.max(1,queryTokens.size)):0;
  let score=coverage*12;
  const published=normalizeNewsDate(row.publishedAt);
  if(published){const ageH=Math.max(0,(Date.now()-new Date(published).getTime())/3600000);score+=Math.max(0,42-Math.min(42,ageH/2));}
  if(titleHits)score+=titleHits*8;
  if(row.articleFetched)score+=5;
  const source=String(row.source||'').toLocaleLowerCase();
  const crypto=isCryptoNews(q);
  if(/google news|gdelt|coindesk|cointelegraph|the block|hacker news/i.test(source))score+=18;
  if(crypto&&/coindesk|cointelegraph|the block|reuters|decrypt|blockworks/i.test(source))score+=35;
  if(crypto&&/wikipedia|wikidata|openalex|internet archive/i.test(source))score-=90;
  if(crypto&&/(ارز دیجیتال|رمزارز)/i.test(String(row.title||''))&&/امنیت|مفهوم|تعریف|چیست|ویکی/i.test(String(row.title||'')))score-=45;
  if(/wikipedia|wikidata|openalex|internet archive/i.test(source))score-=55;
  return score;
}
function rankByIntent(rows,q,news){
  return rows.map(r=>({...r,semanticScore:news?semanticNewsScore(r,q):0,searchScore:Number(r.searchScore||0)+(news?semanticNewsScore(r,q):0)}))
    .sort((a,b)=>b.searchScore-a.searchScore);
}
function extractiveAnswer(q,rows,news=false){const usable=rows.filter(r=>String(r.title||'').trim().length>2 && String(r.content||r.description||r.title||'').trim().length>2).slice(0,6);if(!usable.length)return '';const lead=news?'آخرین نتایج مرتبط با «'+q+'» از چند منبع زنده جمع‌آوری و بر اساس ارتباط موضوعی و تازگی مرتب شده‌اند.':'نتایج مرتبط با «'+q+'» از چند منبع عمومی جمع‌آوری و بر اساس ارتباط و اعتبار مرتب شده‌اند.';return lead+'\n'+usable.slice(0,4).map((r,i)=>(i+1)+') '+cleanRichText(r.title||'بدون عنوان')+' — '+cleanRichText(r.content||r.description).slice(0,260)).join('\n')}
export const shaynIndependentSearchCore={
 version:VERSION,id:'shayn-independent-search-core',name:'Shayn Independent Search Engine',
 async search(q,options={}){
    q=clean(q);if(!q)return {ok:false,results:[],providers:[],independent:true,live:false,diagnostics:[]};
    const requested=Math.max(5,Math.min(20000,Number(options.max_results)||20));
    const news=isNews(q),research=isResearch(q),code=isCode(q),queryForNews=news?expandNewsQuery(q):q,variants=queryVariants(q);
    const diagnostics=[],jobs=[];const addJob=(name,fn)=>jobs.push({name,fn});
    addJob('Wikipedia',()=>wikipedia(q,Math.min(50,Math.max(10,requested))));
    addJob('Wikidata',()=>wikidata(q,Math.min(50,Math.max(8,requested))));
    addJob('OpenAlex',()=>openalex(q,Math.min(100,Math.max(10,requested))));
    addJob('Internet Archive',()=>internetArchive(q,Math.min(50,Math.max(8,requested))));
    for(const variant of variants.slice(0,3)) addJob('DuckDuckGo Instant '+(variants.indexOf(variant)+1),()=>duckDuckGo(variant,Math.min(30,Math.max(10,requested))));
    if(!news&&!research&&!code) addJob('DuckDuckGo Expanded',()=>duckDuckGo(expandNewsQuery(q),Math.min(30,Math.max(10,requested))));
    if(news){addJob('GDELT expanded',()=>gdelt(queryForNews,Math.min(120,Math.max(20,requested))));addJob('GDELT original',()=>gdelt(q,Math.min(80,Math.max(15,requested))));addJob('Google News RSS',()=>googleNewsRss(queryForNews,Math.min(40,Math.max(12,requested))));if(isCurrencyNews(q)&&!isCryptoNews(q)){addJob('Google News Iran currency',()=>googleNewsRss('ارز دلار یورو تومان ریال ایران site:irna.ir OR site:isna.ir OR site:tasnimnews.com OR site:mehrnews.com',Math.min(40,Math.max(15,requested))));addJob('GDELT Iran currency',()=>gdelt('Iran (currency OR dollar OR euro OR rial OR toman)',Math.min(100,Math.max(20,requested))));}if(isCryptoNews(q))addJob('Direct Crypto Feeds',()=>directCryptoNewsSources(queryForNews,Math.min(35,Math.max(15,requested))));else addJob('Direct News Feeds',()=>directNewsSources(queryForNews,Math.min(30,Math.max(10,requested))));addJob('Hacker News',()=>hackerNews(queryForNews,Math.min(40,Math.max(10,requested))));}
    if(research){addJob('Crossref',()=>crossref(q,Math.min(100,Math.max(10,requested))));addJob('Europe PMC',()=>europePmc(q,Math.min(100,Math.max(10,requested))));addJob('PubMed',()=>pubmed(q,Math.min(100,Math.max(10,requested))));addJob('arXiv',()=>arxiv(q,Math.min(100,Math.max(10,requested))));addJob('Semantic Scholar',()=>semanticScholar(q,Math.min(100,Math.max(10,requested))));}
    if(code){addJob('Stack Overflow',()=>stackExchange(q,Math.min(100,Math.max(10,requested))));addJob('GitHub Public Repositories',()=>githubSearch(q,Math.min(100,Math.max(10,requested))));addJob('Hacker News',()=>hackerNews(q,Math.min(100,Math.max(10,requested))));}
    const settled=await Promise.allSettled(jobs.map(x=>safeSource(x.name,x.fn))),live=[];
    settled.forEach((x,i)=>{if(x.status==='fulfilled'){const s=x.value;live.push(...(s.rows||[]));diagnostics.push({source:s.name,status:s.status,count:(s.rows||[]).length,error:s.error||null});}else diagnostics.push({source:jobs[i].name,status:'failed',error:x.reason?.message||String(x.reason)});});
    const local=await allDocs(5000),normalized=normalizeRows([...live,...local],'Shayn').map(r=>({...r,url:canonicalUrl(r.url)}));
    const ranked=dedupe(normalized)
      .map(r=>{const published=normalizeNewsDate(r.publishedAt);const ageH=published?Math.max(0,(Date.now()-new Date(published).getTime())/3600000):Infinity;let boost=news&&published?Math.max(0,48-Math.min(48,ageH/4)):0;if(news&&!published)boost-=30;if(news&&ageH>24*14)boost-=55;if(news&&/GDELT|Google News|CoinDesk|Cointelegraph|The Block|TechCrunch|Ars Technica|The Verge|BBC Technology/i.test(r.source))boost+=12;if(news&&/Wikipedia|Wikidata|OpenAlex|Internet Archive/i.test(r.source))boost-=55;return {...r,publishedAt:published,searchScore:scoreResult(r,q)+boost}})
      .sort((a,b)=>b.searchScore-a.searchScore);
    const diversified=diversify(ranked).slice(0,Math.min(requested,800)),enriched=await enrichTop(diversified,news?30:24); try{const seeds=enriched.slice(0,10).map(r=>r.url).filter(u=>/^https?:/i.test(u));enqueueCrawlLinks(seeds);await crawlQueueStep(news?5:4);}catch(_){}
    const final=rankByIntent(dedupe(enriched),q,news).slice(0,Math.min(requested,200));
    await putDocs(final);const providers=[...new Set(final.map(x=>x.source).filter(Boolean))];
    const successfulLiveSources=diagnostics.filter(x=>x.status==='success'&&Number(x.count)>0).length;return {ok:final.length>0,query:q,results:final,providers,sourceCount:final.length,sourcesAttempted:diagnostics.length,successfulSources:successfulLiveSources,diagnostics,deepSearch:requested>20,requested,independent:true,live:successfulLiveSources>0,apiKeyRequired:false,agentRequired:false,coverage:'wide-public-web-federation',freshness:news?'live-news-priority':'live-public-web',answer:extractiveAnswer(q,final,news),answerEvidence:final.slice(0,10).map(r=>({title:r.title,url:r.url,source:r.source,content:cleanRichText(r.content||r.description||'').slice(0,1800),publishedAt:r.publishedAt||''}))};
  },
async crawl(url,options={}){return crawl(String(url||''),options)},
 async crawlIndexForUrl(url){try{return await commonCrawlUrl(String(url||''))}catch(_){return {ok:false,documents:[],error:'Common Crawl index unavailable'}}},
 async searchLocal(q,limit=20){return (await allDocs(5000)).map(r=>({...r,searchScore:scoreResult(r,q)})).sort((a,b)=>b.searchScore-a.searchScore).slice(0,Math.max(1,Math.min(100,limit)))},
 async status(){return {version:VERSION,independent:true,apiKeyRequired:false,localIndexAvailable:typeof indexedDB!=='undefined',publicSources:['Wikipedia','Wikidata','OpenAlex','Crossref','Europe PMC','PubMed','GDELT','Google News RSS','Direct News Feeds','Direct Crypto Feeds','Internet Archive','Stack Overflow','Stack Exchange','arXiv','Semantic Scholar','GitHub Public Repositories','Hacker News','Common Crawl index'],crawler:'on-demand bounded web crawl + persistent crawl frontier + sitemap/page-link discovery',coverage:'wide public-web federation',globalIndex:false,agentRequired:false,searchStrategy:'multi-query discovery + public-source federation + local persistent index + hybrid lexical/proximity/freshness/authority ranking + result diversification + query-driven crawl frontier + page enrichment + evidence synthesis',note:'A literal all-Internet index cannot be created inside a static browser page; web-scale search needs distributed crawling, storage and ranking infrastructure. Shayn therefore searches multiple live public indexes and can expand its own local index.'}}
};
if(typeof window!=='undefined')window.shaynIndependentSearchCore=shaynIndependentSearchCore;
