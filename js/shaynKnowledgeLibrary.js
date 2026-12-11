// Shayn Knowledge Library v301
// Curated knowledge seed. Uses public-domain/openly usable works and model-authored summaries.
// Do not bundle pirated copyrighted books or restricted operational manuals.
const works=[
 {title:'The Art of War',author:'Sun Tzu',era:'ancient',topics:['strategy','leadership'],access:'public-domain',summary:'کلاسیک راهبردی درباره هدف‌گذاری، شناخت شرایط، فریب در چارچوب جنگ، مدیریت منابع و اهمیت برنامه‌ریزی؛ برای تحلیل مدیریتی و تاریخی استفاده شود، نه دستورالعمل آسیب‌رسان.'},
 {title:'Meditations',author:'Marcus Aurelius',era:'ancient',topics:['philosophy','stoicism'],access:'public-domain',summary:'تأملاتی درباره خویشتن‌داری، مسئولیت، پذیرش امور خارج از کنترل و رفتار اخلاقی.'},
 {title:'The Republic',author:'Plato',era:'ancient',topics:['philosophy','politics','ethics'],access:'public-domain',summary:'گفت‌وگویی فلسفی درباره عدالت، حکومت، آموزش، معرفت و رابطه فرد و جامعه.'},
 {title:'Nicomachean Ethics',author:'Aristotle',era:'ancient',topics:['ethics','philosophy'],access:'public-domain',summary:'بررسی فضیلت، عادت، انتخاب اخلاقی، سعادت و زندگی خوب.'},
 {title:'The Prince',author:'Niccolò Machiavelli',era:'renaissance',topics:['politics','leadership','history'],access:'public-domain',summary:'تحلیل تاریخی قدرت سیاسی، حفظ حکومت و رابطه اخلاق و مصلحت؛ برای فهم تاریخ اندیشه سیاسی.'},
 {title:'On Liberty',author:'John Stuart Mill',era:'19th-century',topics:['philosophy','rights','politics'],access:'public-domain',summary:'بحث درباره آزادی فردی، آسیب به دیگران و حدود مداخله اجتماعی و حکومتی.'},
 {title:'The Wealth of Nations',author:'Adam Smith',era:'18th-century',topics:['economics','markets'],access:'public-domain',summary:'بحث کلاسیک درباره تقسیم کار، بازار، بهره‌وری، قیمت و نهادهای اقتصادی.'},
 {title:'On the Origin of Species',author:'Charles Darwin',era:'19th-century',topics:['biology','evolution'],access:'public-domain',summary:'اثر بنیادین درباره انتخاب طبیعی و شواهد و استدلال‌های تکامل زیستی.'},
 {title:'A Brief History of Time',author:'Stephen Hawking',era:'modern',topics:['physics','astronomy'],access:'copyrighted-summary-only',summary:'خلاصه مفهومی درباره کیهان‌شناسی، سیاه‌چاله‌ها، زمان و پرسش‌های بنیادی فیزیک؛ متن کامل کتاب در این مخزن قرار نمی‌گیرد.'},
 {title:'The Structure of Scientific Revolutions',author:'Thomas S. Kuhn',era:'20th-century',topics:['science','epistemology'],access:'copyrighted-summary-only',summary:'ایده پارادایم‌ها، علم عادی، بحران و تغییر چارچوب‌های علمی؛ خلاصه مفهومی به‌جای متن کامل.'}
];



// Domain expansion v302: religion, religious studies, esotericism/occult studies,
// sports science and broad academic fields. This is a catalog/knowledge map,
// not a claim that every book is bundled verbatim.


// v303: global/country history and cosmic history knowledge map.

const astronomyScience={
 domains:['astronomy','astrophysics','cosmology','planetary-science','stellar-astronomy','galactic-astronomy','exoplanetology','astrobiology','solar-physics','heliophysics','observational-astronomy','radio-astronomy','optical-astronomy','infrared-astronomy','x-ray-astronomy','gamma-ray-astronomy','gravitational-wave-astronomy','celestial-mechanics','space-weather','astrometry'],
 topics:['Big Bang','cosmic microwave background','dark matter','dark energy','galaxies','black holes','neutron stars','white dwarfs','supernovae','stars and stellar evolution','nebulae','exoplanets','planet formation','Solar System','Sun','Moon','comets','asteroids','meteoroids','trans-Neptunian objects','gravity and orbital mechanics','cosmic distances and redshift','formation and evolution of the universe','life beyond Earth'],
 methods:['telescopes','spectroscopy','photometry','astrometry','interferometry','space observatories','computer simulations','gravitational-wave detectors','radio observations'],
 principles:['separate observational evidence from hypothesis','report uncertainty and competing models','use current scientific consensus for established facts','distinguish astronomy from astrology']
};

