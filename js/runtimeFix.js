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
