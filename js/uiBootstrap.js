// Shayn UI bootstrap
// Extracted from index.html without changing behavior or visual values.


document.addEventListener('click', function(e) {
  const popup = document.getElementById('composerPopup');
  const plus = document.getElementById('composerPlus');
  if (!popup || popup.hasAttribute('hidden')) return;
  if (!popup.contains(e.target) && e.target !== plus && !plus?.contains(e.target)) {
    popup.setAttribute('hidden', '');
    popup.setAttribute('aria-hidden', 'true');
    if (plus) {
      plus.setAttribute('aria-expanded', 'false');
      plus.textContent = '+';
    }
    popup.style.setProperty('pointer-events', 'none', 'important');
  }
});



document.addEventListener('DOMContentLoaded',function(){
 const plus=document.getElementById('composerPlus'), popup=document.getElementById('composerPopup');
 if(!plus||!popup)return;
 const positionPopup = () => {
  if (popup.hasAttribute('hidden')) return;
  const rect = plus.getBoundingClientRect();
  popup.style.position = 'fixed';
  popup.style.left = rect.left + 'px';
  popup.style.right = 'auto';
  popup.style.bottom = (window.innerHeight - rect.top + 8) + 'px';
};
plus.addEventListener('click',function(e){
  e.preventDefault();e.stopPropagation();
  const open=popup.hasAttribute('hidden');
  if(open){
   popup.removeAttribute('hidden');popup.setAttribute('aria-hidden','false');plus.setAttribute('aria-expanded','true');plus.textContent='×';popup.style.setProperty('pointer-events','auto','important');
   requestAnimationFrame(positionPopup);
  }
  else{popup.setAttribute('hidden','');popup.setAttribute('aria-hidden','true');plus.setAttribute('aria-expanded','false');plus.textContent='+';popup.style.setProperty('pointer-events','none','important');}
 });
window.addEventListener('resize',positionPopup,{passive:true});
window.addEventListener('scroll',positionPopup,{passive:true});
});



document.addEventListener('DOMContentLoaded',function(){
const features=[
 {id:44,name:'حالت «انجامش بده»'},
 {id:46,name:'امکان استفاده از ابزارهای مختلف برای رسیدن به نتیجه'},
 {id:71,name:'دسترسی به دوربین'},
 {id:72,name:'دسترسی به میکروفون'},
 {id:28,name:'کار با گوشی و اپلیکیشن‌ها'},
 {id:31,name:'ادامه دادن کارهای نیمه‌تمام'},
 {id:29,name:'اعلان‌های هوشمند'},
 {id:36,name:'اجرای بعضی وظایف در پس‌زمینه'},
 {id:38,name:'اشتراک‌گذاری پاسخ‌ها و فایل‌ها'},
 {id:40,name:'اتصال اختیاری به صرافی‌ها و سرویس‌های مالی'},
 {id:53,name:'برقراری تماس تلفنی با تأیید کاربر'},
 {id:54,name:'ارسال SMS و پیام در سرویس‌های متصل با تأیید کاربر'},
 {id:51,name:'کنترل مستقیم گوشی با اجازه کاربر'},
 {id:58,name:'مدیریت قبض‌ها و پرداخت‌های دوره‌ای با تأیید کاربر'},
 {id:23,name:'پیدا کردن مکان‌ها و خدمات'},
 {id:73,name:'مکان‌یابی و دسترسی به موقعیت مکانی'},
 {id:62,name:'کنترل خانه هوشمند در صورت اتصال به سیستم‌های سازگار'},
 {id:70,name:'سیستم افزونه برای اضافه‌کردن قابلیت‌های جدید بدون بازسازی کل برنامه'}
];
const KEY='shayn.feature_permissions',read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return{}}},write=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}};
const list=document.getElementById('featureAccessList'),modal=document.getElementById('featureAccessModal'),open=document.getElementById('featureAccessBtn'),close=document.getElementById('featureAccessClose'); if(!list||!modal||!open)return;
features.forEach((item,i)=>{const n=item.id,row=document.createElement('div');row.className='feature-access-row';row.innerHTML='<div class="feature-access-name"><span class="feature-access-number">'+(i+1)+'</span><span>'+item.name+'</span></div><label class="switch feature-access-switch"><input type="checkbox" data-feature="'+n+'" '+(read()[n]!==false?'checked':'')+'><span class="switch__track"><span class="switch__thumb"></span></span></label>';row.querySelector('input').addEventListener('change',e=>{const s=read();s[n]=e.target.checked;write(s);window.dispatchEvent(new CustomEvent('shayn:feature-permission-changed',{detail:{feature:n,enabled:e.target.checked}}));});list.appendChild(row);});
const show=()=>{modal.hidden=false;modal.setAttribute('aria-hidden','false');},hide=()=>{modal.hidden=true;modal.setAttribute('aria-hidden','true');};open.addEventListener('click',show);close?.addEventListener('click',hide);modal.addEventListener('click',e=>{if(e.target===modal)hide()});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)hide()});window.shaynFeaturePermissionEnabled=n=>read()[n]!==false;
});

