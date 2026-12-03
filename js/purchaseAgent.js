// PurchaseAgent: resilient action executor. It tries every configured, legitimate route in order,
// but never fabricates a transaction and never bypasses authentication, payment confirmation, or exchange security.
class PurchaseAgent {
  constructor(){this.activePurchase=null;this.pendingApproval=false;}

  _get(name){
    return (localStorage.getItem('shayn.api.'+name)||window['SHAYN_'+String(name).toUpperCase()+'_API_KEY']||'').trim();
  }

  _getAny(names){
    for(const n of names){const v=this._get(n);if(v)return {name:n,key:v};}
    return null;
  }

  _lastRelevant(history=[]){
    const items=Array.isArray(history)?history.filter(x=>x&&typeof x.content==='string'):[];
    for(let i=items.length-1;i>=0;i--){
      const t=items[i].content.trim();
      if(t&&!/^(بخرش|خریدش|انجامش بده|buy it|purchase it|do it)$/i.test(t)) return t;
    }
    return '';
  }

  _extractAmount(text){
    const t=String(text||'');
    const patterns=[
      /(?:\$|USD|دلار)\s*([0-9]+(?:[.,][0-9]+)?)/i,
      /([0-9]+(?:[.,][0-9]+)?)\s*(?:\$|USD|دلار)/i,
      /(?:USDT|تتر)\s*([0-9]+(?:[.,][0-9]+)?)/i,
      /([0-9]+(?:[.,][0-9]+)?)\s*(?:USDT|تتر)/i,
      /(?:به مبلغ|مبلغ|ارزش)\s*([0-9]+(?:[.,][0-9]+)?)/i
    ];
    for(const re of patterns){const m=t.match(re);if(m)return Number(String(m[1]).replace(/,/g,''));}
    return null;
  }

  _cryptoName(text){
    if(/تتر|usdt|tether/i.test(text)) return 'Tether (USDT)';
    if(/اتریوم|ethereum|\beth\b/i.test(text)) return 'Ethereum';
    return 'Bitcoin';
  }

  _providerPlan(){
    return [
      {name:'finance',label:'سرویس مالی متصل'},
      {name:'exchange',label:'صرافی متصل'},
      {name:'shopping',label:'سرویس خرید متصل'},
      {name:'commerce',label:'سرویس تجارت متصل'}
    ];
  }

  _configuredProviders(){
    return this._providerPlan().filter(p=>this._get(p.name)).map(p=>p);
  }

  _needsFinalConfirmation(text){
    return /(تأیید نهایی|تایید نهایی|تأیید پرداخت|تایید پرداخت|confirm|checkout|پرداخت نهایی)/i.test(String(text||''));
  }

  async _tryConfiguredProvider(asset,amount,requestData){
    const providers=this._configuredProviders();
    if(!providers.length) return {success:false,status:'no_provider',attempts:[]};

    const attempts=[];
    for(const provider of providers){
      attempts.push({
        provider:provider.name,
        label:provider.label,
        status:'ready_for_adapter',
        message:'اتصال سرویس وجود دارد اما آداپتور اختصاصی این سرویس هنوز پیاده‌سازی نشده است.'
      });
    }
    return {success:false,status:'provider_adapter_missing',attempts};
  }

