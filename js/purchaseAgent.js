// PurchaseAgent: executes missions only through real connected providers.
class PurchaseAgent {
  constructor(){this.activePurchase=null;this.pendingApproval=false;}

  _getKey(name){
    return (localStorage.getItem('shayn.api.'+name)||window['SHAYN_'+String(name).toUpperCase()+'_API_KEY']||'').trim();
  }

  _lastRelevant(history=[]){
    const items=Array.isArray(history)?history.filter(x=>x&&typeof x.content==='string'):[];
    for(let i=items.length-1;i>=0;i--){
      const t=items[i].content.trim();
      if(t&&!/^(بخرش|خریدش|انجامش بده|buy it|purchase it)$/i.test(t)) return t;
    }
    return '';
  }

  _extractAmount(text){
    const t=String(text||'');
    const patterns=[
      /(?:$|USD|دلار)\s*([0-9]+(?:[.,][0-9]+)?)/i,
      /([0-9]+(?:[.,][0-9]+)?)\s*(?:\$|USD|دلار)/i,
      /(?:USDT|تتر)\s*([0-9]+(?:[.,][0-9]+)?)/i,
      /([0-9]+(?:[.,][0-9]+)?)\s*(?:USDT|تتر)/i,
      /(?:به مبلغ|مبلغ|ارزش)\s*([0-9]+(?:[.,][0-9]+)?)/i
    ];
    for(const re of patterns){
      const m=t.match(re);
      if(m) return Number(String(m[1]).replace(/,/g,''));
    }
    return null;
  }

  _cryptoName(text){
    if(/اتریوم|ethereum|\beth\b/i.test(text)) return 'Ethereum';
    return 'Bitcoin';
  }

  async executeMission(requestData={},options={}){
    const history=requestData.history||[];
    const raw=String(requestData.text||requestData.message||'').trim();
    const follow=/^(بخرش|خریدش|انجامش بده|buy it|purchase it)$/i.test(raw);
    const target=follow?this._lastRelevant(history):raw;
    const lower=target.toLowerCase();
    this.activePurchase={
      target,
      kind:options.kind||'general_action',
      startedAt:new Date().toISOString(),
      status:'planning'
    };

    const crypto=/(بیت ?کوین|bitcoin|btc|اتریوم|ethereum|\beth\b|کریپتو|رمزارز)/i.test(lower);
    if(crypto&&/(بخر|خرید|buy|purchase|سفارش)/i.test(raw+' '+target)){
      const asset=this._cryptoName(target);
      const amount=this._extractAmount(target);
      this.activePurchase.kind='crypto_purchase';
      this.activePurchase.asset=asset;
      this.activePurchase.amount=amount;

      // A real purchase cannot be executed without a concrete amount.
      if(amount===null){
        this.activePurchase.status='needs_amount';
        return `برای خرید واقعی ${asset} فقط یک مورد لازم است: مقدار خرید. مثلاً «${asset} به ارزش 50 دلار بخر» یا «200 تتر ${asset} بخر». بعد از مشخص شدن مقدار، شاین وارد مسیر اجرای خرید می‌شود؛ بدون مقدار، هیچ خریدی را حدس نمی‌زنم.`;
      }

      // Never pretend that a transaction happened when no exchange is connected.
      if(!this._getKey('finance')){
        this.activePurchase.status='blocked_missing_provider';
        return `مقدار خرید ${asset} مشخص شد: ${amount}. اما هنوز API صرافی/سرویس مالی واقعی به شاین وصل نیست؛ بنابراین خرید را انجام‌شده اعلام نمی‌کنم. وقتی اتصال صرافی واقعی برقرار باشد، همین مأموریت می‌تواند به مرحله اجرای سفارش برسد.`;
      }

      this.activePurchase.status='provider_not_implemented';
      return `مقدار خرید ${asset} مشخص شد: ${amount}. کلید سرویس مالی ثبت شده، اما آداپتور سفارش صرافی هنوز در شاین پیاده‌سازی نشده است؛ بنابراین هیچ تراکنش ساختگی انجام نمی‌دهم.`;
    }

    if(!this._getKey('shopping')){
      this.activePurchase.status='blocked_missing_provider';
      return `مأموریت «${target||raw}» تشخیص داده شد و وارد مسیر عامل شد؛ اما سرویس اجرای واقعی این کار متصل نیست. شاین خرید یا سفارش انجام‌شده را بدون اتصال واقعی اعلام نمی‌کند.`;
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
