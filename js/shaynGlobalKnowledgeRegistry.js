// Shayn Global Knowledge Expansion Registry
// This registry does not pretend to contain all human knowledge.
// It defines high-value open knowledge domains and retrieval sources so Shayn
// can expand beyond its embedded foundation instead of trying to hard-code the world.
export const shaynGlobalKnowledgeRegistry = [
  { id:'wikidata', name:'Wikidata', kind:'structured', license:'CC0', scope:'entities, relations, identifiers, geography, people, science, culture', priority:10 },
  { id:'wikipedia', name:'Wikipedia', kind:'encyclopedic', scope:'general encyclopedia knowledge and references', priority:9 },
  { id:'wikimedia', name:'Wikimedia projects', kind:'reference', scope:'Wikisource, Wiktionary, Wikivoyage, Wikiquote and related projects', priority:8 },
  { id:'unesco-open-science', name:'UNESCO Open Science', kind:'scientific', scope:'biodiversity, climate, geoscience, oceans, water, disaster risk', priority:10 },
  { id:'unesdoc', name:'UNESCO Digital Library', kind:'library', scope:'education, culture, sciences, communication, social sciences', priority:9 },
  { id:'openalex', name:'OpenAlex', kind:'scholarly', scope:'research works, authors, institutions, concepts and citations', priority:10 },
  { id:'crossref', name:'Crossref', kind:'scholarly', scope:'scholarly metadata, DOI records and publications', priority:9 },
  { id:'pubmed', name:'PubMed', kind:'medical', scope:'biomedical literature and citations', priority:10 },
  { id:'europe-pmc', name:'Europe PMC', kind:'medical', scope:'life-science literature and biomedical research', priority:9 },
  { id:'arxiv', name:'arXiv', kind:'research', scope:'physics, mathematics, computer science and related preprints', priority:8 },
  { id:'doaj', name:'DOAJ', kind:'open-access', scope:'open-access journals and articles', priority:8 },
  { id:'gbif', name:'GBIF', kind:'biodiversity', scope:'global biodiversity observations and species data', priority:10 },
  { id:'nasa-earthdata', name:'NASA Earthdata', kind:'earth-science', scope:'Earth observation, climate and geospatial science', priority:10 },
  { id:'noaa', name:'NOAA', kind:'earth-science', scope:'weather, climate, oceans and environmental observations', priority:10 },
  { id:'ipcc', name:'IPCC', kind:'climate-science', scope:'climate assessment and evidence synthesis', priority:10 },
  { id:'worldbank', name:'World Bank Open Data', kind:'economics', scope:'development, population, health, education and economic indicators', priority:9 },
  { id:'imf', name:'IMF Data', kind:'economics', scope:'macroeconomic and financial statistics', priority:9 },
  { id:'un-data', name:'UN Data', kind:'statistics', scope:'international demographic, economic and social statistics', priority:9 },
  { id:'ilo', name:'ILO', kind:'labor', scope:'employment, labor markets and working conditions', priority:9 },
  { id:'who', name:'WHO', kind:'health', scope:'public health, diseases, guidance and global health statistics', priority:10 },
  { id:'unicef', name:'UNICEF', kind:'children', scope:'children, education, nutrition and social indicators', priority:9 },
  { id:'fao', name:'FAO', kind:'food-agriculture', scope:'food, agriculture, fisheries, forestry and nutrition', priority:9 },
  { id:'unhcr', name:'UNHCR', kind:'humanitarian', scope:'displacement, refugees and humanitarian statistics', priority:8 },
  { id:'oecd', name:'OECD Data', kind:'economics', scope:'economic, social, education and governance indicators', priority:9 },
  { id:'eurostat', name:'Eurostat', kind:'statistics', scope:'European economic, social and demographic statistics', priority:9 },
  { id:'data-gov', name:'Government open-data portals', kind:'public-data', scope:'country-specific official datasets', priority:8 },
  { id:'court-laws', name:'Official legal sources', kind:'law', scope:'current legislation, regulations and court materials', priority:10 },
  { id:'standards', name:'Official standards bodies', kind:'standards', scope:'technical and engineering standards', priority:10 },
  { id:'ietf', name:'IETF', kind:'internet-standards', scope:'RFCs, protocols and Internet architecture', priority:10 },
  { id:'w3c', name:'W3C', kind:'web-standards', scope:'web platform standards and specifications', priority:10 },
  { id:'ecma', name:'Ecma International', kind:'standards', scope:'ECMAScript and other standards', priority:9 },
  { id:'rfc-editor', name:'RFC Editor', kind:'internet-standards', scope:'published Internet RFCs', priority:10 },
  { id:'github-open-source', name:'Open-source repositories', kind:'software', scope:'source code, documentation, issues and releases', priority:8 },
  { id:'openstreetmap', name:'OpenStreetMap', kind:'geospatial', scope:'open geographic and map data', priority:10 },
  { id:'geonames', name:'GeoNames', kind:'geography', scope:'geographical names and locations', priority:8 },
  { id:'loc', name:'Library of Congress', kind:'library', scope:'books, manuscripts, maps, photographs and cultural heritage', priority:9 },
  { id:'internet-archive', name:'Internet Archive', kind:'archive', scope:'archived web, books, media and historical material', priority:8 }
];

