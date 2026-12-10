// Shayn Universal Knowledge Core v300
// Broad runtime knowledge expansion: domain coverage, source routing, query expansion,
// provenance, freshness and cross-domain synthesis. It does not claim proprietary model training.
const clean=v=>String(v??'').normalize('NFKC').trim();
const DOMAINS=[
 'world-history','country-history','ancient-history','medieval-history','modern-history','contemporary-history','civilization-history','archaeology','historical-geography','history-of-science','history-of-technology','astronomy','astrophysics','cosmology','planetary-science','stellar-astronomy','galactic-astronomy','exoplanetology','astrobiology','solar-physics','heliophysics','observational-astronomy','radio-astronomy','optical-astronomy','infrared-astronomy','x-ray-astronomy','gamma-ray-astronomy','gravitational-wave-astronomy','celestial-mechanics','space-weather','astrometry','cosmic-history','astronomy-history','geological-history','human-evolution','prehistory','religion','comparative-religion','islamic-studies','quranic-studies','hadith','tafsir','fiqh','kalam','christian-theology','biblical-studies','jewish-studies','hindu-studies','buddhist-studies','sikh-studies','jain-studies','zoroastrian-studies','bahai-studies','taoism','confucianism','shinto','mythology','religious-history','mysticism','esotericism','hermeticism','alchemy-history','astrology-history','folklore','occult-studies','sports-science','exercise-physiology','biomechanics','kinesiology','sports-psychology','sports-nutrition','strength-conditioning','sports-medicine','injury-prevention','performance-analysis','sports-statistics',
 'math','statistics','physics','chemistry','biology','medicine','pharmacology','neuroscience',
 'computer-science','software','javascript','python','web','networking','databases','cloud',
 'cybersecurity','cryptography','ai-ml','nlp','computer-vision','robotics','electronics',
 'mechanics','automotive','aerospace','marine','energy','materials','manufacturing',
 'earth-science','climate','astronomy','geography','history','archaeology','philosophy',
 'psychology','sociology','economics','finance','accounting','business','management',
 'marketing','law','public-policy','languages','linguistics','education','communication',
 'data-science','statistics-methods','research-methods','privacy','safety','agriculture',
 'construction','architecture','medicine-evidence','nutrition','environment','transport',
 'travel','food','culture','art','literature','literary-criticism','poetics','poetry','persian-literature','persian-poetry','prosody','rhetoric','dream-interpretation','dream-studies','oneirology','music','film','sports','games','consumer-tech',
 'products','shopping','local-services','news','geopolitics','iran','middle-east','world',
 'religion','ethics','open-source','github','standards','regulations','patents','science-news','restricted-books','censorship-history','banned-literature','controversial-works','forbidden-knowledge-history'
];
import { shaynKnowledgeLibrary } from './shaynKnowledgeLibrary.js?v=301';
import { FRONTIER_LLM_KNOWLEDGE_ATLAS } from './shaynFrontierKnowledgeAtlas.js?v=1';



const PHILOSOPHY_LOGIC={
 philosophy:['metaphysics','epistemology','ethics','logic','aesthetics','political philosophy','philosophy of science','philosophy of mind','philosophy of language','philosophy of mathematics','philosophy of religion','social philosophy','existentialism','phenomenology','pragmatism','analytic philosophy','continental philosophy','ancient philosophy','medieval philosophy','modern philosophy','contemporary philosophy'],
 traditions:['Greek','Islamic','Persian','Indian','Chinese','Jewish','Christian','African','Buddhist','Japanese','Western'],
 logic:['propositional logic','predicate logic','modal logic','temporal logic','deontic logic','many-valued logic','fuzzy logic','paraconsistent logic','syllogistic logic','inductive reasoning','deductive reasoning','abductive reasoning','informal fallacies','argument analysis','proof theory','model theory','set theory','computational logic'],
 principles:['distinguish valid inference from true premises','separate argument, evidence and conclusion','identify hidden assumptions and fallacies','represent uncertainty instead of forcing certainty','compare philosophical positions fairly']
};