const worldHistory={
 scope:['world history','ancient history','medieval history','early modern history','modern history','contemporary history','global history','history of civilizations','history of science','history of technology','economic history','social history','military history','cultural history','political history','religious history','archaeological history'],
 regions:['Africa','Asia','Europe','North America','South America','Central America','Caribbean','Oceania','Middle East','Central Asia','South Asia','East Asia','Southeast Asia','Arctic'],
 countryCoverage:'All present-day sovereign states and territories, plus predecessor states, empires, kingdoms, dynasties and historical polities; country names and borders are treated as time-dependent.',
 chronology:['Big Bang and cosmic evolution','formation of the Solar System','formation of Earth','geological eras','origin and evolution of life','human evolution','prehistoric societies','first cities and states','classical civilizations','medieval worlds','early modern period','industrialization','20th century','21st century'],
 principles:['preserve dates and chronology','distinguish present-day borders from historical borders','include multiple regional perspectives','separate primary evidence from later interpretation','identify disputed historical claims and uncertainty','avoid treating any civilization or nation as historically isolated']
};

const expandedDomains={
 religion:{
  traditions:['Islam','Christianity','Judaism','Hinduism','Buddhism','Sikhism','Jainism','Zoroastrianism','Bahá’í Faith','Taoism','Confucianism','Shinto','African traditional religions','Indigenous traditions','Ancient Egyptian religion','Ancient Greek religion','Ancient Roman religion','Norse religion','Mesoamerican religions'],
  fields:['scripture studies','hadith studies','tafsir','fiqh','kalam','aqidah','Christian theology','Biblical studies','Jewish studies','comparative religion','mysticism','philosophy of religion','religious history','religious ethics','ritual studies','mythology','textual criticism','archaeology of religion']
 },
 esotericism:{
  fields:['history of esotericism','hermeticism','alchemy as history of science','astrology as cultural history','divination as anthropology','mysticism','symbolism','folklore','magic as historical/religious studies','occult literature','Western esotericism','Islamic esoteric traditions'],
  safety:'Treat occult material primarily as historical, cultural and comparative knowledge; do not present unverifiable supernatural claims as established fact.'
 },
 sportsScience:{
  fields:['exercise physiology','sports nutrition','biomechanics','kinesiology','motor learning','sports psychology','strength and conditioning','endurance training','sports medicine','injury prevention','rehabilitation','performance analysis','sports statistics','coaching science','recovery and sleep','adapted sports'],
  sports:['football','basketball','volleyball','tennis','swimming','athletics','cycling','boxing','wrestling','martial arts','gymnastics','weightlifting','powerlifting','rowing','skiing','skating','baseball','cricket','rugby','handball','table tennis','badminton','golf']
 },
 sciences:['mathematics','physics','chemistry','biology','computer science','earth science','astronomy','medicine','engineering','materials science','environmental science','social science','economics','linguistics','psychology','education','law','political science','history','philosophy','arts'],
 sourcePolicy:['canonical primary texts when public domain or legally licensed','scholarly references','academic publications','official institutions','cross-tradition comparison','clearly labeled summaries for copyrighted works']
};


