// Shayn Independent Search Core v292
// Wide live-web federation without proprietary search API keys.
// Combines public web/search indexes, research/news/open-data sources,
// persistent local indexing, ranking, deduplication, and polite on-demand crawling.
// This does NOT claim a complete copy of the entire Internet: a global index requires
// distributed server infrastructure and continuous crawling.
const FAST_SEARCH_POLICY={cacheTtlMs:120000,maxParallel:6,earlyStopOnStrongSource:true};
 const VERSION=370, DB_NAME='shayn-independent-search-v2', STORE='documents';
const clean=v=>String(v??'').normalize('NFKC').replace(/\s+/g,' ').trim();
const tokens=s=>[...new Set(clean(s).toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>1))];

function openDb(){return new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined')return resolve(null);const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{try{r.result.createObjectStore(STORE,{keyPath:'id'});}catch(_){}};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function putDocs(rows){const db=await openDb();if(!db)return 0;return new Promise(resolve=>{try{const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE);for(const row of rows)if(row?.id)s.put(row);tx.oncomplete=()=>{db.close();resolve(rows.length)};tx.onerror=()=>{db.close();resolve(0)}}catch(_){try{db.close()}catch(_){}resolve(0)}});}
async function allDocs(limit=5000){const db=await openDb();if(!db)return [];return new Promise(resolve=>{try{const r=db.transaction(STORE,'readonly').objectStore(STORE).getAll();r.onsuccess=()=>{const out=(r.result||[]).sort((a,b)=>Number(b.crawledAt||0)-Number(a.crawledAt||0)).slice(0,limit);db.close();resolve(out)};r.onerror=()=>{db.close();resolve([])}}catch(_){try{db.close()}catch(_){}resolve([])}});}
async function requestJson(url,timeoutMs=7000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function requestText(url,timeoutMs=7000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{cache:'no-store',credentials:'omit',headers:{Accept:'text/html,text/plain,*/*'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.text()}finally{clearTimeout(t)}}
function stripHtml(x){return clean(String(x).replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&'))}
function scoreResult(row,q){const qt=tokens(q),set=new Set(tokens([row.title,row.content,row.description].filter(Boolean).join(' ')));let score=qt.reduce((n,x)=>n+(set.has(x)?8:0),0);const title=clean(row.title).toLocaleLowerCase(),query=clean(q).toLocaleLowerCase();if(title===query)score+=45;if(title.includes(query)||query.includes(title))score+=20;score+=Number(row.authority||0);if(row.publishedAt){const age=Math.max(0,(Date.now()-new Date(row.publishedAt).getTime())/86400000);score+=Math.max(0,15-Math.min(15,age/30))}return score}
function dedupe(rows){const seen=new Set(),out=[];for(const r of rows){const key=clean(r.url||r.title).toLocaleLowerCase().replace(/^https?:\/\//,'').replace(/\/$/,'');if(!key||seen.has(key))continue;seen.add(key);out.push(r)}return out}
function normalizeRows(rows,source){return rows.filter(Boolean).map(r=>({...r,source:r.source||source,crawledAt:r.crawledAt||Date.now(),content:clean(r.content||r.description||'')})).filter(r=>r.title||r.content)}
async function wikipedia(q,n){const lang=/[\u0600-\u06ff]/.test(q)?'fa':'en';const d=await requestJson('https://'+lang+'.wikipedia.org/w/rest.php/v1/search/page?q='+encodeURIComponent(q)+'&limit='+n);return normalizeRows((d.pages||[]).map(p=>({title:p.title,url:p.key?'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(String(p.key).replace(/ /g,'_')):'',description:p.description,content:String(p.excerpt||'').replace(/<[^>]+>/g,' '),authority:18})),'Wikipedia')}
async function wikidata(q,n){const d=await requestJson('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(q)+'&language=fa&uselang=fa&format=json&limit='+n+'&origin=*');return normalizeRows((d.search||[]).map(x=>({title:x.label||x.id,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id),description:x.description,content:x.match?.text||x.description,authority:22})),'Wikidata')}
async function crossref(q,n){const d=await requestJson('https://api.crossref.org/works?query.bibliographic='+encodeURIComponent(q)+'&rows='+n);return normalizeRows((d.message?.items||[]).map(x=>({title:Array.isArray(x.title)?x.title[0]:'',url:x.URL||'',description:x.publisher||'',content:[x.abstract,x.container-title?.[0],x.author?.map(a=>a.family).join(' ')].filter(Boolean).join(' — '),publishedAt:x.published?.['date-time']||x.created?.['date-time'],authority:25})),'Crossref')}
async function openalex(q,n){const d=await requestJson('https://api.openalex.org/works?search='+encodeURIComponent(q)+'&per-page='+n);return normalizeRows((d.results||[]).map(x=>({title:x.title||'',url:x.primary_location?.landing_page_url||x.doi||'',description:x.primary_location?.source?.display_name||'',content:x.concepts?.map(c=>c.display_name).join(' ')||'',publishedAt:x.publication_date,authority:24})),'OpenAlex')}
async function pubmed(q,n){const s=await requestJson('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term='+encodeURIComponent(q)+'&retmode=json&retmax='+n);const ids=s.esearchresult?.idlist||[];if(!ids.length)return [];const d=await requestJson('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id='+ids.join(',')+'&retmode=json');return normalizeRows(ids.map(id=>{const x=d.result?.[id]||{};return {title:x.title||'',url:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/',description:x.fulljournalname||'',content:x.sortpubdate||'',publishedAt:x.pubdate,authority:28}}),'PubMed')}
async function europePmc(q,n){const d=await requestJson('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query='+encodeURIComponent(q)+'&format=json&pageSize='+n);return normalizeRows((d.resultList?.result||[]).map(x=>({title:x.title||'',url:x.id?'https://europepmc.org/article/MED/'+x.id:'',description:x.journalTitle||'',content:[x.abstractText,x.authorString].filter(Boolean).join(' — '),publishedAt:x.firstPublicationDate,authority:27})),'Europe PMC')}
async function internetArchive(q,n){const d=await requestJson('https://archive.org/advancedsearch.php?q='+encodeURIComponent(q)+'&fl[]=identifier,title,description,date&rows='+n+'&page=1&output=json');return normalizeRows((d.response?.docs||[]).map(x=>({title:x.title||x.identifier||'',url:x.identifier?'https://archive.org/details/'+x.identifier:'',description:typeof x.description==='string'?x.description:'',content:typeof x.description==='string'?x.description:'',publishedAt:x.date,authority:16})),'Internet Archive')}
async function gdelt(q,n){const d=await requestJson('https://api.gdeltproject.org/api/v2/doc/doc?query='+encodeURIComponent(q)+'&mode=artlist&format=json&maxrecords='+n+'&sort=HybridRel');return normalizeRows((d.articles||[]).map(x=>({title:x.title||'',url:x.url||'',description:x.domain||x.sourcecountry||'',content:x.seendate||'',publishedAt:x.seendate,authority:20})),'GDELT')}
async function stackExchange(q,n){const d=await requestJson('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q='+encodeURIComponent(q)+'&site=stackoverflow&pagesize='+n);return normalizeRows((d.items||[]).map(x=>({title:x.title||'',url:x.link||'',description:'Stack Overflow',content:(x.tags||[]).join(' '),publishedAt:x.creation_date?new Date(x.creation_date*1000).toISOString():undefined,authority:21})),'Stack Overflow')}

async function directRss(url,source,n=20){const xml=await requestText(url,7000);const items=[...String(xml).matchAll(/<item>([\\s\\S]*?)<\\/item>/gi)].slice(0,n).map(m=>{const x=m[1],get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\\s\\S]*?)<\\/'+k+'>','i'))?.[1]||'').replace(/<!\\[CDATA\\[|\\]\\]>/g,'').trim();return {title:stripHtml(get('title')),url:get('link'),description:stripHtml(get('description')),content:stripHtml(get('description')),publishedAt:get('pubDate')||get('dc:date'),authority:24};});return normalizeRows(items,source)}
async function directNewsSources(q,n){const feeds=[['TechCrunch','https://techcrunch.com/feed/'],['Ars Technica','https://feeds.arstechnica.com/arstechnica/index'],['The Verge','https://www.theverge.com/rss/index.xml'],['BBC Technology','https://feeds.bbci.co.uk/news/technology/rss.xml']];const key=tokens(q);const rows=[];const settled=await Promise.allSettled(feeds.map(([name,url])=>directRss(url,name,Math.max(20,n))));settled.forEach((r,i)=>{if(r.status==='fulfilled'){const matched=r.value.filter(v=>{const hay=tokens([v.title,v.content].join(' '));return key.length<2||key.some(k=>hay.includes(k));});rows.push(...(matched.length?matched:r.value).slice(0,n));}});return rows}
async function googleNewsRss(q,n){
  const u='https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=fa&gl=IR&ceid=IR:fa';
  const xml=await requestText(u);
  const items=[...String(xml).matchAll(/<item>([\\s\\S]*?)<\\/item>/gi)].slice(0,n).map(m=>{
    const x=m[1],get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\\s\\S]*?)<\\/'+k+'>','i'))?.[1]||'').replace(/<!\\[CDATA\\[|\\]\\]>/g,'').trim();
    return {title:stripHtml(get('title')),url:get('link'),description:stripHtml(get('description')),content:stripHtml(get('description')),publishedAt:get('pubDate'),authority:23};
  });
  return normalizeRows(items,'Google News RSS');
}
async function bingNewsRss(q,n){
  const xml=await requestText('https://www.bing.com/news/search?q='+encodeURIComponent(q)+'&format=rss');
  const items=[...String(xml).matchAll(/<item>([\\s\\S]*?)<\\/item>/gi)].slice(0,n).map(m=>{
    const x=m[1],get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\\s\\S]*?)<\\/'+k+'>','i'))?.[1]||'').replace(/<!\\[CDATA\\[|\\]\\]>/g,'').trim();
    return {title:stripHtml(get('title')),url:get('link'),description:stripHtml(get('description')),content:stripHtml(get('description')),publishedAt:get('pubDate'),authority:21};
  });
  return normalizeRows(items,'Bing News RSS');
}
async function hackerNews(q,n){
  const d=await requestJson('https://hn.algolia.com/api/v1/search?query='+encodeURIComponent(q)+'&tags=story&hitsPerPage='+n);
  return normalizeRows((d.hits||[]).map(x=>({title:x.title||'',url:x.url||('https://news.ycombinator.com/item?id='+x.objectID),description:x.author||'',content:[x.story_text,x.title].filter(Boolean).join(' '),publishedAt:x.created_at,authority:19})),'Hacker News');
}
async function arxiv(q,n){
  const xml=await requestText('https://export.arxiv.org/api/query?search_query=all:'+encodeURIComponent(q)+'&start=0&max_results='+n);
  const entries=[...String(xml).matchAll(/<entry>([\\s\\S]*?)<\\/entry>/gi)].map(m=>m[1]).map(x=>{
    const get=k=>(x.match(new RegExp('<'+k+'[^>]*>([\\s\\S]*?)<\\/'+k+'>','i'))?.[1]||'').trim();
    return {title:stripHtml(get('title')),url:(x.match(/<id>([\\s\\S]*?)<\\/id>/i)?.[1]||'').trim(),description:stripHtml(get('summary')),content:stripHtml(get('summary')),publishedAt:get('published'),authority:26};
  });
  return normalizeRows(entries,'arXiv');
}
async function semanticScholar(q,n){
  const d=await requestJson('https://api.semanticscholar.org/graph/v1/paper/search?query='+encodeURIComponent(q)+'&limit='+n+'&fields=title,url,abstract,year,authors');
  return normalizeRows((d.data||[]).map(x=>({title:x.title||'',url:x.url||'',description:(x.authors||[]).map(a=>a.name).join(', '),content:x.abstract||'',publishedAt:x.year?String(x.year):undefined,authority:27})),'Semantic Scholar');
}
async function githubSearch(q,n){
  const d=await requestJson('https://api.github.com/search/repositories?q='+encodeURIComponent(q)+'&sort=stars&order=desc&per_page='+Math.min(100,n));
  return normalizeRows((d.items||[]).map(x=>({title:x.full_name||x.name||'',url:x.html_url||'',description:x.description||'',content:[x.description,x.language,x.topics?.join(' ')].filter(Boolean).join(' '),publishedAt:x.updated_at,authority:20})),'GitHub Public Repositories');
}
async function stackExchangeNetwork(q,n){
  const d=await requestJson('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q='+encodeURIComponent(q)+'&pagesize='+n+'&site=stackoverflow&filter=default');
  return normalizeRows((d.items||[]).map(x=>({title:x.title||'',url:x.link||'',description:'Stack Exchange',content:(x.tags||[]).join(' '),publishedAt:x.creation_date?new Date(x.creation_date*1000).toISOString():undefined,authority:20})),'Stack Exchange');
}
async function commonCrawlUrl(url){const u=encodeURIComponent(url),d=await requestJson('https://index.commoncrawl.org/CC-MAIN-2026-47-index?url='+u+'&output=json&filter=status:200&collapse=urlkey');const rows=String(d||'').split('\n').filter(Boolean).slice(0,20).map(line=>{try{const x=JSON.parse(line);return {title:x.url||url,url:x.url||url,description:'Common Crawl index',content:x.mime||'',publishedAt:x.timestamp,authority:14}}catch(_){return null}});return normalizeRows(rows,'Common Crawl')}
function absoluteUrl(base,href){try{return new URL(href,base).href}catch(_){return ''}}
function extractLinks(html,base){return [...String(html).matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map(m=>absoluteUrl(base,m[1])).filter(u=>/^https?:/i.test(u))}
async function crawl(seed,{depth=1,maxPages=20}={}){const queue=[{url:seed,depth:0}],seen=new Set(),docs=[];while(queue.length&&docs.length<Math.max(1,Math.min(100,maxPages))){const item=queue.shift(),url=item.url;if(seen.has(url)||item.depth>depth)continue;seen.add(url);try{const html=await requestText(url),text=stripHtml(html);docs.push({id:url,title:(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||url),url,content:text.slice(0,30000),source:'Shayn crawler',crawledAt:Date.now(),authority:12});if(item.depth<depth)for(const link of extractLinks(html,url)){try{if(new URL(link).origin===new URL(seed).origin&&!seen.has(link))queue.push({url:link,depth:item.depth+1})}catch(_){}}}catch(_){}}await putDocs(docs);return {ok:docs.length>0,documents:docs,pages:docs.length}}
function canonicalUrl(url){try{const u=new URL(String(url||''));u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$|^ref$/i.test(k))u.searchParams.delete(k);return u.href.replace(/\\/$/,'')}catch(_){return clean(url)}}
function expandNewsQuery(q){let s=clean(q);const map=[['ارز دیجیتال','cryptocurrency crypto digital assets'],['رمزارز','cryptocurrency crypto'],['بیت کوین','bitcoin btc'],['بیت‌کوین','bitcoin btc'],['اتریوم','ethereum eth'],['تتر','tether usdt'],['آخرین اخبار','latest news'],['اخبار','news'],['امروز','today'],['ایران','Iran'],['آمریکا','United States USA']];for(const [a,b] of map)if(s.includes(a))s+=' '+b;return s}
function diversify(rows){const counts=new Map();return [...rows].sort((a,b)=>{const pa=counts.get(a.source)||0,pb=counts.get(b.source)||0;return (Number(b.searchScore||0)-Math.min(pb,4)*2)-(Number(a.searchScore||0)-Math.min(pa,4)*2)}).map(r=>{counts.set(r.source,(counts.get(r.source)||0)+1);return r})}
async function enrichTop(rows,limit=18){const top=rows.slice(0,Math.max(0,Math.min(24,limit)));const enriched=await Promise.all(top.map(async row=>{const url=canonicalUrl(row.url);if(!/^https?:/i.test(url))return row;try{const html=await requestText(url,7000);const text=stripHtml(html);const meta=html.match(/<meta[^>]+(?:name|property)=[\"'](?:description|og:description)[\"'][^>]+content=[\"']([^\"']+)[\"'][^>]*>/i)?.[1]||'';return {...row,url,content:clean((row.content||'')+' '+meta+' '+text.slice(0,7000)).slice(0,9000),articleFetched:true}}catch(_){return row}}));const map=new Map(enriched.map(r=>[canonicalUrl(r.url),r]));return rows.map(r=>map.get(canonicalUrl(r.url))||r)}
function isResearch(q){return /doi|paper|research|article|مقاله|پژوهش|علمی|دانشگاه|تحقیق/i.test(q)}
function isNews(q){return /خبر|اخبار|امروز|آخرین|latest|news|breaking|2026/i.test(q)}
function isCode(q){return /code|کد|javascript|python|api|error|خطا|programming/i.test(q)}
function extractiveAnswer(q,rows,news=false){const usable=rows.filter(r=>String(r.content||'').trim().length>40).slice(0,6);if(!usable.length)return '';const lead=news?'آخرین نتایج مرتبط با «'+q+'» از چند منبع عمومی زنده جمع‌آوری و با توجه به تازگی و ارتباط مرتب شده‌اند.':'نتایج مرتبط با «'+q+'» از چند منبع عمومی جمع‌آوری و بر اساس ارتباط و اعتبار مرتب شده‌اند.';return lead+'\\n'+usable.slice(0,4).map((r,i)=>(i+1)+') '+clean(r.title||'بدون عنوان')+' — '+clean(r.content).slice(0,260)).join('\\n')}
export const shaynIndependentSearchCore={
 version:VERSION,id:'shayn-independent-search-core',name:'Shayn Independent Search Engine',
 async search(q,options={}){
    q=clean(q);if(!q)return {ok:false,results:[],providers:[],independent:true,live:false,diagnostics:[]};
    const requested=Math.max(5,Math.min(20000,Number(options.max_results)||20));
    const news=isNews(q),research=isResearch(q),code=isCode(q),queryForNews=news?expandNewsQuery(q):q;
    const diagnostics=[],jobs=[];const addJob=(name,fn)=>jobs.push({name,fn});
    addJob('Wikipedia',()=>wikipedia(q,Math.min(50,Math.max(10,requested))));addJob('Wikidata',()=>wikidata(q,Math.min(50,Math.max(8,requested))));addJob('OpenAlex',()=>openalex(q,Math.min(100,Math.max(10,requested))));addJob('Internet Archive',()=>internetArchive(q,Math.min(50,Math.max(8,requested))));
    if(news){addJob('GDELT expanded',()=>gdelt(queryForNews,Math.min(120,Math.max(20,requested))));addJob('GDELT original',()=>gdelt(q,Math.min(80,Math.max(15,requested))));addJob('Direct News Feeds',()=>directNewsSources(queryForNews,Math.min(30,Math.max(10,requested))));}
    if(research){addJob('Crossref',()=>crossref(q,Math.min(100,Math.max(10,requested))));addJob('Europe PMC',()=>europePmc(q,Math.min(100,Math.max(10,requested))));addJob('PubMed',()=>pubmed(q,Math.min(100,Math.max(10,requested))));addJob('arXiv',()=>arxiv(q,Math.min(100,Math.max(10,requested))));addJob('Semantic Scholar',()=>semanticScholar(q,Math.min(100,Math.max(10,requested))));}
    if(code){addJob('Stack Overflow',()=>stackExchange(q,Math.min(100,Math.max(10,requested))));addJob('GitHub Public Repositories',()=>githubSearch(q,Math.min(100,Math.max(10,requested))));addJob('Hacker News',()=>hackerNews(q,Math.min(100,Math.max(10,requested))));}
    const settled=await Promise.allSettled(jobs.map(x=>x.fn())),live=[];
    settled.forEach((x,i)=>{if(x.status==='fulfilled'){const rows=Array.isArray(x.value)?x.value:[];live.push(...rows);diagnostics.push({source:jobs[i].name,status:'success',count:rows.length});}else diagnostics.push({source:jobs[i].name,status:'failed',error:x.reason?.message||String(x.reason)})});
    const local=await allDocs(5000),normalized=normalizeRows([...live,...local],'Shayn').map(r=>({...r,url:canonicalUrl(r.url)}));
    const ranked=dedupe(normalized).map(r=>({...r,searchScore:scoreResult(r,q)+(news&&r.publishedAt?Math.max(0,30-Math.max(0,(Date.now()-new Date(r.publishedAt).getTime())/3600000)):0)+(news&&/GDELT/i.test(r.source)?4:0)})).sort((a,b)=>b.searchScore-a.searchScore);
    const diversified=diversify(ranked).slice(0,Math.min(requested,500)),enriched=await enrichTop(diversified,news?24:12);
    const final=dedupe(enriched.map(r=>({...r,searchScore:scoreResult(r,q)+(news&&r.publishedAt?Math.max(0,30-Math.max(0,(Date.now()-new Date(r.publishedAt).getTime())/3600000)):0)}))).sort((a,b)=>b.searchScore-a.searchScore).slice(0,Math.min(requested,200));
    await putDocs(final);const providers=[...new Set(final.map(x=>x.source).filter(Boolean))];
    return {ok:final.length>0,query:q,results:final,providers,sourceCount:final.length,sourcesAttempted:diagnostics.length,diagnostics,deepSearch:requested>20,requested,independent:true,live:true,apiKeyRequired:false,agentRequired:false,coverage:'wide-public-web-federation',answer:extractiveAnswer(q,final,news)};
  },
async crawl(url,options={}){return crawl(String(url||''),options)},
 async crawlIndexForUrl(url){try{return await commonCrawlUrl(String(url||''))}catch(_){return {ok:false,documents:[],error:'Common Crawl index unavailable'}}},
 async searchLocal(q,limit=20){return (await allDocs(5000)).map(r=>({...r,searchScore:scoreResult(r,q)})).sort((a,b)=>b.searchScore-a.searchScore).slice(0,Math.max(1,Math.min(100,limit)))},
 async status(){return {version:VERSION,independent:true,apiKeyRequired:false,localIndexAvailable:typeof indexedDB!=='undefined',publicSources:['Wikipedia','Wikidata','OpenAlex','Crossref','Europe PMC','PubMed','GDELT','Direct News Feeds','Internet Archive','Stack Overflow','Stack Exchange','arXiv','Semantic Scholar','GitHub Public Repositories','Hacker News','Common Crawl index'],crawler:'on-demand polite same-origin browser crawl',coverage:'wide public-web federation',globalIndex:false,agentRequired:false,searchStrategy:'federated public indexes + local index + ranking + deduplication + freshness + direct enrichment',note:'A literal all-Internet index cannot be created inside a static browser page; web-scale search needs distributed crawling, storage and ranking infrastructure. Shayn therefore searches multiple live public indexes and can expand its own local index.'}}
};
if(typeof window!=='undefined')window.shaynIndependentSearchCore=shaynIndependentSearchCore;
