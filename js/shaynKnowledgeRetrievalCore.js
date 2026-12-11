// Shayn Knowledge Retrieval Core v283
// Public, on-demand retrieval from Wikimedia Wikipedia. Fail-soft and cached.
// It supplements Shayn's local knowledge; it never replaces explicit live-data routing.

const CACHE_PREFIX='shayn.wikimedia.cache.v1:';
const clean=v=>String(v??'').normalize('NFKC').trim();

function languageFor(query){
  const q=clean(query);
  if(/[\u0600-\u06ff]/.test(q)) return 'fa';
  if(/[\u00c0-\u024f]/.test(q)) return 'en';
  return 'en';
}
async function requestJson(url,timeoutMs=7000){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const r=await fetch(url,{headers:{Accept:'application/json','Api-User-Agent':'Shayn/283'},cache:'no-store',signal:controller.signal});
    if(!r.ok) throw new Error('HTTP '+r.status);
    return await r.json();
  }finally{clearTimeout(timer);}
}
function cacheGet(key){
  try{
    const raw=localStorage.getItem(CACHE_PREFIX+key);
    if(!raw) return null;
    const item=JSON.parse(raw);
    if(Date.now()-Number(item.time||0)>86400000) return null;
    return item.data||null;
  }catch(_){return null;}
}
function cacheSet(key,data){
  try{localStorage.setItem(CACHE_PREFIX+key,JSON.stringify({time:Date.now(),data}));}catch(_){}
}
export const shaynKnowledgeRetrievalCore={
  id:'shayn-knowledge-retrieval-core',
  async search(query,options={}){
    const q=clean(query);
    if(!q) return {ok:false,results:[],source:'wikimedia'};
    const language=options.language||languageFor(q);
    const limit=Math.max(1,Math.min(5,Number(options.limit||3)));
    const cacheKey=language+':'+q.toLocaleLowerCase();
    const cached=cacheGet(cacheKey);
    if(cached) return {...cached,cached:true};
    const base='https://'+language+'.wikipedia.org/w/rest.php/v1/search/page';
    const url=base+'?q='+encodeURIComponent(q)+'&limit='+limit;
    try{
      const data=await requestJson(url);
      const pages=Array.isArray(data?.pages)?data.pages:[];
      const results=pages.map(p=>({
        title:clean(p?.title),
        description:clean(p?.description),
        excerpt:clean(String(p?.excerpt||'').replace(/<[^>]+>/g,' ')),
        key:clean(p?.key),
        source:'Wikipedia '+language,
        url:p?.key?'https://'+language+'.wikipedia.org/wiki/'+encodeURIComponent(String(p.key).replace(/ /g,'_')):''
      })).filter(x=>x.title||x.excerpt);
      const out={ok:results.length>0,results,source:'Wikimedia Wikipedia',language,query:q};
      cacheSet(cacheKey,out);
      return out;
    }catch(error){
      return {ok:false,results:[],source:'Wikimedia Wikipedia',language,query:q,error:error?.message||String(error)};
    }
  },
  async buildContext(query,options={}){
    const data=await this.search(query,options);
    if(!data.ok) return '';
    return data.results.map((r,i)=>'[منبع دانش عمومی '+(i+1)+'] '+[r.title,r.description,r.excerpt].filter(Boolean).join(' — ')).join('\n');
  }
};
if(typeof window!=='undefined') window.shaynKnowledgeRetrievalCore=shaynKnowledgeRetrievalCore;