// v305: historically restricted/controversial works catalog.
// This stores metadata and concise summaries, not pirated full texts or operationally dangerous manuals.
const restrictedWorks=[
 {title:'The Protocols of the Elders of Zion',category:'forged political text',status:'historically exposed as a forgery',topics:['antisemitism','propaganda','conspiracy history'],access:'historical-summary',note:'Study as a documented example of fabricated propaganda, not as factual evidence.'},
 {title:'Mein Kampf',category:'extremist political propaganda',status:'historical primary source with extensive critical scholarship',topics:['Nazi ideology','propaganda','20th-century history'],access:'historical-summary',note:'Use critically and historically; distinguish description of ideology from endorsement.'},
 {title:'The Anarchist Cookbook',category:'controversial manual',status:'restricted/controversial in some contexts',topics:['counterculture','publishing history','censorship'],access:'bibliographic-summary',note:'Store historical/bibliographic context only; do not reproduce harmful operational instructions.'},
 {title:'The Satanic Bible',category:'religious/occult controversy',status:'controversial religious text',topics:['Satanism','religious studies','occult history'],access:'critical-summary',note:'Analyze as a religious/cultural text and distinguish doctrine from empirical claims.'},
 {title:'The Turner Diaries',category:'extremist fiction',status:'banned/restricted in some contexts and associated with extremist propaganda',topics:['extremism','propaganda','political fiction'],access:'historical-summary',note:'Study its historical influence and propaganda mechanisms without reproducing recruitment material.'},
 {title:'Ulysses',author:'James Joyce',category:'censorship history',status:'historically banned/obscene in some jurisdictions',topics:['modernist literature','literary censorship','obscenity law'],access:'historical-summary'},
 {title:'Lady Chatterley’s Lover',author:'D. H. Lawrence',category:'censorship history',status:'historically prosecuted/restricted in multiple jurisdictions',topics:['literary censorship','obscenity law','publishing history'],access:'historical-summary'},
 {title:'The Grapes of Wrath',author:'John Steinbeck',category:'censorship history',status:'historically challenged/banned in some places',topics:['literature','labor history','book challenges'],access:'historical-summary'},
 {title:'1984',author:'George Orwell',category:'censorship history',status:'frequently challenged or restricted in various contexts',topics:['dystopian literature','political censorship','surveillance'],access:'summary-and-analysis'},
 {title:'Brave New World',author:'Aldous Huxley',category:'censorship history',status:'frequently challenged or restricted in various contexts',topics:['dystopian literature','censorship','social control'],access:'summary-and-analysis'},
 {title:'Fahrenheit 451',author:'Ray Bradbury',category:'censorship literature',status:'itself frequently challenged',topics:['book censorship','dystopia','literary history'],access:'summary-and-analysis'},
 {title:'The Satanic Verses',author:'Salman Rushdie',category:'religious/political controversy',status:'subject to major censorship and controversy in multiple countries',topics:['religion','literature','free expression','censorship history'],access:'critical-summary'},
 {title:'The Naked Lunch',author:'William S. Burroughs',category:'literary censorship',status:'historically restricted/prosecuted in some jurisdictions',topics:['beat literature','obscenity law','censorship'],access:'historical-summary'}
];
const forbiddenKnowledgeMap={
 categories:['banned books','censorship','book challenges','suppressed publications','samizdat','underground presses','political propaganda','religious controversy','scientific controversies','extremist literature','obscenity law','state censorship','wartime censorship','colonial censorship'],
 principles:['record who restricted a work, where and when','separate censorship status from factual accuracy','identify propaganda, forgery and pseudoscience explicitly','preserve competing historical interpretations','do not reproduce copyrighted full texts without a lawful source','do not include harmful operational instructions merely because a work is controversial']
};




