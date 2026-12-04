// Shayn Action Agent Bridge
import { Router } from './router.js?v=20261203-108';
import { MultiAgentOrchestrator } from './multiAgentOrchestrator.js?v=20261204-tavily-search2';
const router=new Router();
const orchestrator=new MultiAgentOrchestrator();
await orchestrator.initialize();
window.shaynAgentBridgeReady=Promise.resolve({
  async execute({text='',history=[]}={}){
    const request={text:String(text),history:Array.isArray(history)?history:[]};
    const routed=router.routeRequest(request);
    if(!routed.success)return routed;
    const capability = routed.capability?.name === 'Action Agent' ? {...routed.capability,name:'Action'} : routed.capability;
    const result=await orchestrator.delegateTask(request,capability);
    if(!result || (result.success===false && !result.response && result.error)){ return {...result,response:result.error||'مأموریت اجرا نشد.'}; }
    return {...result,response:typeof result?.response==='string'?result.response:(result?.response?.message||result?.response?.response||result?.error||'مأموریت اجرا نشد.')};
  }
});
