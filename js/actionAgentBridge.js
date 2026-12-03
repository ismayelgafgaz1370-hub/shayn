// Shayn Action Agent Bridge
import { Router } from './router.js?v=20261203-86';
import { MultiAgentOrchestrator } from './multiAgentOrchestrator.js?v=20261203-86';
const router=new Router();
const orchestrator=new MultiAgentOrchestrator();
await orchestrator.initialize();
window.shaynAgentBridgeReady=Promise.resolve({
  async execute({text='',history=[]}={}){
    const request={text:String(text),history:Array.isArray(history)?history:[]};
    const routed=router.routeRequest(request);
    if(!routed.success)return routed;
    const result=await orchestrator.delegateTask(request,routed.capability);
    return {...result,response:typeof result?.response==='string'?result.response:(result?.response?.message||result?.response?.response||result?.error||'مأموریت اجرا نشد.')};
  }
});
