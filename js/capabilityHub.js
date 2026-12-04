// Shayn 70-capability wiring layer.
// This module keeps the existing UI untouched and gives every requested capability
// one deterministic route. External actions remain provider/permission gated.

const FEATURES = [
  [1,'چت هوشمند','Chat'],[2,'حافظه بلندمدت کاربر','Memory'],[3,'جست‌وجوی زنده اینترنت','WebSearch'],
  [4,'اخبار لحظه‌ای','WebSearch'],[5,'تحلیل و درک تصاویر','Vision'],[6,'ساخت تصاویر با هوش مصنوعی','ImageGeneration'],
  [7,'ارسال، دریافت و تحلیل فایل','File'],[8,'پشتیبانی از PDF، Word، Excel و PowerPoint','File'],
  [9,'خلاصه‌سازی و استخراج اطلاعات از فایل‌ها','File'],[10,'مکالمه صوتی زنده','LiveVoice'],
  [11,'تبدیل صدا به متن','SpeechRecognition'],[12,'تبدیل متن به صدا','Voice'],
  [13,'ترجمه چندزبانه','Translation'],[14,'نوشتن، بازنویسی و اصلاح متن','Writing'],
  [15,'مدیریت ایمیل','Email'],[16,'اتصال به تقویم','Calendar'],[17,'یادآوری و کارهای زمان‌بندی‌شده','Scheduler'],
  [18,'جست‌وجو و مقایسه محصولات','Shopping'],[19,'خرید آنلاین با تأیید کاربر','Shopping'],
  [20,'جست‌وجو، رزرو و خرید بلیت','Travel'],[21,'جست‌وجو و رزرو هتل','Travel'],
  [22,'پیدا کردن و رزرو رستوران','Restaurant'],[23,'پیدا کردن مکان‌ها و خدمات','Maps'],
  [24,'تبدیل ارز و واحدها','Currency'],[25,'تحلیل داده و ساخت نمودار','DataAnalysis'],
  [26,'قابلیت آموزشی و آموزش مرحله‌به‌مرحله','Learning'],[27,'کمک به ساخت موسیقی و ترانه','Writing'],
  [28,'کمک در کار با گوشی و اپلیکیشن‌ها','DeviceControl'],[29,'اعلان‌های هوشمند','Notifications'],
  [30,'مدیریت، دسته‌بندی و جست‌وجوی تاریخچه چت‌ها','History'],[31,'ادامه دادن کارهای نیمه‌تمام','Recovery'],
  [32,'اتصال به API و سرویس‌های خارجی','Integrations'],[33,'پشتیبانی از چند زبان','Language'],
  [34,'شخصی‌سازی ظاهر و رفتار دستیار','Personalization'],[35,'امنیت و مدیریت حساب کاربری','Security'],
  [36,'اجرای بعضی وظایف در پس‌زمینه','Background'],[37,'قابلیت‌های آفلاین در حد امکان','Offline'],
  [38,'اشتراک‌گذاری پاسخ‌ها و فایل‌ها','Share'],[39,'تحلیل بازارهای مالی و کریپتو','Finance'],
  [40,'اتصال اختیاری به صرافی‌ها و سرویس‌های مالی','Exchange'],[41,'اجرای معاملات فقط با مجوز و تأیید کاربر','Exchange'],
  [42,'پرداخت و خرید واقعی در سرویس‌های پشتیبانی‌شده با تأیید کاربر','Payments'],
  [43,'انجام کارهای چندمرحله‌ای برای رسیدن به هدف','Mission'],
  [44,'حالت «انجامش بده» برای اجرای وظایف کاربر','Agent'],[45,'قابلیت Agent برای برنامه‌ریزی و اجرای مراحل لازم یک کار','Agent'],
  [46,'امکان استفاده از ابزارهای مختلف برای رسیدن به نتیجه','Tools'],
  [47,'تأیید کاربر قبل از اقدامات حساس مثل پرداخت، خرید یا معامله','Approval'],
  [48,'توقف فوری تمام عملیات با دکمه Power','EmergencyStop'],[49,'خروج سریع از حساب کاربری','Account'],
  [50,'رابط کاربری ساده، سریع و کاملاً فارسی','Language'],[51,'کنترل مستقیم گوشی با اجازه کاربر','DeviceControl'],
  [52,'کنترل کامپیوتر و مرورگر با اجازه کاربر','BrowserControl'],[53,'برقراری تماس تلفنی با تأیید کاربر','Phone'],
  [54,'ارسال SMS و پیام در سرویس‌های متصل با تأیید کاربر','Messaging'],[55,'مدیریت کامل ایمیل‌ها','Email'],
  [56,'مدیریت فایل‌های دستگاه','DeviceFiles'],[57,'پیگیری مداوم قیمت‌ها، اخبار یا موضوعات دلخواه','Monitoring'],
  [58,'مدیریت قبض‌ها و پرداخت‌های دوره‌ای با تأیید کاربر','Payments'],
  [59,'مقایسه چند فروشگاه و انتخاب بهترین گزینه خرید','Shopping'],
  [60,'مدیریت کامل سفر؛ پرواز، هتل، برنامه سفر و یادآوری','Travel'],
  [61,'ساخت برنامه یادگیری شخصی و پیگیری پیشرفت','Learning'],[62,'کنترل خانه هوشمند در صورت اتصال به سیستم‌های سازگار','SmartHome'],
  [63,'ارتباط با خودروهای متصل در صورت پشتیبانی','Vehicle'],[64,'فعال‌سازی با فرمان صوتی اختصاصی در صورت پشتیبانی سیستم‌عامل','WakeWord'],
  [65,'پروفایل‌های مختلف برای حالت کاری، شخصی، سفر و غیره','Profiles'],[66,'مرکز تأیید عملیات حساس','Approval'],
  [67,'صف کارها برای مدیریت چند وظیفه','Queue'],[68,'بازیابی خودکار کارهای نیمه‌تمام پس از قطع اینترنت یا بسته‌شدن برنامه','Recovery'],
  [69,'حساب‌های خانوادگی با سطح دسترسی جداگانه','Family'],[70,'سیستم افزونه برای اضافه‌کردن قابلیت‌های جدید بدون بازسازی کل برنامه','Plugins']
];

