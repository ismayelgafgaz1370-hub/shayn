// Shayn AI World Knowledge Registry v284
// Catalogs publicly documented AI-model knowledge: capabilities, modalities, limits,
// training/evaluation notes, safety notes, tool patterns and provenance.
// This is NOT a copy of model weights or private/proprietary training data.
// It is an on-demand knowledge map so Shayn can retrieve current public documentation.

const source=(id,name,url,provider,type='official')=>({id,name,url,provider,type});
export const shaynAIKnowledgeSources=[
 source('openai-models','OpenAI model documentation','https://developers.openai.com/api/docs/models/all','OpenAI'),
 source('openai-safety','OpenAI safety/system documentation','https://deploymentsafety.openai.com/','OpenAI'),
 source('google-model-cards','Google DeepMind model cards','https://deepmind.google/models/model-cards/','Google'),
 source('google-gemini','Google Gemini models','https://docs.cloud.google.com/gemini/platform/models/google-models','Google'),
 source('anthropic-models','Anthropic model documentation','https://docs.anthropic.com/en/docs/about-claude/models','Anthropic'),
 source('xai-models','xAI model documentation','https://docs.x.ai/','xAI'),
 source('meta-llama','Meta Llama documentation','https://www.llama.com/','Meta'),
 source('mistral-models','Mistral AI documentation','https://docs.mistral.ai/','Mistral AI'),
 source('qwen-models','Alibaba Qwen documentation','https://qwenlm.github.io/','Alibaba'),
 source('deepseek-models','DeepSeek documentation','https://api-docs.deepseek.com/','DeepSeek'),
 source('zai-glm','Z.ai GLM documentation','https://docs.z.ai/','Z.ai'),
 source('cohere-models','Cohere model documentation','https://docs.cohere.com/docs/models','Cohere'),
 source('microsoft-phi','Microsoft Phi documentation','https://azure.microsoft.com/en-us/products/phi','Microsoft'),
 source('amazon-nova','Amazon Nova documentation','https://docs.aws.amazon.com/nova/','Amazon'),
 source('huggingface-models','Hugging Face model hub','https://huggingface.co/models','Hugging Face'),
 source('papers-arxiv','arXiv AI/ML papers','https://arxiv.org/','arXiv'),
 source('papers-openalex','OpenAlex scholarly graph','https://openalex.org/','OpenAlex'),
 source('papers-crossref','Crossref metadata','https://www.crossref.org/','Crossref')
];

export const shaynAIModelFamilies=[
 {family:'GPT',lab:'OpenAI',areas:['general reasoning','coding','vision','audio','realtime','image generation','transcription','translation','cyber defense','life sciences'],sourceIds:['openai-models','openai-safety']},
 {family:'Gemini',lab:'Google',areas:['reasoning','coding','multimodal','audio','image','video','long context','agents','robotics','cyber defense'],sourceIds:['google-model-cards','google-gemini']},
 {family:'Claude',lab:'Anthropic',areas:['reasoning','coding','agents','knowledge work','vision','long context','safety'],sourceIds:['anthropic-models']},
 {family:'Grok',lab:'xAI',areas:['reasoning','coding','current-information tools','vision','agents'],sourceIds:['xai-models']},
 {family:'Llama',lab:'Meta',areas:['open weights','multilingual','reasoning','vision','on-device/edge','agents'],sourceIds:['meta-llama']},
 {family:'Mistral',lab:'Mistral AI',areas:['open weights','reasoning','coding','multimodal','agents','edge'],sourceIds:['mistral-models']},
 {family:'Qwen',lab:'Alibaba',areas:['multilingual','reasoning','coding','vision','agents','open weights'],sourceIds:['qwen-models']},
 {family:'DeepSeek',lab:'DeepSeek',areas:['reasoning','coding','long context','open weights'],sourceIds:['deepseek-models']},
 {family:'GLM',lab:'Z.ai',areas:['reasoning','coding','agents','open weights'],sourceIds:['zai-glm']},
 {family:'Command',lab:'Cohere',areas:['enterprise retrieval','tool use','multilingual','vision','reasoning'],sourceIds:['cohere-models']},
 {family:'Phi',lab:'Microsoft',areas:['small models','edge','math','logic','multilingual'],sourceIds:['microsoft-phi']},
 {family:'Nova',lab:'Amazon',areas:['multimodal','text','image','video','enterprise agents'],sourceIds:['amazon-nova']}
];

export const shaynAIKnowledgePolicy={
 include:['public model cards','official API documentation','official capability pages','official safety/system cards','public papers','public benchmarks and evaluation methodology'],
 exclude:['model weights unless legally/publicly downloadable','private training corpora','stolen datasets','private system prompts','secrets/API keys','copyrighted model outputs copied at scale'],
 precedence:['official current provider documentation','official model/safety cards','peer-reviewed or primary papers','reputable independent benchmarks'],
 freshness:'current model specifications must be revalidated periodically',
 provenance:'every retrieved fact should retain source URL, provider, retrieval time and model/version identifier'
};

export const shaynAIKnowledgeRegistry={
 version:284,
 sources:shaynAIKnowledgeSources,
 families:shaynAIModelFamilies,
 policy:shaynAIKnowledgePolicy,
 find(query){
   const q=String(query||'').toLocaleLowerCase();
   return shaynAIModelFamilies.filter(x=>[x.family,x.lab,...x.areas].join(' ').toLocaleLowerCase().includes(q));
 },
 source(id){ return shaynAIKnowledgeSources.find(x=>x.id===id)||null; }
};
if(typeof window!=='undefined') window.shaynAIKnowledgeRegistry=shaynAIKnowledgeRegistry;