const KNOWLEDGE_PROFILES={
 'astronomy':{subjects:['celestial mechanics','stars','galaxies','black holes','cosmology','exoplanets','observational methods'],methods:['observation','spectroscopy','photometry','astrometry','orbital dynamics','statistical inference'],rule:'Use physical evidence and distinguish established observations from hypotheses.'},
 'world-history':{subjects:['civilizations','states','empires','wars','trade','migration','technology','culture','politics','economics'],methods:['chronology','primary sources','archaeology','historiography','comparative history'],rule:'Treat borders, names and political entities as time-dependent and distinguish evidence from later interpretation.'},
 'country-history':{subjects:['origins','dynasties','colonial periods','independence','constitutions','wars','economy','society','culture','modern politics'],methods:['national archives','primary documents','archaeology','demography','historiography'],rule:'Cover predecessor states and changing borders rather than projecting current borders backward.'},
 'religion':{subjects:['scriptures','theology','rituals','ethics','institutions','sects','history','mysticism','comparative religion'],methods:['textual criticism','historical analysis','comparative study','anthropology'],rule:'Separate scripture, tradition, interpretation, historical evidence and academic scholarship.'},
 'esotericism':{subjects:['hermeticism','alchemy','mysticism','symbolism','divination','occult literature','folklore'],methods:['history of ideas','textual study','anthropology','cultural history'],rule:'Present supernatural claims as beliefs or historical claims unless supported by reliable scientific evidence.'},
 'sports-science':{subjects:['exercise physiology','biomechanics','kinesiology','nutrition','psychology','strength and conditioning','injury prevention','performance analysis'],methods:['controlled studies','measurement','statistics','load monitoring','biomechanical analysis'],rule:'For medical or high-risk advice, prioritize evidence-based guidance and individual professional assessment.'},
 'philosophy':{subjects:[...PHILOSOPHY_LOGIC.philosophy,...PHILOSOPHY_LOGIC.traditions],methods:['conceptual analysis','argument analysis','thought experiments','historical interpretation'],rule:'Separate philosophical argument from empirical fact and identify premises and assumptions.'},
 'logic':{subjects:PHILOSOPHY_LOGIC.logic,methods:['formalization','proof','counterexample','truth tables','semantic analysis'],rule:'Check validity, soundness, assumptions and quantifiers before accepting a conclusion.'},
 'literature':{subjects:['literary theory','literary history','genres','narratology','close reading','comparative literature','literary criticism','Persian literature','Arabic literature','world literature'],methods:['close reading','textual criticism','comparative analysis','historical context','narrative analysis'],rule:'Separate the text itself, historical context, authorial evidence, critical interpretation and reader response.'},
 'poetry':{subjects:['poetics','poetry analysis','poetic forms','imagery','metaphor','symbolism','rhythm','rhyme','meter','free verse','classical poetry','modern poetry'],methods:['prosodic analysis','rhetorical analysis','close reading','comparative poetics','stylistic analysis'],rule:'Analyze meaning, imagery, sound, meter, rhyme, form and historical context separately; distinguish interpretation from established textual fact.'},
 'persian-literature':{subjects:['Persian literary history','classical Persian literature','modern Persian literature','Persian poetry','Persian prose','Persian literary criticism'],methods:['textual criticism','historical reading','comparative Persian studies','stylistics'],rule:'Respect historical periods, manuscript/textual variants and the distinction between attribution, quotation and later interpretation.'},
 'persian-poetry':{subjects:['Ferdowsi','Rumi','Hafez','Saadi','Omar Khayyam','Attar','Nizami','Mowlana','classical Persian poetry','ghazal','qasida','masnavi','rubai','qetee','modern Persian poetry','Nima Yushij','Shamlou'],methods:['aruz prosody','rhyme analysis','radif analysis','rhetoric','imagery','intertextual reading'],rule:'For Persian verse, consider aruz meter, rhyme, radif, rhetorical figures, imagery and historical context before interpretation.'},
 'dream-interpretation':{subjects:['dream interpretation','symbolic dreams','traditional dream dictionaries','Islamic dream interpretation','Persian dream interpretation','folk dream beliefs','dream symbolism','Freudian dream theory','Jungian dream theory','oneirology'],methods:['symbolic interpretation','cultural comparison','historical source analysis','psychological interpretation'],rule:'Present dream meanings as traditional, cultural or psychological interpretations—not scientific predictions. Avoid claiming a symbol has one universal meaning.'},
 'dream-studies':{subjects:['oneirology','sleep dreams','dream recall','dream content','dream research','sleep psychology'],methods:['sleep research','psychology','neuroscience','content analysis','cross-cultural research'],rule:'Separate empirical dream science from traditional dream interpretation and clearly label uncertainty.'},

 'restricted-knowledge':{subjects:['censorship history','banned books','suppressed literature','controversial publications','political censorship','religious censorship','scientific controversies','samizdat','underground publishing','book bans','library restrictions'],methods:['bibliographic research','censorship history','archival research','textual criticism','comparative law','historiography'],rule:'Treat banned status as a historical/legal fact tied to a place and time; distinguish the reason for restriction from the truth or falsity of the work.'},
 'science':{subjects:['mathematics','physics','chemistry','biology','earth science','computer science'],methods:['hypothesis testing','measurement','experimentation','mathematical modeling','statistics'],rule:'Distinguish empirical evidence, model assumptions and uncertainty.'}
};
function knowledgeFor(query){
 const q=clean(query).toLocaleLowerCase();
 const hits=[];
 for(const [id,p] of Object.entries(KNOWLEDGE_PROFILES)){
  const terms=[id,...p.subjects,...p.methods].map(x=>x.toLocaleLowerCase());
  if(terms.some(t=>q.includes(t)||q.includes(t.replace(/-/g,' ')))) hits.push({domain:id,...p});
 }
 return hits.length?hits:[{domain:'general',subjects:[],methods:[],rule:'Separate facts, inference and assumptions; verify important claims.'}];
}