const WORDS = {
  Email:['ایمیل','ایمیلم','ایمیل هام','ایمیل‌ها','میل','email','mail','inbox'],
  Calendar:['تقویم','calendar','جلسه','قرار','برنامه امروز','وقت ملاقات'],
  Restaurant:['رستوران','غذا','غذاخوری','کافه','restaurant','food'],
  Travel:['پرواز','بلیط','بلیت','هتل','سفر','مسافرت','رزرو پرواز','رزرو هتل','flight','ticket','hotel','travel'],
  Phone:['تماس تلفنی','زنگ بزن','با شماره','call'],
  Messaging:['sms','پیامک','پیام بده','ارسال پیام'],
  Location:['موقعیت مکانی من','موقعیت مکانیم','موقعیت مکانی','موقعیت من','موقعیت فعلی','لوکیشن من','لوکیشن فعلی','لوکیشنم','مکان من','مکان فعلی','موقعیتم','مکانم','کجایم','کجا هستم','من کجام','الان کجام','الان کجا هستم','موقعیت کجاست','لوکیشن کجاست','gps من','gps','where am i','my location','location'],
  Maps:['نقشه','روی نقشه','مسیر تا','مسیر به','نزدیک من','اطراف من','خدمات اطراف','آدرس یک مکان','مسیریابی','maps','directions'],
  Currency:['تبدیل ارز','دلار به','یورو به','نرخ ارز','currency'],
  Shopping:['محصول','فروشگاه','خرید','بخر','ارزان‌ترین','ارزون‌ترین','ارزان تر','مقایسه فروشگاه','سفارش'],
  Finance:['بورس','کریپتو','بیت کوین','اتریوم','رمزارز','ارز دیجیتال','سهام','سرمایه گذاری','مالی'],
  Share:['اشتراک‌گذاری','share','بفرست برای'],
  DeviceControl:['گوشی','اپلیکیشن','برنامه را باز','phone'],
  SmartHome:['خانه هوشمند','چراغ','ترموستات','smart home'],
  Vehicle:['خودرو','ماشین','car'],
  SpeechRecognition:['تبدیل صدا به متن','حرف بزن','دیکته'],
  LiveVoice:['مکالمه صوتی زنده','گفتگوی زنده صوتی','مکالمه زنده'],
  ImageGeneration:['عکس بساز','تصویر بساز','تصویر تولید','لوگو بساز'],
  Vision:['این عکس','این تصویر','عکس را بررسی','تصویر را بررسی']
};

