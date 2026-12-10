// Shayn Frontier Knowledge Fusion Atlas v1
// Public capability/coverage map only; no proprietary weights, private training data, or model parameters are copied.
const FRONTIER_LLM_KNOWLEDGE_ATLAS={
  purpose:'aggregate public knowledge coverage and reasoning/retrieval strategies associated with major LLM families',
  models:{
    GPT:{strengths:['broad general knowledge','mathematics','reasoning','coding','multimodal','tool use'],strategy:['general synthesis','stepwise reasoning','tool-assisted verification']},
    Claude:{strengths:['long-context analysis','writing','reasoning','coding','document synthesis'],strategy:['careful analysis','constraint tracking','long-context synthesis']},
    Gemini:{strengths:['multimodal understanding','science','long-context','web-grounded information','coding'],strategy:['multimodal evidence fusion','fresh-data grounding']},
    DeepSeek:{strengths:['mathematics','reasoning','coding','technical problem solving'],strategy:['formal decomposition','verification','code/math checking']},
    Grok:{strengths:['current-events orientation','reasoning','coding','technical knowledge'],strategy:['freshness-first retrieval','rapid synthesis']},
    Qwen:{strengths:['multilingual knowledge','coding','mathematics','reasoning','broad technical coverage'],strategy:['multilingual retrieval','domain routing','structured solving']},
    Llama:{strengths:['broad general knowledge','coding','multilingual/open-model ecosystem'],strategy:['general retrieval','open knowledge synthesis']},
    Mistral:{strengths:['multilingual tasks','coding','reasoning','efficient technical work'],strategy:['compact structured reasoning','tool-assisted retrieval']},
    Command:{strengths:['enterprise retrieval','RAG','summarization','grounded generation'],strategy:['retrieval-first','source-grounded synthesis']},
    Phi:{strengths:['compact reasoning','coding','mathematics','science'],strategy:['small-context structured solving']},
    Gemma:{strengths:['science','coding','reasoning','multilingual/open ecosystem'],strategy:['domain-focused reasoning']},
    Yi:{strengths:['multilingual knowledge','long-context tasks','coding'],strategy:['multilingual synthesis','context-aware reasoning']},
    GLM:{strengths:['multilingual reasoning','coding','long-context tasks'],strategy:['structured multilingual analysis']},
    Kimi:{strengths:['long-context reading','research synthesis','coding'],strategy:['long-document retrieval','cross-source synthesis']},
    MiniMax:{strengths:['long-context','multilingual generation','reasoning'],strategy:['large-context synthesis','tool-assisted analysis']}
  },
  universalDomains:['science','mathematics','medicine','engineering','computer science','AI','programming','history','geography','economics','finance','law','philosophy','religion','psychology','society','languages','literature','arts','sports','astronomy','technology','business','research','current affairs'],
  fusionRules:[
    'Use Shayn local knowledge first.',
    'Use independent live retrieval for changing facts.',
    'Route each query to the relevant public capability profile instead of pretending every model has identical strengths.',
    'Synthesize multiple evidence streams and detect contradictions.',
    'Separate fact, inference, assumption and uncertainty.',
    'Never claim access to proprietary model weights or private training data.'
  ],
  status(){return {models:Object.keys(this.models).length,domains:this.universalDomains.length,publicOnly:true,integrated:true};}
};
export {FRONTIER_LLM_KNOWLEDGE_ATLAS};
if(typeof window!=='undefined') window.shaynFrontierKnowledgeAtlas=FRONTIER_LLM_KNOWLEDGE_ATLAS;
