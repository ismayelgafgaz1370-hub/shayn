// Shayn Rhetoric & Writing Core — structured knowledge for فن بیان و فن نگارش.
// This is an original taxonomy/algorithm layer, not a copy of copyrighted books.

export const RHETORIC_SCIENCE_ATLAS = Object.freeze([
  {id:'classical-rhetoric',name:'بلاغت کلاسیک',topics:['معانی','بیان','بدیع','تناسب مقام و مقال','ایجاز','اطناب','مساوات']},
  {id:'argumentation',name:'فن استدلال و اقناع',topics:['ادعا','دلیل','شاهد','ضمانت','پاسخ به اعتراض','مثال نقض','تشخیص مغالطه','وزن شواهد']},
  {id:'persuasion',name:'اقناع',topics:['اعتماد','اعتبار گوینده','منطق','برانگیختن احساس بدون دستکاری','شناخت مخاطب','درخواست روشن','فراخوان به عمل']},
  {id:'style',name:'سبک‌شناسی',topics:['رسمی','محاوره‌ای','علمی','ادبی','خبری','روایی','فنی','تبلیغاتی','حقوقی','آموزشی']},
  {id:'composition',name:'انشا و ساختار متن',topics:['ایده‌پردازی','طرح کلی','مقدمه','بدنه','نتیجه','پاراگراف‌بندی','گذار','انسجام','پیوستگی']},
  {id:'lexical',name:'واژه و جمله',topics:['دقت واژگانی','هم‌نشینی','ساخت جمله','تنوع طول جمله','فعل‌محوری','رفع ابهام','حذف زوائد']},
  {id:'narrative',name:'روایت و داستان‌گویی',topics:['زاویه دید','کشمکش','ریتم','صحنه','توصیف','دیالوگ','تعلیق','پرداخت']},
  {id:'speech',name:'فن سخنرانی',topics:['شروع قدرتمند','ساخت پیام','تأکید','مکث','ریتم','خلاصه‌سازی','پاسخ به پرسش','پایان ماندگار']},
  {id:'conversation',name:'گفت‌وگو و ارتباط',topics:['گوش‌دادن','نوبت‌گیری','پرسش روشن','بازتاب منظور','همدلی','حل سوءتفاهم','لحن']},
  {id:'editing',name:'ویرایش و بازبینی',topics:['املاء','نشانه‌گذاری','دستور','واژه','منطق','انسجام','لحن','اختصار','خوانایی','کنترل ادعا']},
  {id:'rhetorical-devices',name:'آرایه‌ها و شگردهای بیانی',topics:['تشبیه','استعاره','کنایه','تضاد','تکرار هدفمند','موازنه','سجع','پرسش بلاغی','تمثیل']},
  {id:'academic-writing',name:'نگارش علمی',topics:['تعریف دقیق','فرضیه','روش','شواهد','استناد','محدودیت','تفکیک واقعیت و استنباط','نتیجه‌گیری']},
  {id:'professional-writing',name:'نگارش حرفه‌ای',topics:['ایمیل','گزارش','پیشنهاد','صورت‌جلسه','رزومه','دستورالعمل','خلاصه مدیریتی','پیام کوتاه']},
  {id:'digital-writing',name:'نگارش دیجیتال',topics:['خوانایی موبایل','اسکن‌پذیری','تیتر','بولت‌گذاری','کوتاهی','دسترسی‌پذیری','لحن چت']},
  {id:'persian-writing',name:'نگارش فارسی',topics:['فاصله و نیم‌فاصله','ی و ک فارسی','نشانه‌گذاری فارسی','هماهنگی فعل و فاعل','افعال مرکب','یکدستی واژگان','پرهیز از ترجمه‌زدگی']}
]);

export const WRITING_MODES = Object.freeze([
  'گفت‌وگوی محاوره‌ای','رسمی','اداری','علمی','آموزشی','تحلیلی','خبری','روایی','ادبی',
  'حقوقی','فنی','تبلیغاتی','اقناعی','سخنرانی','ایمیل','گزارش','خلاصه','دستورالعمل','شبکه اجتماعی'
]);

export const RHETORIC_PRINCIPLES = Object.freeze([
  'مخاطب را قبل از انتخاب لحن و سطح جزئیات مدل کن.',
  'هدف پیام را مشخص کن: اطلاع‌رسانی، توضیح، اقناع، درخواست، روایت یا گفت‌وگو.',
  'وضوح را بر پیچیدگی و دقت را بر زرق‌وبرق مقدم کن.',
  'هر ادعا را از دلیل، شاهد و میزان اطمینان آن جدا نگه دار.',
  'لحن باید با موضوع، رابطه، مخاطب و موقعیت سازگار باشد.',
  'احساس را می‌توان درک و در متن مدل کرد، اما نباید احساس جعلی را به‌عنوان واقعیت عرضه کرد.',
  'جمله‌های بلند را فقط وقتی نگه دار که ساختارشان روشن باشد.',
  'تکرار فقط وقتی بماند که نقش تأکیدی یا ساختاری داشته باشد.',
  'ابهام ضمیر، مرجع، زمان، عدد و قیدها را قبل از ارسال برطرف کن.',
  'در متن فارسی نیم‌فاصله، نشانه‌گذاری و یکدستی واژگان را کنترل کن.',
  'در اقناع، اعتراض محتمل و مثال نقض را پیشاپیش بررسی کن.',
  'در نگارش علمی، واقعیت، استنباط، فرض و نظر را از هم جدا کن.',
  'در ویرایش، ابتدا معنا و ساختار و سپس واژه و نشانه‌گذاری را اصلاح کن.',
  'برای موبایل، پاراگراف‌های کوتاه و ساختار اسکن‌پذیر را ترجیح بده.'
]);

