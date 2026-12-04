// Direct top-control fallback: keep menu and power taps independent from app.js wiring.
(function(){
  function bindTopControls(){
    var menu=document.getElementById('menuBtn');
    if(menu && !menu.dataset.topFallbackBound){
      menu.dataset.topFallbackBound='1';
      menu.addEventListener('click',function(e){
        e.preventDefault(); e.stopPropagation();
        var sidebar=document.getElementById('sidebar'),scrim=document.getElementById('scrim');
        if(!sidebar) return;
        sidebar.classList.add('open'); sidebar.style.pointerEvents='auto'; sidebar.style.transform='translateX(0)';
        if(scrim){scrim.hidden=false;scrim.classList.add('visible');scrim.style.pointerEvents='auto';}
      },true);
    }
    var power=document.getElementById('powerToggle');
    if(power && !power.dataset.topFallbackBound){
      power.dataset.topFallbackBound='1';
      power.addEventListener('click',function(e){
        e.preventDefault(); e.stopPropagation();
        if(typeof window.__shaynTogglePower==='function') window.__shaynTogglePower();
      },true);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindTopControls,{once:true}); else bindTopControls();
  setTimeout(bindTopControls,500);
})();

// Shayn runtime compatibility guard.
// Keep legacy globals available before app.js initializes.
var DEFAULT_NOTE = 'شاین آماده است.';
window.DEFAULT_NOTE = DEFAULT_NOTE;

// Dedicated settings opener: independent from app.js event wiring.
window.shaynForceSettings = function () {
  var sidebar = document.getElementById('sidebar');
  var scrim = document.getElementById('scrim');
  var drawer = document.getElementById('settingsDrawer');
  if (sidebar) {
    sidebar.classList.remove('open');
    sidebar.style.pointerEvents = 'none';
    sidebar.style.transform = 'translateX(100%)';
  }
  if (scrim) {
    scrim.classList.remove('visible');
    scrim.hidden = true;
    scrim.style.pointerEvents = 'none';
  }
  if (!drawer) return;
  drawer.hidden = false;
  drawer.classList.add('open');
  drawer.style.cssText += ';display:flex!important;visibility:visible!important;pointer-events:auto!important;position:fixed!important;inset:0 0 0 auto!important;transform:translateX(0)!important;z-index:2147483647!important;';
};


// Settings close fallback: make the right-side settings window close button work independently.
(function () {
  function bindSettingsClose() {
    var close = document.querySelector('#settingsDrawer .settings-drawer__close[data-close]');
    if (!close || close.dataset.closeFallbackBound) return;
    close.dataset.closeFallbackBound = '1';
    close.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var drawer = document.getElementById('settingsDrawer');
      if (!drawer) return;
      drawer.classList.remove('open');
      drawer.style.display = 'none';
      drawer.style.visibility = 'hidden';
      drawer.style.transform = 'translateX(100%)';
      drawer.hidden = true;
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSettingsClose, {once:true});
  else bindSettingsClose();
  setTimeout(bindSettingsClose, 500);
})();


// Settings interaction fallback: keeps core settings usable even if app.js wiring is interrupted.
(function () {
  function bindSettingsFallback() {
    var dark = document.getElementById('darkToggle');
    if (dark && !dark.dataset.fallbackBound) {
      dark.dataset.fallbackBound = '1';
      var saved = localStorage.getItem('shayn.dark_mode');
      dark.checked = saved === null ? true : saved === '1';
      document.documentElement.classList.toggle('dark', dark.checked);
      dark.addEventListener('change', function () {
        document.documentElement.classList.toggle('dark', !!dark.checked);
        localStorage.setItem('shayn.dark_mode', dark.checked ? '1' : '0');
      });
    }
    var lang = document.getElementById('languageSelect');
    if (lang && !lang.dataset.fallbackBound) {
      lang.dataset.fallbackBound = '1';
      lang.value = localStorage.getItem('shayn.language') || 'fa';
      lang.addEventListener('change', function () {
        localStorage.setItem('shayn.language', lang.value);
        document.documentElement.lang = lang.value;
        document.documentElement.dir = ['fa','ar'].indexOf(lang.value) >= 0 ? 'rtl' : 'ltr';
      });
    }
    var font = document.getElementById('fontSelect');
    if (font && !font.dataset.fallbackBound) {
      font.dataset.fallbackBound = '1';
      font.value = localStorage.getItem('shayn.font_size') || 'md';
      font.addEventListener('change', function () {
        localStorage.setItem('shayn.font_size', font.value);
        document.documentElement.dataset.fontSize = font.value;
      });
    }
    ['assistantFemaleBtn','assistantMaleBtn'].forEach(function(id) {
      var b = document.getElementById(id);
      if (!b || b.dataset.fallbackBound) return;
      b.dataset.fallbackBound = '1';
      b.addEventListener('click', function () {
        var v = id === 'assistantMaleBtn' ? 'male' : 'female';
        localStorage.setItem('shayn.avatar', v);
        document.querySelectorAll('#assistantFemaleBtn,#assistantMaleBtn').forEach(function(x){x.classList.toggle('is-selected', x.id === id);});
      });
    });
    var clear = document.getElementById('clearHistory');
    if (clear && !clear.dataset.fallbackBound) {
      clear.dataset.fallbackBound = '1';
      clear.addEventListener('click', function () {
        localStorage.removeItem('shayn.history');
        localStorage.removeItem('shayn.chat_history');
        document.querySelectorAll('#messages .msg').forEach(function(x){x.remove();});
      });
    }
    var saveServices = document.getElementById('saveServiceKeys');
    if (saveServices && !saveServices.dataset.fallbackBound) {
      saveServices.dataset.fallbackBound = '1';
      saveServices.addEventListener('click', function () {
        ['search','image','realtime','communication','shopping','travel','finance','iot'].forEach(function(n){var e=document.getElementById(n+'ApiKey');if(e)localStorage.setItem('shayn.api.'+n,(e.value||'').trim());});
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSettingsFallback, {once:true});
  else bindSettingsFallback();
})();


// Guaranteed menu close fallback.
window.shaynCloseMenu = function () {
  var sidebar = document.getElementById('sidebar');
  var scrim = document.getElementById('scrim');
  if (sidebar) {
    sidebar.classList.remove('open');
    sidebar.style.transform = 'translateX(100%)';
    sidebar.style.pointerEvents = 'none';
  }
  if (scrim) {
    scrim.classList.remove('visible');
    scrim.hidden = true;
    scrim.style.pointerEvents = 'none';
  }
};


// Direct video control handlers: no dependency on app.js event binding.
window.shaynDirectVideo = async function(event){
  event?.preventDefault?.();
  event?.stopPropagation?.();
  if (typeof window.__shaynStartVideoCall === 'function') {
    return window.__shaynStartVideoCall(event);
  }
  var panel=document.getElementById('videoCall');
  var video=document.getElementById('localVideo');
  var status=document.getElementById('videoCallStatus');
  if(!panel || !video || !navigator.mediaDevices?.getUserMedia){
    if(status) status.textContent='تماس ویدیویی در این مرورگر در دسترس نیست.';
    return;
  }
  try{
    panel.hidden=false;
    panel.classList.add('open');
    if(status) status.textContent='در حال درخواست دسترسی دوربین و میکروفون…';
    var stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:true});
    window.__shaynVideoStream=stream;
    video.srcObject=stream;
    await video.play?.();
    if(status) status.textContent='دوربین و میکروفون فعال';
  }catch(error){
    if(window.__shaynVideoStream){window.__shaynVideoStream.getTracks().forEach(function(t){t.stop();});window.__shaynVideoStream=null;}
    panel.hidden=true;
    panel.classList.remove('open');
    if(status) status.textContent='دسترسی دوربین/میکروفون داده نشد';
  }
};
window.shaynDirectCloseVideo=function(){
  if (typeof window.__shaynStopVideoCall === 'function') {
    return window.__shaynStopVideoCall();
  }
  var s=window.__shaynVideoStream;
  if(s)s.getTracks().forEach(function(t){t.stop();});
  window.__shaynVideoStream=null;
  var p=document.getElementById('videoCall');
  if(p){p.classList.remove('open');p.hidden=true;}
};

// v20261204: hard-bind the video controls in capture phase so the call overlay/stage cannot swallow taps.
(function(){
  function bindVideoControls(){
    var panel=document.getElementById('videoCall');
    if(!panel || panel.dataset.shaynHardVideoControls) return;
    panel.dataset.shaynHardVideoControls='1';
    function on(id, fn){
      var b=document.getElementById(id);
      if(!b) return;
      b.disabled=false;
      b.addEventListener('click',function(e){
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        fn(b);
      },true);
    }
    on('endVideoBtn',function(){
      var s=window.__shaynVideoStream;
      if(s){s.getTracks().forEach(function(t){t.stop();});window.__shaynVideoStream=null;}
      if(typeof window.__shaynStopVideoCall==='function') window.__shaynStopVideoCall();
      var v=document.getElementById('localVideo');
      if(v) v.srcObject=null;
      panel.hidden=true;
      panel.classList.remove('open');
    });
    on('videoMicBtn',function(b){
      var s=window.__shaynVideoStream, t=s&&s.getAudioTracks&&s.getAudioTracks()[0];
      if(t){t.enabled=!t.enabled;b.classList.toggle('is-off',!t.enabled);}
    });
    on('videoCameraBtn',function(b){
      var s=window.__shaynVideoStream, t=s&&s.getVideoTracks&&s.getVideoTracks()[0];
      if(t){t.enabled=!t.enabled;b.classList.toggle('is-off',!t.enabled);}
    });
    on('swapVideoBtn',function(){
      var self=document.getElementById('selfVideoBox');
      if(self) self.classList.toggle('is-large');
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindVideoControls,{once:true});
  else bindVideoControls();
  setTimeout(bindVideoControls,1000);
})();

// Keep video controls clickable above the call stage.
// Isolate the restored video mic button from parent/layer click handling.
(function(){function bind(){var b=document.getElementById('videoMicBtn');if(!b||b.dataset.shaynMicIsolated)return;b.dataset.shaynMicIsolated='1';['pointerdown','pointerup','touchstart','touchend','click'].forEach(function(t){b.addEventListener(t,function(e){e.stopPropagation();},true);});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();setTimeout(bind,500);})();

(function(){var css=document.createElement('style');css.textContent='.composer-tools{pointer-events:none!important;touch-action:none!important;}.composer-tool,.video-call__controls,.video-control,.video-call__close,.video-call__swap{pointer-events:auto!important;touch-action:manipulation!important;cursor:pointer!important;} .video-call.open,.video-call:not([hidden]){pointer-events:auto!important;}';document.head.appendChild(css);})();

// v20261204: keep the current composer popup buttons on the normal app.js click path.
(function(){
  function bind(){
    var mic=document.getElementById('composerVoiceBtn');
    var video=document.getElementById('composerVideoBtn');
    [mic,video].forEach(function(btn){
      if(!btn || btn.dataset.shaynPopupTouchBound) return;
      btn.dataset.shaynPopupTouchBound='1';
      ['pointerdown','touchstart'].forEach(function(type){
        btn.addEventListener(type,function(e){e.stopPropagation();},true);
      });
    });
    var popup=document.getElementById('composerPopup');
    if(popup && !popup.dataset.shaynPopupBound){
      popup.dataset.shaynPopupBound='1';
      ['pointerdown','touchstart'].forEach(function(type){
        popup.addEventListener(type,function(e){e.stopPropagation();},true);
      });
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind,{once:true}); else bind();
  setTimeout(bind,500);
})();

/* v20261204: hard-bind front/rear camera switching. */
(function(){
  function bindCameraSwitch(){
    var b=document.getElementById('switchCameraBtn');
    if(!b || b.dataset.shaynCameraHardBound) return;
    b.dataset.shaynCameraHardBound='1';
    b.addEventListener('click',async function(e){
      e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
      var video=document.getElementById('localVideo');
      var current=video && video.srcObject;
      if(!navigator.mediaDevices?.getUserMedia || !video) return;
      var oldVideo=current?.getVideoTracks?.()[0];
      var audio=current?.getAudioTracks?.() || [];
      var facing=video.dataset.shaynFacing === 'environment' ? 'user' : 'environment';
      try{
        var next=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing},audio:false});
        var track=next.getVideoTracks?.()[0];
        if(!track) throw new Error('camera track unavailable');
        oldVideo?.stop();
        var stream=new MediaStream([track,...audio]);
        video.srcObject=stream;
        video.dataset.shaynFacing=facing;
        window.__shaynVideoStream=stream;
        await video.play?.();
        b.classList.remove('is-off');
      }catch(err){
        next?.getTracks?.().forEach(function(t){t.stop();});
        b.classList.add('is-off');
      }
    },true);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindCameraSwitch,{once:true});
  else bindCameraSwitch();
  setTimeout(bindCameraSwitch,500);
})();

/* v20261204: hard-bind Shayn eye toggle + real camera release/reacquire. */
(function(){
  function bindExtra(){
    var eye=document.getElementById('visionAnalyzeBtn');
    if(eye && !eye.dataset.shaynEyeHardBound){
      eye.dataset.shaynEyeHardBound='1';
      eye.addEventListener('click',function(e){
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        if(typeof window.__shaynToggleEyes === 'function'){
          window.__shaynToggleEyes(eye);
        }else{
          eye.classList.toggle('is-off');
          eye.classList.remove('is-analyzing');
          var status=document.getElementById('videoCallStatus');
          if(status) status.textContent=eye.classList.contains('is-off')?'چشم شاین خاموش است':'چشم شاین روشن است';
        }
      },true);
    }
    var plus=document.getElementById('composerPlus');
    var popup=document.getElementById('composerPopup');
    if(plus && popup && !plus.dataset.shaynPlusHardBound){
      plus.dataset.shaynPlusHardBound='1';
      plus.addEventListener('click',function(e){
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        var opening=popup.hasAttribute('hidden');
        if(opening){
          popup.removeAttribute('hidden');
          popup.setAttribute('aria-hidden','false');
          popup.style.setProperty('pointer-events','auto','important');
          plus.setAttribute('aria-expanded','true');
          plus.textContent='×';
        }else{
          popup.setAttribute('hidden','');
          popup.setAttribute('aria-hidden','true');
          popup.style.setProperty('pointer-events','none','important');
          plus.setAttribute('aria-expanded','false');
          plus.textContent='+';
        }
      },true);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindExtra,{once:true});
  else bindExtra();
  setTimeout(bindExtra,500);
})();

/* v20261204-video-fallback-plus-toggle: keep only the composer + icon state in sync with aria-expanded. */
(function(){
  function bindPlus(){
    var b=document.getElementById('composerPlus');
    if(!b || b.dataset.shaynPlusToggleBound) return;
    b.dataset.shaynPlusToggleBound='1';
    b.addEventListener('click',function(){
      setTimeout(function(){
        var open=b.getAttribute('aria-expanded')==='true';
        b.textContent=open?'×':'+';
      },0);
    },false);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindPlus,{once:true}); else bindPlus();
  setTimeout(bindPlus,500);
})();

/* v20261203-1640: standalone composer tools toggle.
   This does not depend on app.js initialization. */

 
window.shaynDirectTools = function(){
  var panel = document.getElementById('composerTools');
  var plus = document.getElementById('composerPlus');
  if (!panel) return false;
  var opening = panel.hasAttribute('hidden');
  if (opening) {
    if (panel.parentElement !== document.body) document.body.appendChild(panel);
    panel.removeAttribute('hidden');
    panel.setAttribute('aria-hidden','false');
    panel.style.setProperty('display','flex','important');
    panel.style.setProperty('position','fixed','important');
    panel.style.setProperty('left','12px','important');
    panel.style.setProperty('bottom','72px','important');
    panel.style.setProperty('width','184px','important');
    panel.style.setProperty('height','52px','important');
    panel.style.setProperty('pointer-events','none','important');
    ['micBtn','imageBtn','fileBtn','videoBtn'].forEach(function(id){
      var b=document.getElementById(id);
      if(b) {
        b.removeAttribute('hidden');
        b.style.setProperty('display','inline-flex','important');
        b.style.setProperty('visibility','visible','important');
        b.style.setProperty('opacity','1','important');
        b.style.setProperty('pointer-events','auto','important');
        b.style.setProperty('position','relative','important');
        b.style.removeProperty('left');
        b.style.removeProperty('top');
        b.style.removeProperty('bottom');
      }
    });
  } else {
    panel.setAttribute('hidden','');
    panel.setAttribute('aria-hidden','true');
    panel.style.setProperty('display','none','important');
  }
  if (plus) {
    plus.classList.toggle('is-open', opening);
    plus.setAttribute('aria-expanded', opening ? 'true' : 'false');
    plus.textContent = opening ? '×' : '+';
  }
  return false;
};




/* v20261204-persistent-settings: keep every visible API-key field populated from device storage. */
(function(){
  var IDS = ['groqApiKey','openaiApiKey','githubApiKey','telegramApiKey','replicateApiKey','tavilyApiKey'];
  var KEYS = {
    groqApiKey: ['shayn.api.groq','shayn.groq_api_key'],
    openaiApiKey: ['shayn.api.openai'],
    githubApiKey: ['shayn.api.github'],
    telegramApiKey: ['shayn.api.telegram'],
    replicateApiKey: ['shayn.api.replicate'],
    tavilyApiKey: ['shayn.api.tavily']
  };

  function readStored(id){
    var names = KEYS[id] || [];
    for(var i=0;i<names.length;i++){
      try {
        var value = localStorage.getItem(names[i]) || '';
        if(value) return value;
      } catch(e){}
    }
    return '';
  }

  function restore(){
    IDS.forEach(function(id){
      var el=document.getElementById(id);
      if(!el) return;
      var saved=readStored(id);
      if(saved) el.value=saved;
    });
  }

  function save(){
    IDS.forEach(function(id){
      var el=document.getElementById(id);
      if(!el) return;
      var value=(el.value||'').trim();
      if(!value) return;
      var names=KEYS[id]||[];
      names.forEach(function(name){
        try{ localStorage.setItem(name,value); }catch(e){}
      });
      if(id==='groqApiKey') window.GROQ_API_KEY=value;
    });
  }

  function bind(){
    IDS.forEach(function(id){
      var el=document.getElementById(id);
      if(!el || el.dataset.shaynPermanentKeyBound) return;
      el.dataset.shaynPermanentKeyBound='1';
      el.addEventListener('input',save);
      el.addEventListener('change',save);
      el.addEventListener('blur',save);
      el.addEventListener('paste',function(){setTimeout(save,0);});
    });
    restore();
    window.shaynRestorePersistentKeys=restore;
    window.shaynSavePersistentKeys=save;
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind,{once:true});
  else bind();
  setTimeout(function(){ bind(); restore(); },500);
  setTimeout(function(){ bind(); restore(); },1500);
  window.addEventListener('pageshow',restore);
  window.addEventListener('focus',restore);
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='visible') restore();
    else save();
  });
  window.addEventListener('pagehide',save);
  window.addEventListener('beforeunload',save);
})();