const HUMAN_KNOWLEDGE_LIBRARY_MAP={
 coverage:'broad human knowledge',
 domains:['sciences','medicine','engineering','technology','law','economics','history','philosophy','religion','arts','languages','education','business','finance','navigation','sports','research methods'],
 retrievalRule:'Use curated summaries and metadata locally; retrieve authoritative full details when needed. Respect copyright, safety and jurisdiction.',
 evidence:'Prefer primary sources, official standards, peer-reviewed research and authoritative institutions.'
};
const detailedSportsKnowledge={
 football:{rules:'IFAB Laws of the Game and competition-specific regulations',domains:['tactics','formations','coaching','scouting','analytics','fitness','goalkeeping','set pieces','youth','women','futsal','beach'],metrics:['goals','assists','xG','xA','shots','key passes','progressive actions','pressures','recoveries']},
 chess:{domains:['rules','openings','middlegames','endgames','tactics','strategy','calculation','positional play','pawn structures','analysis'],formats:['classical','rapid','blitz','bullet','correspondence'],data:['PGN','FIDE ratings','tournament results','opening statistics'],principle:'separate human theory from engine evaluation and current event data'},
 allSports:{coverage:'all sports',classification:['team','individual','combat','racket','aquatic','athletics','cycling','winter','strength','precision','motorsport','equestrian','action','multisport','adaptive','esports'],knowledge:['rules','technique','tactics','training','conditioning','nutrition','injury prevention','statistics','history','records','governance','coaching']}
};
const globalLawReligionNavigationSports={
 law:{jurisdictions:'all countries and their relevant subnational jurisdictions',fields:['constitutional','civil','criminal','administrative','commercial','contract','corporate','tax','labor','family','property','consumer','immigration','nationality','traffic','environmental','privacy','data protection','intellectual property','international','human rights'],sourcePriority:['official legislation','official gazettes','courts','government agencies','treaties','recognized legal databases','academic commentary'],freshness:'effective-date required'},
 religion:{traditions:['Islam','Christianity','Judaism','Hinduism','Buddhism','Sikhism','Jainism','Zoroastrianism','Bahá’í Faith','Taoism','Confucianism','Shinto','African traditional religions','Indigenous traditions','Ancient Egyptian','Ancient Greek','Ancient Roman','Norse','Mesoamerican'],fields:['scripture','hadith and tradition','tafsir','fiqh','theology','denominations','canon law','Biblical studies','Jewish law','comparative religion','mysticism','ritual','ethics','religious history'],principle:'scripture vs interpretation vs history vs scholarship'},
 navigation:{fields:['geography','maps','coordinates','geocoding','routing','walking','cycling','driving','transit','rail','air','maritime','traffic','distance','ETA','wayfinding','POI','offline maps','GIS','geodesy'],providers:['OpenStreetMap','official transit agencies','road authorities','aviation and maritime authorities'],principle:'live route conditions require live verification'},
 sports:{coverage:'all recognized sports',fields:['rules','positions','technique','tactics','training','conditioning','nutrition','injury prevention','statistics','history','governance','competition formats'],families:['team sports','racket sports','combat sports','athletics','aquatics','cycling','winter sports','gymnastics','strength sports','motorsport','precision sports','equestrian','board/action sports','multisport','adaptive/paralympic sports','esports']}
};
const knowledgePrinciples=[
 'در هر پاسخ، واقعیت، استنباط و فرض را جدا کن.',
 'برای ادعاهای متغیر، تاریخ داده و منبع را بررسی کن.',
 'در تعارض منابع، منبع اولیه و روش تولید داده را مقدم بدان.',
 'هیچ کتاب یا متن واحدی را حقیقت مطلق فرض نکن؛ دیدگاه‌های متعارض را مقایسه کن.',
 'برای آثار تاریخی یا سانسورشده، زمینه تاریخی، نویسنده، تاریخ انتشار و محدودیت منبع را حفظ کن.',
 'دانش کتابی باید برای پاسخ‌گویی استفاده شود، نه برای ساختن نقل‌قول جعلی.',
 'اگر متن کامل یک اثر دارای حق نشر درخواست شد، فقط خلاصه، تحلیل، فهرست مفاهیم یا بخش مجاز ارائه شود.',
 'برای آثار عمومی و مالکیت عمومی، امکان افزودن متن کامل در صورت فراهم بودن منبع قانونی وجود دارد.'
];

export const shaynKnowledgeLibrary={
 id:'shayn-knowledge-library',version:317,targetCoverage:100,works,restrictedWorks,forbiddenKnowledgeMap,knowledgePrinciples,expandedDomains,globalLawReligionNavigationSports,detailedSportsKnowledge,
 search(query=''){
  const q=String(query||'').toLocaleLowerCase();
  const pool=works.concat(restrictedWorks).concat(Object.entries(expandedDomains).flatMap(([k,v])=>[{title:k,author:'domain-map',era:'knowledge-domain',topics:[k,...(v.fields||[]),...(v.traditions||[]),...(v.sports||[])],access:'knowledge-map',summary:JSON.stringify(v)}]));
  return pool.filter(w=>[w.title,w.author,...w.topics,w.summary].join(' ').toLocaleLowerCase().includes(q));
 },
 status(){return {version:this.version,works:this.works.length,restrictedWorks:this.restrictedWorks.length,principles:this.knowledgePrinciples.length,expandedDomains:Object.keys(this.expandedDomains).length,targetCoverage:this.targetCoverage};}
};
if(typeof window!=='undefined') window.shaynKnowledgeLibrary=shaynKnowledgeLibrary;
