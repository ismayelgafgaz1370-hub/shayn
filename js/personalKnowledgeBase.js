import { ltm } from './longTermMemory.js';
const KEY='shayn.luna.personalKnowledge';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return[]}};
const write=v=>localStorage.setItem(KEY,JSON.stringify(v));
class PersonalKnowledgeBase {
 addKnowledge(item){const x=typeof item==='string'?{text:item}:item||{}; if(!x.text)return {success:false,error:'text required'}; if(/api.?key|token|password|رمز عبور|کلید محرمانه/i.test(x.text))return {success:false,error:'sensitive data blocked'}; const a=read(); const n={id:crypto.randomUUID?.()||String(Date.now()),...x,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}; a.push(n); write(a); return {success:true,item:n};}
 recallKnowledge(id){return read().find(x=>x.id===id)||null;}
 searchKnowledge(q=''){const s=String(q).toLowerCase();return read().filter(x=>JSON.stringify(x).toLowerCase().includes(s));}
 updateKnowledge(id,patch={}){const a=read(),i=a.findIndex(x=>x.id===id);if(i<0)return {success:false,error:'not found'};if(/api.?key|token|password|رمز عبور|کلید محرمانه/i.test(JSON.stringify(patch)))return {success:false,error:'sensitive data blocked'};a[i]={...a[i],...patch,updatedAt:new Date().toISOString()};write(a);return {success:true,item:a[i]};}
 deleteKnowledge(id){const a=read(),n=a.filter(x=>x.id!==id);write(n);return {success:n.length!==a.length};}
 listKnowledge(){return read();}
}
export const personalKnowledgeBase=new PersonalKnowledgeBase();