const SOURCE_GROUPS=[
 {id:'official',priority:1,patterns:[/\.gov(?:\.|$)/i,/\.int(?:\.|$)/i,/who\.int/i,/un\.org/i,/worldbank\.org/i,/imf\.org/i,/nasa\.gov/i,/noaa\.gov/i,/ietf\.org/i,/w3\.org/i,/ecma-international\.org/i,/iso\.org/i,/openai\.com/i,/anthropic\.com/i,/deepmind\.google/i,/microsoft\.com/i,/aws\.amazon\.com/i]},
 {id:'primary-research',priority:2,patterns:[/arxiv\.org/i,/pubmed\.ncbi\.nlm\.nih\.gov/i,/europepmc\.org/i,/crossref\.org/i,/openalex\.org/i,/doi\.org/i]},
 {id:'reference',priority:3,patterns:[/wikipedia\.org/i,/wikidata\.org/i,/britannica\.com/i]},
 {id:'community',priority:4,patterns:[/github\.com/i,/stackoverflow\.com/i,/reddit\.com/i]},
 {id:'general',priority:5,patterns:[]}
];
const FULL_SPORTS_KNOWLEDGE={
 football:{rules:['laws of the game','offside','fouls','cards','set pieces','VAR'],tactics:['formations','pressing','build-up','transitions','low block','high line','set-piece strategy'],analysis:['xG','xA','possession','pressing','passing networks','player roles','match analysis'],coverage:['club','national','women','youth','futsal','beach soccer']},
 chess:{rules:['board and pieces','legal moves','check','checkmate','draws','castling','en passant','promotion','touch-move'],strategy:['opening principles','opening theory','middlegame plans','endgames','pawn structures','prophylaxis'],tactics:['fork','pin','skewer','discovered attack','double attack','sacrifice','zugzwang'],analysis:['PGN','notation','evaluation','engine-assisted analysis','time management'],coverage:['classical','rapid','blitz','bullet','correspondence','online','over-the-board']},
 allSports:{scope:'all recognized sports and sporting activities',fields:['official rules','competition formats','positions and roles','technique','tactics','training','conditioning','sports nutrition','injury prevention','statistics','history','records','governance','coaching','performance analysis'],families:['team','racket','combat','athletics','aquatics','cycling','winter','gymnastics','strength','motorsport','precision','equestrian','board','action','multisport','adaptive/paralympic','esports']}
};
const LEGAL_RELIGION_NAVIGATION_SPORTS_KNOWLEDGE={
 laws:{scope:'all sovereign states and jurisdictions',subjects:['constitutional law','civil law','criminal law','administrative law','commercial law','contract law','labor law','family law','property law','tax law','corporate law','consumer law','intellectual property','privacy and data protection','immigration and nationality','traffic law','environmental law','international law','human rights'],rule:'Law is jurisdiction- and time-dependent; always identify country, jurisdiction, effective date and authoritative source.'},
 religions:{scope:'major and regional religious traditions',subjects:['scripture studies','theology','jurisprudence','ritual','ethics','history','denominations','comparative religion','religious law','mysticism'],rule:'Separate scripture, doctrine, tradition, historical scholarship and individual interpretation.'},
 navigation:{scope:'worldwide route and geospatial reasoning',subjects:['maps','coordinates','geocoding','reverse geocoding','routing','walking','cycling','driving','public transit','rail','air travel','maritime routing','traffic','distance','ETA','wayfinding','POI','offline maps','coordinate systems','geodesy','navigation safety'],rule:'Routes and travel conditions are live data; verify current roads, closures, schedules and restrictions before presenting them as current.'},
 sports:{scope:'all recognized sports and sporting activities',subjects:['football','basketball','volleyball','tennis','athletics','swimming','cycling','boxing','wrestling','martial arts','gymnastics','weightlifting','powerlifting','rowing','skiing','skating','baseball','cricket','rugby','handball','table tennis','badminton','golf','motorsport','archery','fencing','shooting sport','equestrian','surfing','climbing','triathlon','modern pentathlon','paralympic sports','esports','rules','tactics','training','statistics','history','governance'],rule:'Distinguish official rules/statistics from commentary and current event data.'}
};