  async executeMission(requestData={},options={}){
    const history=requestData.history||[];
    const raw=String(requestData.text||requestData.message||'').trim();
    const follow=/^(بخرش|خریدش|انجامش بده|buy it|purchase it|do it)$/i.test(raw);
    const target=follow?this._lastRelevant(history):raw;
    const lower=target.toLowerCase();

    this.activePurchase={
      target,kind:options.kind||'general_action',
      startedAt:new Date().toISOString(),status:'planning',
      attempts:[]
    };

    const crypto=/(بیت ?کوین|بیتکوین|bitcoin|btc|اتریوم|ethereum|eth|تتر|usdt|tether|کریپتو|رمزارز)/i.test(lower);
    const buyIntent=/(بخر|خرید|buy|purchase|سفارش|order|checkout)/i.test(raw+' '+target);

    if(crypto&&buyIntent){
      const asset=this._cryptoName(target);
      const amount=this._extractAmount(target);
      this.activePurchase.kind='crypto_purchase';
      this.activePurchase.asset=asset;
      this.activePurchase.amount=amount;

      if(amount===null){
        this.activePurchase.status='needs_amount';
        return `برای خرید واقعی ${asset} باید مقدار خرید مشخص باشد. مثلاً «${asset} به ارزش 50 دلار بخر» یا «200 تتر ${asset} بخر». شاین مبلغ را حدس نمی‌زند و از موجودی یا حساب شما بدون اتصال مجاز استفاده نمی‌کند.`;
      }

      const result=await this._tryConfiguredProvider(asset,amount,requestData);
      this.activePurchase.attempts=result.attempts||[];

      if(result.success){
        this.activePurchase.status='completed';
        return result.message;
      }

      if(result.status==='no_provider'){
        this.activePurchase.status='blocked_missing_provider';
        return `مأموریت خرید ${asset} به مبلغ ${amount} آماده است، اما هیچ صرافی یا سرویس مالی مجاز به شاین متصل نیست. شاین نمی‌تواند بدون اتصال واقعی سفارش بفرستد. می‌توانیم چند مسیر مجاز را پشتیبانی کنیم و به محض اتصال یکی از آن‌ها، مسیر خرید را تا مرحله سفارش ادامه دهیم.`;
      }

      this.activePurchase.status='provider_adapter_missing';
      return `مبلغ خرید ${asset} برابر ${amount} مشخص شد. شاین اتصال‌های موجود را بررسی کرد، اما آداپتور اجرای سفارش برای سرویس متصل هنوز وجود ندارد. هیچ خرید جعلی اعلام نمی‌کنم؛ مرحله بعد باید اتصال واقعی صرافی و API سفارش آن سرویس باشد.`;
    }

    const providers=this._configuredProviders();
    if(!providers.length){
      this.activePurchase.status='blocked_missing_provider';
      return `مأموریت «${target||raw}» تشخیص داده شد، اما هیچ سرویس اجرای واقعی متصل نیست. شاین باید اول سرویس مالی/صرافی مجاز را پیدا یا به آن متصل کند و بعد خرید را تا مرحله سفارش پیش ببرد؛ بدون دسترسی واقعی فقط ادعای خرید نمی‌کند.`;
    }

    this.activePurchase.attempts=providers.map(p=>({provider:p.name,status:'ready_for_adapter'}));
    this.activePurchase.status='provider_adapter_missing';
    return `مأموریت «${target||raw}» وارد مسیر اجرای چندسرویسی شد. سرویس‌های متصل شناسایی شدند، اما آداپتور اجرای واقعی آن‌ها هنوز پیاده‌سازی نشده است.`;
  }

  searchProducts(query){return {success:false,status:'provider_required',query,message:'برای جست‌وجوی واقعی محصول یا خرید، ابتدا باید سرویس خرید معتبر به شاین متصل باشد.'};}
  compareProducts(options){return {success:false,status:'provider_required',options,message:'برای مقایسه و انتخاب واقعی، سرویس خرید معتبر باید متصل باشد.'};}
  selectProduct(product){this.activePurchase={...(this.activePurchase||{}),product};return true;}
  preparePurchase(product){this.activePurchase={...(this.activePurchase||{}),product,status:'ready_for_provider'};return true;}
  requestPurchaseApproval(){this.pendingApproval=true;return true;}
  executePurchase(){return {success:false,status:'provider_adapter_missing'};}
  cancelPurchase(){this.activePurchase=null;this.pendingApproval=false;return true;}
  getPurchaseStatus(){return this.activePurchase?.status||'idle';}
}
export const purchaseAgent=new PurchaseAgent();
