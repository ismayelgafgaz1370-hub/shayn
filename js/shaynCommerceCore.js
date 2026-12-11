// Shayn Commerce Core — product/travel/reservation orchestration with explicit side-effect gates.
// Search and preparation can be automatic; purchase/payment/booking confirmation always requires user approval.
const now=()=>new Date().toISOString();
const id=p=>p+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
export class ShaynCommerceCore{
  constructor(){this.orders=[];this.reservations=[];this.providers=new Map();this.pending=new Map();this.version='1.0.0';}
  registerProvider(type,name,adapter){this.providers.set(type,{type,name,adapter,status:'registered'});return {type,name};}
  listProviders(){return [...this.providers.values()].map(({adapter,...x})=>x);}
  prepare(type,data={}){const x={id:id('commerce'),type,data,status:'prepared',createdAt:now()}; if(type==='purchase')this.orders.push(x);else this.reservations.push(x);return x;}
  async requestApproval(operation,data){const approval={id:id('approval'),operation,data,status:'pending',createdAt:now()};this.pending.set(approval.id,approval);return approval;}
  approve(id){const x=this.pending.get(id);if(!x)return null;x.status='approved';x.approvedAt=now();return x;}
  reject(id){const x=this.pending.get(id);if(!x)return false;x.status='rejected';this.pending.delete(id);return true;}
  async executeApproved(approvalId){
    const a=this.pending.get(approvalId); if(!a||a.status!=='approved') return {success:false,status:'awaiting_approval'};
    const provider=this.providers.get(a.data?.providerType||a.operation);
    if(!provider?.adapter) return {success:false,status:'external_checkout_required',message:'مسیر واقعی فروشنده/رزرو هنوز به ارائه‌دهنده متصل نشده است؛ هیچ پرداختی انجام نشد.'};
    try{const result=await provider.adapter(a.data); a.status='executed';a.result=result;a.executedAt=now();this.pending.delete(approvalId);return {success:true,status:'executed',result};}
    catch(error){a.status='failed';a.error=String(error?.message||error);return {success:false,status:'failed',error:a.error};}
  }
  async preparePurchase(product){return this.prepare('purchase',{product});}
  async prepareReservation(reservation){return this.prepare('reservation',reservation);}
  async confirmPurchase(product){const prepared=await this.preparePurchase(product);return this.requestApproval('purchase',prepared);}
  async confirmReservation(reservation){const prepared=await this.prepareReservation(reservation);return this.requestApproval('reservation',prepared);}
  status(){return {ready:true,version:this.version,providers:this.listProviders(),orders:this.orders.length,reservations:this.reservations.length,pending:[...this.pending.values()]};}
}
export const shaynCommerceCore=new ShaynCommerceCore();
if(typeof window!=='undefined') window.ShaynCommerceCore=shaynCommerceCore;
