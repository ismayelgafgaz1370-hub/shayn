// Shayn Knowledge Retrieval Core v360
// Multi-source retrieval layer: local corpus + authoritative public indexes + freshness.
// It never pretends that a domain profile itself is a knowledge corpus.
const FAST_RETRIEVAL_POLICY={cacheTtlMs:120000,maxResults:12,parallel:true,fastPathSimpleQueries:true};
 CACHE_PREFIX='shayn.retrieval.v2:';
const clean=v=>String(v??'').normalize('NFKC').trim();
const fa=q=>/[\u0600-\u06ff]/.test(q)?'fa':'en';
function cacheGet(k){try{const x=JSON.parse(localStorage.getItem(CACHE_PREFIX+k)||'null');return x&&Date.now()-x.time<21600000?x.data:null}catch(_){return null}}
function cacheSet(k,d){try{localStorage.setItem(CACHE_PREFIX+k,JSON.stringify({time:Date.now(),data:d}))}catch(_){}}
async function req(url,timeout=8000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeout);try{const r=await fetch(url,{cache:'no-store',headers:{Accept:'application/json'},signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
function norm(rows,source,authority=10){return (rows||[]).filter(Boolean).map(r=>({title:clean(r.title),description:clean(r.description),excerpt:clean(r.excerpt||r.content),url:r.url||'',source:r.source||source,authority:r.authority||authority,publishedAt:r.publishedAt||''})).filter(r=>r.title||r.excerpt)}
async function wikipedia(q,n){const lang=fa(q);const d=await req('https://'+lang+'.wikipedia.org/w/rest.php/v1/search/page?q='+encodeURIComponent(q)+'&limit='+n);return norm((d.pages||[]).map(p=>({title:p.title,description:p.description,excerpt:String(p.excerpt||'').replace(/<[^>]+>/g,' '),url:p.key?'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(String(p.key).replace(/ /g,'_')):''})),'Wikipedia',18)}
async function wikidata(q,n){const d=await req('https://www.wikidata.org/w/api.php?action=wbsearchentities&search='+encodeURIComponent(q)+'&language=fa&uselang=fa&format=json&limit='+n+'&origin=*');return norm((d.search||[]).map(x=>({title:x.label||x.id,description:x.description,excerpt:x.match?.text,url:x.concepturi||('https://www.wikidata.org/wiki/'+x.id)})),'Wikidata',22)}
async function crossref(q,n){const d=await req('https://api.crossref.org/works?query.bibliographic='+encodeURIComponent(q)+'&rows='+n);return norm((d.message?.items||[]).map(x=>({title:x.title?.[0],description:x.publisher,excerpt:x.abstract||x.container-title?.[0],url:x.URL,publishedAt:x.published?.['date-time']})),'Crossref',25)}
async function openalex(q,n){const d=await req('https://api.openalex.org/works?search='+encodeURIComponent(q)+'&per-page='+n);return norm((d.results||[]).map(x=>({title:x.title,description:x.primary_location?.source?.display_name,excerpt:(x.concepts||[]).map(c=>c.display_name).join(', '),url:x.primary_location?.landing_page_url||x.doi,publishedAt:x.publication_date})),'OpenAlex',24)}
async function pubmed(q,n){const s=await req('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term='+encodeURIComponent(q)+'&retmode=json&retmax='+n);const ids=s.esearchresult?.idlist||[];if(!ids.length)return[];const d=await req('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id='+ids.join(',')+'&retmode=json');return norm(ids.map(id=>{const x=d.result?.[id]||{};return{title:x.title,description:x.fulljournalname,url:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/',publishedAt:x.pubdate}}),'PubMed',28)}
function score(r,q){const terms=clean(q).toLocaleLowerCase().split(/\s+/).filter(x=>x.length>2);const text=(r.title+' '+r.description+' '+r.excerpt).toLocaleLowerCase();return Number(r.authority||0)+terms.reduce((n,t)=>n+(text.includes(t)?5:0),0)+(r.title?.toLocaleLowerCase().includes(clean(q).toLocaleLowerCase())?20:0)}
function dedupe(rows){const seen=new Set();return rows.filter(r=>{const k=(r.url||r.title).toLocaleLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true})}
export const shaynKnowledgeRetrievalCore={
 id:'shayn-knowledge-retrieval-core',version:370,
 async search(query,options={}){
  const q=clean(query);if(!q)return{ok:false,results:[],sources:[],diagnostics:[]};
  const key=q.toLocaleLowerCase(),cached=cacheGet(key);if(cached)return{...cached,cached:true};
  const n=Math.max(3,Math.min(12,Number(options.limit||8))), jobs=[
   ['Wikipedia',()=>wikipedia(q,n)],['Wikidata',()=>wikidata(q,n)],['OpenAlex',()=>openalex(q,n)],['Crossref',()=>crossref(q,n)]
  ];
  if(/پزش|بیمار|دارو|medical|medicine|health|clinical|cancer|disease/i.test(q))jobs.push(['PubMed',()=>pubmed(q,n)]);
  const settled=await Promise.allSettled(jobs.map(x=>x[1]));const rows=[],diagnostics=[];
  settled.forEach((x,i)=>{if(x.status==='fulfilled'){rows.push(...x.value);diagnostics.push({source:jobs[i][0],status:'success',count:x.value.length})}else diagnostics.push({source:jobs[i][0],status:'failed',error:x.reason?.message||String(x.reason)})});
  const final=dedupe(rows).sort((a,b)=>score(b,q)-score(a,q)).slice(0,n);
  const out={ok:final.length>0,query:q,results:final,sources:[...new Set(final.map(x=>x.source))],diagnostics,live:true,authoritativeSources:final.filter(x=>x.authority>=24).length};
  cacheSet(key,out);return out;
 },
 async buildContext(query,options={}){
  const d=await this.search(query,options);if(!d.ok)return '';
  return d.results.map((r,i)=>'[منبع '+(i+1)+' | '+r.source+' | اعتبار '+r.authority+'] '+[r.title,r.description,r.excerpt].filter(Boolean).join(' — ')).join('\n');
 },
 async status(){return{id:this.id,version:this.version,multiSource:true,sources:['Wikipedia','Wikidata','OpenAlex','Crossref','PubMed conditional'],live:true,corpusMode:'retrieval',notTraining:true}}
};
if(typeof window!=='undefined')window.shaynKnowledgeRetrievalCore=shaynKnowledgeRetrievalCore;