function normalize(value){return String(value||'').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u202a-\u202e]/g,' ').replace(/[؟?!،؛,:.]/g,' ').replace(/\s+/g,' ').replace(/کح/g,'کج').replace(/موقیعت/g,'موقعیت').replace(/لوکیش/g,'لوکیشن').trim();}

function featureForKind(kind){
  return FEATURES.filter(x=>x[2]===kind).map(x=>x[0]);
}

function editDistance(a,b){
  const prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    let cur=[i];
    for(let j=1;j<=b.length;j++) cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    for(let j=0;j<=b.length;j++) prev[j]=cur[j];
  }
  return prev[b.length];
}
function typoTolerantMatch(text,phrase){
  const t=normalize(text), p=normalize(phrase);
  if(t.includes(p)) return true;
  if(p.length<4) return false;
  const tokens=t.split(/\s+/).filter(Boolean);
  const target=p.split(/\s+/).filter(Boolean);
  if(target.length===1){
    return tokens.some(token=>{
      const limit=p.length>=7?2:1;
      return Math.abs(token.length-p.length)<=limit && editDistance(token,p)<=limit;
    });
  }
  return target.every(word=>word.length<4 ? t.includes(word) : tokens.some(token=>Math.abs(token.length-word.length)<=1 && editDistance(token,word)<=1));
}
function detectKind(text){
  const t=normalize(text);
  if(!t) return null;

  // Explicit intent patterns take precedence over broad vocabulary matches.
  if(/(?:موقعیت|لوکیشن|مکان).{0,18}(?:من|منو|م کج|کجاست|پیدا|بگیر|نشون|نشان|مختصات|gps)|(?:کجایم|کجا هستم|من کجام|الان کجام|موقیعت|لوکیشنم)|(?:where am i|my location|share my location)/i.test(t)) return 'Location';
  if(/(?:نقشه|مسیریابی|مسیر تا|مسیر به|نزدیک من|اطراف من|روی نقشه|directions)/i.test(t)) return 'Maps';
  if(/(?:عکس|تصویر|پوستر|لوگو).{0,24}(?:بساز|تولید|ایجاد|درست)|(?:بساز|تولید|ایجاد|درست).{0,24}(?:عکس|تصویر|پوستر|لوگو)/i.test(t)) return 'ImageGeneration';
  if(/(?:این عکس|این تصویر|عکس رو|تصویر رو).{0,24}(?:بررسی|تحلیل|توضیح|بگو)|(?:چی توی عکس|داخل تصویر چیه)/i.test(t)) return 'Vision';
  if(/(?:مکالمه|گفتگو|صحبت).{0,16}(?:زنده|صوتی)|(?:صوتی|صدا).{0,16}(?:زنده|مکالمه|گفتگو)/i.test(t)) return 'LiveVoice';

  const scores=Object.entries(WORDS).map(([kind,words])=>({
    kind,
    score:words.reduce((sum,w)=>{
      const phrase=normalize(w);
      if(!phrase) return sum;
      if(t===phrase) return sum+5+phrase.length/12;
      if(t.includes(phrase)) return sum+3+phrase.length/20;
      return typoTolerantMatch(t,phrase)?sum+1:sum;
    },0)
  })).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  if(!scores.length) return null;
  // Reject weak, ambiguous matches instead of routing on one generic word.
  if(scores[0].score<2) return null;
  if(scores[1] && scores[0].score-scores[1].score<0.5) return null;
  return scores[0].kind;
}

