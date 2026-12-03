import { taskManager } from './taskManager.js';
class SelfCheckEngine {
 checkTaskResult(result,goal){return this._check(result,goal,'task');}
 checkStepResult(result,goal){return this._check(result,goal,'step');}
 checkPlanStatus(plan){const ok=Array.isArray(plan?.steps)&&plan.steps.length>0&&plan.steps.every(s=>s.status==='completed'||s.completed===true);return {status:ok?'passed':(plan?.steps?.some(s=>s.status==='failed')?'failed':'incomplete'),reason:ok?'all steps completed':'some steps are incomplete or failed'};}
 checkMissionStatus(mission){return this._check(mission,mission?.goal||mission?.objective,'mission');}
 _check(result,goal){if(result?.success===false||result?.status==='failed')return {status:'failed',reason:String(result?.error||'execution failed')};if(result?.success===true||result?.status==='completed'||result?.completed===true)return {status:'passed',reason:'execution completed'};if(goal&&typeof result==='string'&&result.includes(goal))return {status:'passed',reason:'goal found in result'};return {status:'needs_review',reason:'result does not provide enough evidence'};}
}
export const selfCheckEngine=new SelfCheckEngine();