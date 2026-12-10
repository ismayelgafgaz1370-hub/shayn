// Shayn Knowledge Library v301
// Curated knowledge seed. Uses public-domain/openly usable works and model-authored summaries.
// Do not bundle pirated copyrighted books or restricted operational manuals.
const works=[
 {title:'The Art of War',author:'Sun Tzu',era:'ancient',topics:['strategy','leadership'],access:'public-domain',summary:'کلاسیک راهبردی درباره هدف‌گذاری، شناخت شرایط، فریب در چارچوب جنگ، مدیریت منابع و اهمیت برنامه‌ریزی؛ برای تحلیل مدیریتی و تاریخی استفاده شود، نه دستورالعمل آسیب‌رسان.'},
 {title:'Meditations',author:'Marcus Aurelius',era:'ancient',topics:['philosophy','stoicism'],access:'public-domain',summary:'تأملاتی درباره خویشتن‌داری، مسئولیت، پذیرش امور خارج از کنترل و رفتار اخلاقی.'},
 {title:'The Republic',author:'Plato',era:'ancient',topics:['philosophy','politics','ethics'],access:'public-domain',summary:'گفت‌وگویی فلسفی درباره عدالت، حکومت، آموزش، معرفت و رابطه فرد و جامعه.'},
 {title:'Nicomachean Ethics',author:'Aristotle',era:'ancient',topics:['ethics','philosophy'],access:'public-domain',summary:'بررسی فضیلت، عادت، انتخاب اخلاقی، سعادت و زندگی خوب.'},
 {title:'The Prince',author:'Niccolò Machiavelli',era:'renaissance',topics:['politics','leadership','history'],access:'public-domain',summary:'تحلیل تاریخی قدرت سیاسی، حفظ حکومت و رابطه اخلاق و مصلحت؛ برای فهم تاریخ اندیشه سیاسی.'},
 {title:'On Liberty',author:'John Stuart Mill',era:'19th-century',topics:['philosophy','rights','politics'],access:'public-domain',summary:'بحث درباره آزادی فردی، آسیب به دیگران و حدود مداخله اجتماعی و حکومتی.'},
 {title:'The Wealth of Nations',author:'Adam Smith',era:'18th-century',topics:['economics','markets'],access:'public-domain',summary:'بحث کلاسیک درباره تقسیم کار، بازار، بهره‌وری، قیمت و نهادهای اقتصادی.'},
 {title:'On the Origin of Species',author:'Charles Darwin',era:'19th-century',topics:['biology','evolution'],access:'public-domain',summary:'اثر بنیادین درباره انتخاب طبیعی و شواهد و استدلال‌های تکامل زیستی.'},
 {title:'A Brief History of Time',author:'Stephen Hawking',era:'modern',topics:['physics','astronomy'],access:'copyrighted-summary-only',summary:'خلاصه مفهومی درباره کیهان‌شناسی، سیاه‌چاله‌ها، زمان و پرسش‌های بنیادی فیزیک؛ متن کامل کتاب در این مخزن قرار نمی‌گیرد.'},
 {title:'The Structure of Scientific Revolutions',author:'Thomas S. Kuhn',era:'20th-century',topics:['science','epistemology'],access:'copyrighted-summary-only',summary:'ایده پارادایم‌ها، علم عادی، بحران و تغییر چارچوب‌های علمی؛ خلاصه مفهومی به‌جای متن کامل.'}
];

const knowledgePrinciples=[
 'در هر پاسخ، واقعیت، استنباط و فرض را جدا کن.',
 'برای ادعاهای متغیر، تاریخ داده و منبع را بررسی کن.',
 'در تعارض منابع، منبع اولیه و روش تولید داده را مقدم بدان.',
 'هیچ کتاب یا متن واحدی را حقیقت مطلق فرض نکن؛ دیدگاه‌های متعارض را مقایسه کن.',
 'برای آثار تاریخی یا سانسورشده، زمینه تاریخی، نویسنده، تاریخ انتشار و محدودیت منبع را حفظ کن.',
 'دانش کتابی باید برای پاسخ‌گویی استفاده شود، نه برای ساختن نقل‌قول جعلی.',
 'اگر متن کامل یک اثر دارای حق نشر درخواست شد، فقط خلاصه، تحلیل، فهرست مفاهیم یا بخش مجاز ارائه شود.',
 'برای آثار عمومی و مالکیت عمومی، امکان افزودن متن کامل در صورت فراهم بودن منبع قانونی وجود دارد.'
];

export const shaynKnowledgeLibrary={
 id:'shayn-knowledge-library',version:301,targetCoverage:100,works,knowledgePrinciples,
 search(query=''){
  const q=String(query||'').toLocaleLowerCase();
  return works.filter(w=>[w.title,w.author,...w.topics,w.summary].join(' ').toLocaleLowerCase().includes(q));
 },
 status(){return {version:this.version,works:this.works.length,principles:this.knowledgePrinciples.length,targetCoverage:this.targetCoverage};}
};
if(typeof window!=='undefined') window.shaynKnowledgeLibrary=shaynKnowledgeLibrary;
