// PurchaseAgent: executes missions only through real connected providers.
class PurchaseAgent {
  constructor(){this.activePurchase=null;this.pendingApproval=false;}
  _getKey(name){return (localStorage.getItem('shayn.api.'+name)||window['SHAYN_'+String(name).toUpperCase()+'_API_KEY']||'').trim();}
  _lastRelevant(history=[]){
    const items=Array.isArray(history)?history.filter(x=>x&&typeof x.content==='string'):[];
    for(let i=items.length-1;i>=0;i--){const t=items[i].content.trim();if(t&&!/^(بخرش|خریدش|انجامش بده|buy it|purchase it)$/i.test(t))return t;}
    return '';
  }
  async executeMission(requestData={},options={}){
    const history=requestData.history||[];
    const raw=String(requestData.text||requestData.message||'');
    const follow=/^(بخرش|خریدش|انجامش بده|buy it|purchase it)$/i.test(raw.trim());
    const target=follow?this._lastRelevant(history):raw;
    const lower=target.toLowerCase();
    this.activePurchase={target,kind:options.kind||'general_action',startedAt:new Date().toISOString(),status:'planning'};
    const crypto=/(بیت ?کوین|bitcoin|btc|اتریوم|ethereum|eth|کریپتو|رمزارز)/i.test(lower);
    if(crypto&&/(بخر|خرید|buy|purchase|سفارش)/i.test(raw+' '+target)){
      this.activePurchase.kind='crypto_purchase';
      if(!this._getKey('finance')){
        this.activePurchase.status='blocked_missing_provider';
        return 'مأموریت خرید بیت‌کوین تشخیص داده شد و وارد مسیر عامل شد؛ اما سرویس صرافی/مالی واقعی به شاین متصل نیست. خرید را انجام‌شده اعلام نمی‌کنم. برای اجرای واقعی باید API یک صرافی یا سرویس مالی متصل شود.';
      }
      this.activePurchase.status='provider_not_implemented';
      return 'مأموریت خرید بیت‌کوین آماده است و کلید سرویس مالی ثبت شده، اما آداپتور صرافی هنوز در شاین پیاده‌سازی نشده است؛ بنابراین هیچ تراکنش ساختگی انجام نمی‌دهم.';
    }
    if(!this._getKey('shopping')){
      this.activePurchase.status='blocked_missing_provider';
      return `مأموریت «${target||raw}» تشخیص داده شد و وارد مسیر عامل شد؛ اما سرویس اجرای واقعی این کار متصل نیست. برای ادامه باید سرویس مربوط به آن به شاین وصل شود.`;
    }
    this.activePurchase.status='provider_not_implemented';
    return `مأموریت «${target||raw}» آماده اجراست و کلید سرویس ثبت شده، اما آداپتور اجرای واقعی هنوز پیاده‌سازی نشده است؛ خرید انجام‌شده اعلام نمی‌شود.`;
  }
  searchProducts(query){return {success:false,status:'provider_required',query};}
  compareProducts(options){return {success:false,status:'provider_required',options};}
  selectProduct(product){this.activePurchase={...(this.activePurchase||{}),product};return true;}
  preparePurchase(product){this.activePurchase={...(this.activePurchase||{}),product,status:'ready_for_provider'};return true;}
  requestPurchaseApproval(){return false;}
  executePurchase(){return {success:false,status:'provider_required'};}
  cancelPurchase(){this.activePurchase=null;this.pendingApproval=false;return true;}
  getPurchaseStatus(){return this.activePurchase?.status||'idle';}
}
export const purchaseAgent=new PurchaseAgent();
