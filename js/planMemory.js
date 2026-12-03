const KEY='shayn.luna.planMemory';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return[]}}; const write=v=>localStorage.setItem(KEY,JSON.stringify(v));
class PlanMemory {
 savePlan(plan){const p=plan||{};const steps=Array.isArray(p.steps)?p.steps:[];if(steps.length<2)return {success:false,error:'only multi-step plans are saved'};const a=read(),n={id:crypto.randomUUID?.()||String(Date.now()),...p,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};a.push(n);write(a);return {success:true,plan:n};}
 recallPlan(id){return read().find(x=>x.id===id)||null;} searchPlan(q=''){const s=String(q).toLowerCase();return read().filter(x=>JSON.stringify(x).toLowerCase().includes(s));}
 updatePlan(id,patch={}){const a=read(),i=a.findIndex(x=>x.id===id);if(i<0)return {success:false,error:'not found'};a[i]={...a[i],...patch,updatedAt:new Date().toISOString()};write(a);return {success:true,plan:a[i]};}
 deletePlan(id){const a=read(),n=a.filter(x=>x.id!==id);write(n);return {success:n.length!==a.length};} listPlans(){return read();}
}
export const planMemory=new PlanMemory();