function localCapability(kind){
  if(kind==='Currency') return true;
  if(kind==='Maps') return true;
  if(kind==='Location') return typeof navigator!=='undefined' && !!navigator.geolocation;
  if(kind==='Share') return typeof navigator!=='undefined' && typeof navigator.share==='function';
  if(kind==='Phone') return true;
  if(kind==='Messaging') return true;
  if(kind==='SpeechRecognition') return !!(globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition);
  if(kind==='Voice') return !!globalThis.speechSynthesis;
  if(kind==='LiveVoice') return typeof globalThis.__shaynLiveVoiceToggle==='function';
  if(kind==='ImageGeneration') return true;
  if(kind==='Vision') return true;
  return false;
}

async function executeLocal(kind,text){
  const t=String(text||'').trim();
  if(kind==='Currency'){
    const m=t.match(/([0-9]+(?:[.,][0-9]+)?)\s*([A-Za-z]{3})?\s*(?:به|to)\s*([A-Za-z]{3})/i);
    if(!m) return null;
    const amount=Number(m[1].replace(',','.')), from=(m[2]||'USD').toUpperCase(), to=m[3].toUpperCase();
    const res=await fetch('https://api.frankfurter.dev/v2/rate/'+encodeURIComponent(from)+'/'+encodeURIComponent(to));
    if(!res.ok) throw new Error('سرویس نرخ ارز پاسخ نداد.');
    const data=await res.json();
    return {success:true,status:'success',response:amount+' '+from+' = '+(amount*Number(data.rate)).toFixed(2)+' '+to+'\nنرخ مرجع: '+data.rate+' ('+data.date+')',feature:24};
  }
  if(kind==='Maps'){
    const q=encodeURIComponent(t.replace(/^(پیدا کن|آدرس|مکان|نزدیک)/,'').trim());
    window.open('https://www.google.com/maps/search/?api=1&query='+q,'_blank','noopener');
    return {success:true,status:'success',response:'جست‌وجوی مکان باز شد.',feature:23};
  }
  if(kind==='Location'){
    if(typeof navigator==='undefined' || !navigator.geolocation) {
      return {success:false,status:'unsupported',error:'دسترسی موقعیت مکانی در این دستگاه/مرورگر در دسترس نیست.',feature:73};
    }
    if(!globalThis.isSecureContext && location.hostname!=='localhost' && location.hostname!=='127.0.0.1') {
      return {success:false,status:'insecure_context',error:'برای دریافت GPS، شاین باید از لینک امن HTTPS باز شود.',feature:73};
    }
    // Read the browser permission state first. A "prompt" state is deliberately
    // left to getCurrentPosition below, which triggers the native browser consent prompt.
    let geoPermissionState='unknown';
    if(navigator.permissions && typeof navigator.permissions.query==='function'){
      try{
        const permission=await navigator.permissions.query({name:'geolocation'});
        geoPermissionState=permission.state;
      }catch{}
    }
    if(geoPermissionState==='denied'){
      return {
        success:false,
        status:'permission_denied',
        error:'مجوز مکان‌یابی قبلاً برای شاین رد شده است. از تنظیمات مجوزهای همین سایت در مرورگر، Location را روی Allow بگذار و صفحه را دوباره باز کن.',
        feature:73
      };
    }
    const position=await new Promise(resolve=>{
      navigator.geolocation.getCurrentPosition(
        p=>resolve({success:true,status:'success',position:p}),
        e=>{
          const messages={
            1:'اجازه موقعیت مکانی داده نشد. در تنظیمات گوشی یا مرورگر، Location را برای شاین روی Allow بگذار.',
            2:'موقعیت فعلاً در دسترس نیست. GPS و سرویس مکان‌یابی گوشی را روشن کن و دوباره تلاش کن.',
            3:'دریافت موقعیت بیش از حد طول کشید. GPS را روشن کن و دوباره امتحان کن.'
          };
          resolve({success:false,status:'error',error:messages[e?.code]||'دریافت موقعیت مکانی ناموفق بود.',code:e?.code});
        },
        {enableHighAccuracy:true,timeout:20000,maximumAge:0}
      );
    });
    if(!position.success) return {...position,feature:73};
    const lat=position.position.coords.latitude;
    const lon=position.position.coords.longitude;
    const accuracy=Math.round(position.position.coords.accuracy||0);
    return {
      success:true,
      status:'success',
      response:'موقعیت GPS گوشی با اجازه شما دریافت شد.\nعرض جغرافیایی: '+lat.toFixed(6)+'\nطول جغرافیایی: '+lon.toFixed(6)+'\nدقت تقریبی: '+accuracy+' متر\nنمایش روی نقشه: https://www.google.com/maps?q='+lat+','+lon,
      latitude:lat,
      longitude:lon,
      accuracy,
      feature:73
    };
  }
  if(kind==='Share'){
    if(typeof navigator.share==='function'){
      await navigator.share({text:t});
      return {success:true,status:'success',response:'اشتراک‌گذاری انجام شد.',feature:38};
    }
    return null;
  }
  if(kind==='Phone'){
    const number=(t.match(/(?:\+|00)?[0-9][0-9\s-]{6,}/)||[])[0];
    if(!number) return {success:false,status:'needs_input',error:'شماره تلفن مشخص نشده است.',feature:53};
    window.location.href='tel:'+number.replace(/[\s-]/g,'');
    return {success:true,status:'success',response:'درخواست تماس تلفنی باز شد.',feature:53};
  }
  if(kind==='Messaging'){
    const number=(t.match(/(?:\+|00)?[0-9][0-9\s-]{6,}/)||[])[0];
    if(!number) return {success:false,status:'needs_input',error:'شماره گیرنده مشخص نشده است.',feature:54};
    const body=t.replace(number,'').replace(/^(sms|پیامک|پیام بده)[:：]?/i,'').trim();
    window.location.href='sms:'+number.replace(/[\s-]/g)+(body?'?body='+encodeURIComponent(body):'');
    return {success:true,status:'success',response:'برنامه پیامک باز شد؛ ارسال نهایی با تأیید کاربر انجام می‌شود.',feature:54};
  }
  if(kind==='SpeechRecognition'){
    const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
    if(!C) return null;
    const recognition=new C();
    recognition.lang='fa-IR'; recognition.interimResults=false; recognition.maxAlternatives=1;
    return await new Promise(resolve=>{
      recognition.onresult=e=>resolve({success:true,status:'success',response:e.results?.[0]?.[0]?.transcript||'',feature:11});
      recognition.onerror=e=>resolve({success:false,status:'error',error:e.error||'تشخیص صدا ناموفق بود.',feature:11});
      recognition.start();
    });
  }
  if(kind==='Voice'){
    const textToSpeak=t.replace(/^(بگو|صدا کن|بخون)[:：]?/,'').trim()||t;
    const u=new SpeechSynthesisUtterance(textToSpeak); u.lang='fa-IR'; speechSynthesis.speak(u);
    return {success:true,status:'success',response:'پخش صدا شروع شد.',feature:12};
  }
  if(kind==='LiveVoice'){
    globalThis.__shaynLiveVoiceToggle();
    return {success:true,status:'success',response:'مکالمه صوتی زنده باز شد.',feature:10};
  }
  return null;
}

export const shayn70Hub = {
  features: FEATURES,
  detectKind,
  featureForKind,
  localCapability,
  executeLocal,
  getFeature(id){return FEATURES.find(x=>x[0]===Number(id))||null;}
};