const HUMAN_KNOWLEDGE_ATLAS={
 sciences:['mathematics','physics','chemistry','biology','earth science','astronomy','computer science','statistics','data science','neuroscience','cognitive science','medicine','pharmacology','public health','environmental science'],
 society:['history','archaeology','anthropology','sociology','psychology','economics','political science','law','international relations','education','linguistics','demography','journalism','public policy'],
 humanities:['philosophy','logic','ethics','religion','theology','literature','linguistics','art history','musicology','cultural studies','classics'],
 engineering:['civil','mechanical','electrical','electronics','chemical','aerospace','automotive','biomedical','industrial','materials','robotics','energy','telecommunications'],
 technology:['software','AI','machine learning','cybersecurity','databases','networks','cloud','web','mobile','embedded systems','HCI','cryptography'],
 practical:['finance','accounting','business','management','marketing','agriculture','architecture','design','transportation','logistics','navigation','cooking','crafts'],
 sports:['football','chess','basketball','volleyball','tennis','athletics','swimming','cycling','boxing','wrestling','martial arts','gymnastics','weightlifting','motorsport','golf','cricket','rugby','hockey','esports','all recognized sports'],
 meta:['research methods','critical thinking','reasoning','epistemology','source criticism','statistics literacy','information literacy','decision making']
};
const KNOWLEDGE_QUALITY_POLICY={target:100,principles:['coverage','depth','retrievability','source authority','freshness','cross-domain synthesis','uncertainty calibration','contradiction detection','citation traceability'],layers:['stable knowledge','curated knowledge','retrieved evidence','live data','user memory'],rule:'Never claim that metadata alone equals stored human knowledge; use retrieval to reach authoritative content when the requested detail is not in the local corpus.'};
const RETRIEVAL_CORPUS={
  mode:'multi-source-live-retrieval',
  authoritative:['NASA','NOAA','WHO','UN','World Bank','IMF','IETF','W3C','NIST','PubMed','Europe PMC','Crossref','OpenAlex','arXiv'],
  historical:['Internet Archive','Wikidata','Wikimedia','library/catalog metadata'],
  general:['Wikipedia'],
  freshness:['live-web','news-indexes','official-data-apis'],
  rule:'Domain profiles guide retrieval; retrieved evidence is the answerable knowledge layer.'
};
const SOURCE_HINTS={
 fa:['irna.ir','isna.ir','mehrnews.com','farsnews.ir','tasnimnews.com','khabaronline.ir','dana.ir'],
 global:['reuters.com','apnews.com','bbc.com','theguardian.com','aljazeera.com'],
 tech:['github.com','stackoverflow.com','developer.mozilla.org','npmjs.com'],
 research:['arxiv.org','pubmed.ncbi.nlm.nih.gov','europepmc.org','doi.org','nature.com','science.org','cell.com'],
 finance:['imf.org','worldbank.org','ecb.europa.eu','federalreserve.gov','oecd.org','bis.org']
};
function tier(url=''){const u=clean(url);return SOURCE_GROUPS.find(x=>x.patterns.some(r=>r.test(u)))?.priority||5;}
function rankSources(sources=[]){
 return [...sources].sort((a,b)=>tier(a?.url||a?.source||'')-tier(b?.url||b?.source||'') || Number(b?.timestamp||0)-Number(a?.timestamp||0));
}
function domainHints(q){
 const s=clean(q).toLocaleLowerCase();
 const hits=DOMAINS.filter(d=>s.includes(d)||s.includes(d.replace(/-/g,' ')));
 return hits.length?hits:['general'];
}
function expandQuery(query,opts={}){
 const q=clean(query); if(!q)return [];
 const fresh=!!opts.fresh;
 const variants=[q,q+' official',q+' documentation',q+' research',q+' data',q+' statistics',q+' analysis',q+' comparison',q+' latest'];
 if(fresh) variants.push(q+' today',q+' latest news',q+' 2026');
 const domains=domainHints(q);
 for(const d of domains.slice(0,4)) variants.push(q+' '+d);
 return [...new Set(variants)].slice(0,16);
}
function buildPolicy(query,sources=[],opts={}){
 const ranked=rankSources(sources);
 const domains=[...new Set([...domainHints(query),...knowledgeFor(query).map(x=>x.domain)])];
 return {
  target:100,domains,sourceCount:ranked.length,topSources:ranked.slice(0,12),
  expandedQueries:expandQuery(query,opts),
  knowledgeProfiles:knowledgeFor(query),
  requirements:[
   'پرسش را به زیرموضوع‌ها تقسیم کن و هیچ بخش را جا نینداز.',
   'دانش پایدار را از داده زنده جدا کن.',
   'برای اطلاعات متغیر، تاریخ و منبع فعلی را نگه دار.',
   'منبع رسمی/اولیه را بر منبع ثانویه ترجیح بده.',
   'منابع متعارض را با تاریخ، نسخه، روش و اعتبار مقایسه کن.',
   'واقعیت، استنباط و فرض را جدا نگه دار.',
   'در صورت کمبود شواهد، عدم‌قطعیت را صریح اعلام کن.',
   'برای پاسخ چندحوزه‌ای، نتایج را پس از بازیابی ترکیب و دوباره راستی‌آزمایی کن.'
  ]
 };
}
export const shaynUniversalKnowledgeCore={
 id:'shayn-universal-knowledge-core',version:321,target:100,knowledgeAtlas:HUMAN_KNOWLEDGE_ATLAS,frontierLLMKnowledge:FRONTIER_LLM_KNOWLEDGE_ATLAS,qualityPolicy:KNOWLEDGE_QUALITY_POLICY,domains:DOMAINS,sourceGroups:SOURCE_GROUPS,sourceHints:SOURCE_HINTS,knowledgeProfiles:KNOWLEDGE_PROFILES,restrictedKnowledge:true,retrievalCorpus:RETRIEVAL_CORPUS,legalReligionNavigationSports:LEGAL_RELIGION_NAVIGATION_SPORTS_KNOWLEDGE,fullSportsKnowledge:FULL_SPORTS_KNOWLEDGE,knowledgeFor,library:shaynKnowledgeLibrary,
 tier,rankSources,domainHints,expandQuery,buildPolicy,
 status(){return {id:this.id,version:this.version,target:100,domainCount:DOMAINS.length,sourceGroupCount:SOURCE_GROUPS.length,libraryWorks:shaynKnowledgeLibrary.works.length,atlasFamilies:Object.keys(HUMAN_KNOWLEDGE_ATLAS).length,measured:false};}
};
if(typeof window!=='undefined') window.shaynUniversalKnowledgeCore=shaynUniversalKnowledgeCore;