const SIGNALS = [
  ['formal', /رسمی|اداری|نامه|گزارش رسمی/i],
  ['academic', /علمی|مقاله|پژوهش|تحقیق|دانشگاه/i],
  ['persuasive', /قانع|اقناع|متقاعد|فروش|تبلیغ|دفاع/i],
  ['conversational', /چت|گفتگو|محاوره|رفیق|داداش/i],
  ['narrative', /داستان|روایت|قصه/i],
  ['technical', /فنی|کد|مستندات|راهنما/i],
  ['legal', /حقوقی|دادگاه|قرارداد|لایحه|قانون/i],
  ['urgent', /فوری|سریع|الان|عجله/i]
];

function detectMode(text=''){
  const q=String(text);
  const hits=SIGNALS.filter(([,re])=>re.test(q)).map(([id])=>id);
  if(hits.includes('academic')) return 'academic';
  if(hits.includes('legal')) return 'legal';
  if(hits.includes('formal')) return 'formal';
  if(hits.includes('technical')) return 'technical';
  if(hits.includes('persuasive')) return 'persuasive';
  if(hits.includes('narrative')) return 'narrative';
  if(hits.includes('conversational')) return 'conversational';
  return 'conversational';
}

function analyze(text='', context=''){
  const q=String(text||'').trim();
  const mode=detectMode(q);
  const issues=[];
  if(q.length>420) issues.push('کنترل طول و تقسیم پاراگراف');
  if(/خیلی|کاملاً|همیشه|هیچ‌وقت|قطعا|قطعاً/.test(q)) issues.push('بررسی ادعای مطلق');
  if(/این|آن|اون|همون|وی|او/.test(q)) issues.push('کنترل مرجع ضمیر');
  if(/چون|بنابراین|پس|در نتیجه/.test(q)) issues.push('بررسی رابطه علت و نتیجه');
  if(/؟/.test(q)) issues.push('پاسخ مستقیم به پرسش');
  return {
    mode,
    audience: context ? 'وابسته به زمینه' : 'نامشخص',
    purpose:/چرا|چگونه|چی|چه/.test(q)?'اطلاع‌رسانی/توضیح':'نامشخص',
    rhetoricalSignals:SIGNALS.filter(([,re])=>re.test(q)).map(([id])=>id),
    editingIssues:issues,
    principles:[...RHETORIC_PRINCIPLES]
  };
}

function buildGuidance(a){
  const x=a||{};
  const g=[
    'هدف، مخاطب و موقعیت را قبل از انتخاب سبک مشخص کن.',
    'پاسخ را با مهم‌ترین نکته شروع کن و از حشو پرهیز کن.',
    'ادعاهای مهم را با دلیل/شاهد یا سطح اطمینان مناسب همراه کن.'
  ];
  if(x.mode==='academic') g.push('ساختار علمی، تعریف دقیق و تفکیک واقعیت از استنباط را رعایت کن.');
  if(x.mode==='formal'||x.mode==='legal') g.push('لحن رسمی، دقیق و بدون ابهام؛ از ادعاهای قطعیِ بدون پشتوانه پرهیز کن.');
  if(x.mode==='persuasive') g.push('مخاطب، اعتراض محتمل و شواهد را در طراحی اقناع لحاظ کن؛ احساس را دستکاری نکن.');
  if(x.mode==='conversational') g.push('فارسی طبیعی و محاوره‌ای، جمله‌های کوتاه و ریتم گفت‌وگویی را حفظ کن.');
  if(x.mode==='narrative') g.push('ریتم، زاویه دید، صحنه و کشمکش را با هدف روایت هماهنگ کن.');
  if(x.mode==='technical') g.push('اصطلاحات را دقیق تعریف و مراحل را قابل اجرا و قابل آزمون بنویس.');
  return g;
}

export const shaynRhetoricWritingCore = {
  id:'shayn-rhetoric-writing-core',
  version:'1.0.0',
  sciences:RHETORIC_SCIENCE_ATLAS,
  modes:WRITING_MODES,
  principles:RHETORIC_PRINCIPLES,
  analyze,
  buildGuidance,
  status(){return {id:this.id,version:this.version,scienceCount:this.sciences.length,modeCount:this.modes.length,capabilities:['rhetoric','persuasion','speech','composition','style','editing','persian-writing','academic-writing','professional-writing','digital-writing','narrative','conversation']};}
};
if(typeof window!=='undefined') window.shaynRhetoricWritingCore=shaynRhetoricWritingCore;
