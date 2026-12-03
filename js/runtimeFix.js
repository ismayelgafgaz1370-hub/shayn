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
window.shaynDirectVideo = async function(){
  var panel=document.getElementById('videoCall'), local=document.getElementById('localVideo');
  if(!panel) return;
  try{
    if(window.__shaynVideoStream){ panel.hidden=false; panel.classList.add('open'); return; }
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    var s=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
    window.__shaynVideoStream=s;
    if(local) local.srcObject=s;
    panel.hidden=false; panel.classList.add('open');
  }catch(e){ console.warn('[Shayn] camera/mic permission:',e); }
};
window.shaynDirectMic=function(){var s=window.__shaynVideoStream,t=s&&s.getAudioTracks()[0],b=document.getElementById('videoMicBtn');if(t){t.enabled=!t.enabled;if(b)b.classList.toggle('is-off',!t.enabled);}};
window.shaynDirectCamera=function(){var s=window.__shaynVideoStream,t=s&&s.getVideoTracks()[0],b=document.getElementById('videoCameraBtn');if(t){t.enabled=!t.enabled;if(b)b.classList.toggle('is-off',!t.enabled);}};
window.shaynDirectSwap=function(){var b=document.getElementById('selfVideoBox');if(b)b.classList.toggle('is-large');};
window.shaynDirectCloseVideo=function(){var s=window.__shaynVideoStream;if(s)s.getTracks().forEach(function(t){t.stop();});window.__shaynVideoStream=null;var p=document.getElementById('videoCall');if(p){p.classList.remove('open');p.hidden=true;}};


// Direct composer/video controls: these remain usable even if app.js initialization fails.
window.shaynDirectTools=function(){
  var x=document.getElementById('composerTools'),b=document.getElementById('composerPlus');
  if(!x)return;
  x.hidden=!x.hidden;
  if(b)b.setAttribute('aria-expanded',x.hidden?'false':'true');
  x.style.display=x.hidden?'none':'flex';
};
window.shaynDirectVision=function(){
  var v=document.getElementById('localVideo'),c=document.getElementById('localVideoCanvas'),b=document.getElementById('visionAnalyzeBtn');
  if(!v||!c||!v.videoWidth)return;
  c.width=v.videoWidth;c.height=v.videoHeight;
  var ctx=c.getContext('2d'); if(ctx)ctx.drawImage(v,0,0,c.width,c.height);
  if(b){b.classList.add('is-analyzing');setTimeout(function(){b.classList.remove('is-analyzing');},900);}
};
window.shaynDirectSwitchCamera=async function(){
  var s=window.__shaynVideoStream;if(!s||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return;
  var vt=s.getVideoTracks()[0], facing=vt&&vt.getSettings?vt.getSettings().facingMode:null;
  try{
    s.getTracks().forEach(function(t){t.stop();});
    var ns=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing==='user'?'environment':'user'},audio:true});
    window.__shaynVideoStream=ns;var v=document.getElementById('localVideo');if(v)v.srcObject=ns;
  }catch(e){console.warn('[Shayn] switch camera:',e);}
};

// Keep video controls clickable above the call stage.
(function(){var css=document.createElement('style');css.textContent='.composer-tools{pointer-events:none!important;touch-action:none!important;}.composer-tool,.video-call__controls,.video-control,.video-call__close,.video-call__swap{pointer-events:auto!important;touch-action:manipulation!important;cursor:pointer!important;} .video-call.open,.video-call:not([hidden]){pointer-events:auto!important;}';document.head.appendChild(css);})();

// v20261203-1413: stable capture handlers for the composer voice/video buttons.
// v20261203-2105: direct fallback handlers for current video-call controls only.
(function(){
  function bind(){
    var ids=['videoMicBtn','videoCameraBtn','visionAnalyzeBtn','switchCameraBtn','swapVideoBtn','closeVideoBtn','endVideoBtn'];
    ids.forEach(function(id){
      var b=document.getElementById(id);
      if(!b || b.dataset.shaynCurrentVideoBound) return;
      b.dataset.shaynCurrentVideoBound='1';
      b.addEventListener('click',function(e){
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        var fn=window.__shaynVideoControlHandlers && window.__shaynVideoControlHandlers[id];
        if(typeof fn==='function') fn();
      },true);
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind,{once:true}); else bind();
  setTimeout(bind,500);
})();

(function(){
  function bind(){
    var mic=document.getElementById('micBtn');
    var video=document.getElementById('videoBtn');
    [mic,video].forEach(function(btn){
      if(!btn || btn.dataset.shaynStableBound) return;
      btn.dataset.shaynStableBound='1';
      ['pointerdown','touchstart'].forEach(function(type){btn.addEventListener(type,function(e){e.stopPropagation();},true);});
      btn.addEventListener('click',function(e){
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        if(btn===mic){ if(window.__shaynLiveVoiceToggle) window.__shaynLiveVoiceToggle(); }
        else { if(window.__shaynStartVideoCall) window.__shaynStartVideoCall(); }
      },true);
    });
    var drawer=document.getElementById('composerTools');
    if(drawer && !drawer.dataset.shaynDrawerBound){
      drawer.dataset.shaynDrawerBound='1';
      ['pointerdown','touchstart','click'].forEach(function(type){drawer.addEventListener(type,function(e){e.stopPropagation();},true);});
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind,{once:true}); else bind();
  setTimeout(bind,500);
})();

// v20261203-1412: isolate tool/call controls so taps never bubble into the window.
(function(){
  function isolate(){
    ['composerTools','.video-call__controls','.video-call__top'].forEach(function(sel){
      document.querySelectorAll(sel).forEach(function(el){
        if(el.dataset.shaynIsolated) return;
        el.dataset.shaynIsolated='1';
        ['pointerdown','pointerup','touchstart','touchend','click'].forEach(function(type){
          el.addEventListener(type,function(e){ e.stopPropagation(); },false);
        });
      });
    });
    document.querySelectorAll('.composer-tool,.video-control,.video-call__close,.video-call__swap').forEach(function(el){
      if(el.dataset.shaynControlIsolated) return;
      el.dataset.shaynControlIsolated='1';
      el.style.pointerEvents='auto';
      el.style.touchAction='manipulation';
      el.addEventListener('pointerdown',function(e){e.stopPropagation();},false);
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',isolate,{once:true}); else isolate();
  setTimeout(isolate,300);
})();



/* v20261203-plus-toggle: keep only the composer + icon state in sync with aria-expanded. */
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


