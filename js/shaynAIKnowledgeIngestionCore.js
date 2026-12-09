// Shayn AI Knowledge Ingestion Core v284
// On-demand retrieval from official public model documentation.
// It stores compact factual snapshots with provenance instead of copying protected corpora.

import { shaynAIKnowledgeRegistry } from './shaynAIKnowledgeRegistry.js?v=284';

const CACHE='shayn.ai.knowledge.v2:';
const clean=v=>String(v??'').normalize('NFKC').trim();
async function fetchText(url,timeoutMs=9000){
 const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const r=await fetch(url,{headers:{Accept:'text/html,application/json'},cache:'no-store',signal:controller.signal});
  if(!r.ok) throw new Error('HTTP '+r.status);
  return await r.text();
 }finally{clearTimeout(timer);}
}
function cacheGet(k){try{const x=JSON.parse(localStorage.getItem(CACHE+k)||'null');return x&&Date.now()-x.t<7*86400000?x.data:null;}catch(_){return null;}}
function cacheSet(k,data){try{localStorage.setItem(CACHE+k,JSON.stringify({t:Date.now(),data}));}catch(_){}}
function stripHtml(html){return clean(html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&')).replace(/\s+/g,' ');}
function snippets(text,terms){
 const t=stripHtml(text); const out=[];
 for(const term of terms.slice(0,8)){
  const i=t.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());
  if(i>=0) out.push(t.slice(Math.max(0,i-180),Math.min(t.length,i+520)));
 }
 return [...new Set(out)].slice(0,6);
}
export const shaynAIKnowledgeIngestionCore={
 id:'shayn-ai-knowledge-ingestion-core',
 registry:shaynAIKnowledgeRegistry,
 async ingestFamily(familyId,options={}){
  const family=shaynAIKnowledgeRegistry.families.find(x=>x.family.toLocaleLowerCase()===String(familyId||'').toLocaleLowerCase()||x.lab.toLocaleLowerCase()===String(familyId||'').toLocaleLowerCase());
  if(!family) return {ok:false,error:'family_not_found'};
  const sources=family.sourceIds.map(id=>shaynAIKnowledgeRegistry.source(id)).filter(Boolean);
  const records=[];
  for(const s of sources){
   const key=s.id; const cached=cacheGet(key);
   if(cached){records.push(cached);continue;}
   try{
    const raw=await fetchText(s.url);
    const excerpt=snippets(raw,[family.family,family.lab,...family.areas]);
    const record={family:family.family,lab:family.lab,sourceId:s.id,source:s.name,url:s.url,retrievedAt:new Date().toISOString(),excerpt};
    cacheSet(key,record); records.push(record);
   }catch(error){records.push({family:family.family,lab:family.lab,sourceId:s.id,source:s.name,url:s.url,error:error?.message||String(error)});}
  }
  return {ok:true,family,records};
 },
 async buildContext(query,options={}){
  const q=clean(query).toLocaleLowerCase();
  const matches=shaynAIKnowledgeRegistry.find(q);
  const families=matches.length?matches:shaynAIKnowledgeRegistry.families.filter(x=>x.areas.some(a=>q.includes(a.split(' ')[0])));
  const selected=families.slice(0,Math.max(1,Math.min(3,Number(options.maxFamilies||2))));
  const chunks=[];
  for(const f of selected){
   const result=await this.ingestFamily(f.family);
   if(result.ok) chunks.push('خانواده مدل: '+f.family+' | سازنده: '+f.lab+' | حوزه‌ها: '+f.areas.join('، ')+'\n'+result.records.map(r=>'منبع: '+r.source+' | بازیابی: '+r.retrievedAt+'\n'+(r.excerpt||'')).join('\n'));
  }
  return chunks.join('\n\n');
 },
 status(){return {version:284,families:shaynAIKnowledgeRegistry.families.length,sources:shaynAIKnowledgeRegistry.sources.length,policy:shaynAIKnowledgeRegistry.policy};}
};
if(typeof window!=='undefined') window.shaynAIKnowledgeIngestionCore=shaynAIKnowledgeIngestionCore;
