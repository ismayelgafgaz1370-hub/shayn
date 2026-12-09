// Shayn Independent Search Engine
// Local-first web index: documents are stored and searched by Shayn itself.
// External search providers are optional discovery sources, not the search index.

const DB_NAME = 'shayn-independent-search';
const DB_VERSION = 1;
const STORE = 'documents';

function normalizeText(value='') {
  return String(value)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[يى]/g,'ی')
    .replace(/ك/g,'ک')
    .replace(/[\u200c\u200d]/g,' ')
    .replace(/[^\p{L}\p{N}\s._:/-]+/gu,' ')
    .replace(/\s+/g,' ')
    .trim();
}

function tokens(value='') {
  return [...new Set(normalizeText(value).split(/\s+/).filter(x=>x.length>1))];
}

function openDb() {
  return new Promise((resolve,reject)=>{
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{ const db=req.result; if(!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE,{keyPath:'id'}); };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}

async function dbPut(doc) {
  const db=await openDb();
  if(!db) return false;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readwrite');
    tx.objectStore(STORE).put(doc);
    tx.oncomplete=()=>{db.close();resolve(true);};
    tx.onerror=()=>{db.close();reject(tx.error);};
  });
}

async function dbAll() {
  const db=await openDb();
  if(!db) return [];
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readonly');
    const req=tx.objectStore(STORE).getAll();
    req.onsuccess=()=>{db.close();resolve(req.result||[]);};
    req.onerror=()=>{db.close();reject(req.error);};
  });
}

export class IndependentSearchEngine {
  constructor() {
    this.memory = new Map();
    this.ready = false;
    this.documentCount = 0;
    this.lastCrawl = null;
    this.initPromise = this.init();
  }

  async init() {
    try {
      const docs=await dbAll();
      for(const doc of docs) this.memory.set(doc.id,doc);
      this.documentCount=this.memory.size;
    } catch (_) {}
    this.ready=true;
    return this;
  }

  async waitReady() { await this.initPromise; return this; }

  async indexDocument(input={}) {
    const url=String(input.url||'').trim();
    const title=String(input.title||url).trim();
    const content=String(input.content||'').trim();
    if(!url && !title && !content) return null;
    const id=url||'local:'+btoa(unescape(encodeURIComponent(title))).slice(0,120);
    const text=normalizeText(title+' '+content);
    const doc={
      id,url,title,content:content.slice(0,100000),
      normalized:text,
      tokens:tokens(text),
      indexedAt:new Date().toISOString(),
      source:'shayn'
    };
    this.memory.set(id,doc);
    this.documentCount=this.memory.size;
    try { await dbPut(doc); } catch (_) {}
    return {id,url,title};
  }

  async indexResults(results=[]) {
    await this.waitReady();
    let count=0;
    for(const row of results) {
      if(!row?.url && !row?.title) continue;
      await this.indexDocument({
        url:row.url,
        title:row.title,
        content:row.content||row.description||''
      });
      count++;
    }
    return count;
  }

  searchSync(query,limit=20) {
    const qTokens=tokens(query);
    if(!qTokens.length) return [];
    const qSet=new Set(qTokens);
    const scored=[];
    for(const doc of this.memory.values()) {
      const hay=doc.normalized||normalizeText(doc.title+' '+doc.content);
      let score=0;
      for(const token of qTokens) {
        const occurrences=hay.split(token).length-1;
        if(occurrences>0) score += Math.min(8,occurrences)*2;
        if(normalizeText(doc.title).includes(token)) score += 6;
        if(normalizeText(doc.url).includes(token)) score += 2;
      }
      const overlap=doc.tokens ? doc.tokens.filter(t=>qSet.has(t)).length : 0;
      score += overlap*3;
      if(score>0) scored.push({
        title:doc.title||doc.url,
        url:doc.url,
        content:doc.content||'',
        score,
        provider:'Shayn Index',
        source:'shayn-independent-index'
      });
    }
    return scored.sort((a,b)=>b.score-a.score).slice(0,Math.max(1,limit));
  }

  async search(query,options={}) {
    await this.waitReady();
    return {
      results:this.searchSync(query,options.limit||options.max_results||20),
      documentCount:this.documentCount,
      independent:true,
      engine:'Shayn Independent Search Engine'
    };
  }

  async crawl(seedUrls=[],options={}) {
    await this.waitReady();
    const queue=[...new Set((Array.isArray(seedUrls)?seedUrls:[seedUrls]).filter(Boolean))];
    const seen=new Set();
    const maxPages=Math.min(100,Math.max(1,Number(options.maxPages)||20));
    const maxLinks=Math.min(50,Math.max(1,Number(options.maxLinks)||20));
    let indexed=0;
    while(queue.length && indexed<maxPages) {
      const url=queue.shift();
      if(seen.has(url)) continue;
      seen.add(url);
      try {
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),Number(options.timeoutMs)||10000);
        const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:controller.signal});
        clearTimeout(timer);
        if(!response.ok) continue;
        const html=await response.text();
        const title=(html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]||url).replace(/<[^>]+>/g,' ').trim();
        const text=html
          .replace(/<script[\\s\\S]*?<\\/script>/gi,' ')
          .replace(/<style[\\s\\S]*?<\\/style>/gi,' ')
          .replace(/<[^>]+>/g,' ')
          .replace(/\\s+/g,' ')
          .trim();
        await this.indexDocument({url,title,content:text});
        indexed++;
        const links=[...html.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map(m=>m[1]);
        for(const href of links.slice(0,maxLinks)) {
          try {
            const absolute=new URL(href,url).href;
            if(/^https?:\\/\\//i.test(absolute) && !seen.has(absolute)) queue.push(absolute);
          } catch (_) {}
        }
      } catch (_) {}
    }
    this.lastCrawl={at:new Date().toISOString(),seedUrls,seen:seen.size,indexed};
    return this.lastCrawl;
  }

  async clear() {
    this.memory.clear();
    this.documentCount=0;
    try {
      const db=await openDb();
      if(db) await new Promise((resolve,reject)=>{
        const tx=db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete=()=>{db.close();resolve();};
        tx.onerror=()=>{db.close();reject(tx.error);};
      });
    } catch (_) {}
    return true;
  }

  getStatus() {
    return {
      independent:true,
      ready:this.ready,
      documentCount:this.documentCount,
      lastCrawl:this.lastCrawl,
      storage:'IndexedDB',
      externalProviderRequired:false
    };
  }
}

export const independentSearchEngine = new IndependentSearchEngine();