export const shaynKnowledgeDomains = [
  'mathematics','statistics','physics','chemistry','biology','medicine','pharmacology',
  'computer-science','software-engineering','programming','web','networking','operating-systems',
  'databases','cybersecurity','artificial-intelligence','machine-learning','robotics','electronics',
  'mechanical-engineering','civil-engineering','electrical-engineering','materials-science',
  'astronomy','earth-science','geology','climate','oceanography','environment',
  'agriculture','food-science','economics','finance','accounting','business','management',
  'law','politics','international-relations','sociology','psychology','education','linguistics',
  'philosophy','logic','history','archaeology','anthropology','geography','culture','religion',
  'literature','arts','music','film','architecture','design','languages','communication',
  'travel','transportation','energy','manufacturing','security','emergency-preparedness',
  'everyday-life','critical-thinking','research-methods','information-literacy'
];

export const shaynKnowledgePolicy = {
  durable: 'Embed principles, concepts, definitions and validated long-lived knowledge.',
  current: 'Retrieve current facts from authoritative live sources rather than freezing them in the model.',
  scholarly: 'Prefer primary research, official repositories and systematic reviews where appropriate.',
  provenance: 'Store source, retrieval time, confidence and domain for externally acquired knowledge.',
  conflict: 'Do not silently overwrite conflicting facts; retain provenance and prefer authoritative/current evidence.',
  copyright: 'Store metadata, short factual summaries and permitted data; do not bulk-copy copyrighted books or articles.',
  privacy: 'Do not ingest private personal data unless explicitly authorized and appropriate.',
  safety: 'Apply safety controls to high-risk medical, legal, financial, security and physical-action content.'
};


/*
 * 100-billion knowledge expansion target
 * --------------------------------------
 * A browser bundle cannot physically embed 100,000,000,000 verified facts.
 * Instead, Shayn treats this as a scalable knowledge-space target: facts are
 * addressed and acquired on demand from the registered open/official sources.
 * This keeps the core lightweight while making the knowledge space expandable.
 */
export const SHAYN_TARGET_KNOWLEDGE_UNITS = 100_000_000_000;

export const shaynKnowledgeCapacity = {
  targetUnits: SHAYN_TARGET_KNOWLEDGE_UNITS,
  mode: 'on-demand',
  strategy: 'retrieve-normalize-provenance-cache',
  embeddedUnits: 'foundation+advanced',
  liveUnits: 'external-authoritative-sources',
  durableUnits: 'persistent-knowledge-memory',
  currentUnits: 'fresh-retrieval-only',
  note: 'Target capacity is logical knowledge units, not a claim that 100 billion facts are already downloaded.'
};

const hashText = (text) => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

export function makeKnowledgeUnitId(domain, sourceId, topic, variant = '') {
  const canonical = [domain, sourceId, topic, variant].map(value => String(value ?? '').trim().toLowerCase()).join('|');
  return 'ku:' + hashText(canonical) + ':' + canonical.slice(0, 96).replace(/[^a-z0-9|_-]+/g, '-');
}

export function planKnowledgeExpansion(query, options = {}) {
  const text = String(query ?? '').trim();
  const limit = Math.max(1, Math.min(Number(options.limit) || 24, 200));
  const domain = String(options.domain || '').trim().toLowerCase();
  const candidates = shaynGlobalKnowledgeRegistry
    .filter(source => !domain || String(source.scope).toLowerCase().includes(domain) || String(source.kind).toLowerCase().includes(domain))
    .sort((a, b) => (b.priority || 0) - (a.priority || 0))
    .slice(0, limit);

  return candidates.map(source => ({
    unitId: makeKnowledgeUnitId(domain || 'general', source.id, text),
    sourceId: source.id,
    source: source.name,
    query: text,
    priority: source.priority || 0,
    retrieval: 'on-demand',
    provenanceRequired: true,
    cacheAfterValidation: true
  }));
}
