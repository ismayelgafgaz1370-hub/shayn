/* Shayn self-video floating window: reliable drag + resize for touch and mouse. */
(function () {
  'use strict';

  function init() {
    var box = document.getElementById('selfVideoBox');
    var stage = document.querySelector('#videoCall .video-call__stage');
    if (!box || !stage || box.dataset.selfWindowBound) return;
    box.dataset.selfWindowBound = '1';

    var handle = document.createElement('div');
    handle.className = 'self-video-resize-handle';
    handle.setAttribute('aria-label', 'تغییر اندازه تصویر من');
    handle.setAttribute('role', 'button');
    box.appendChild(handle);

    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

    function placeInitial() {
      var sw = stage.clientWidth, sh = stage.clientHeight;
      if (!sw || !sh) return;
      var w = clamp(Math.min(150, Math.max(110, sw * 0.32)), 100, Math.max(100, sw - 20));
      var h = clamp(Math.round(w * 1.33), 90, Math.max(90, sh - 20));
      box.style.setProperty('width', w + 'px', 'important');
      box.style.setProperty('height', h + 'px', 'important');
      box.style.setProperty('left', Math.max(10, sw - w - 14) + 'px', 'important');
      box.style.setProperty('top', Math.max(10, sh - h - 92) + 'px', 'important');
      box.style.setProperty('right', 'auto', 'important');
      box.style.setProperty('bottom', 'auto', 'important');
      box.style.setProperty('transform', 'none', 'important');
    }

    function keepInBounds() {
      var sw = stage.clientWidth, sh = stage.clientHeight;
      var bw = box.offsetWidth, bh = box.offsetHeight;
      if (!sw || !sh || !bw || !bh) return;
      box.style.setProperty('left', clamp(box.offsetLeft, 0, Math.max(0, sw - bw)) + 'px', 'important');
      box.style.setProperty('top', clamp(box.offsetTop, 0, Math.max(0, sh - bh)) + 'px', 'important');
      box.style.setProperty('right', 'auto', 'important');
      box.style.setProperty('bottom', 'auto', 'important');
      box.style.setProperty('transform', 'none', 'important');
    }

    var initialized = false;
    function ensurePosition() {
      if (!initialized || !box.style.width || !box.style.height) {
        placeInitial();
        initialized = true;
      }
      keepInBounds();
    }

    var mode = null;
    var activePointerId = null;
    var startX = 0, startY = 0, startL = 0, startT = 0, startW = 0, startH = 0;

    function startPointer(e, type) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      ensurePosition();
      mode = type;
      activePointerId = e.pointerId;
      startX = e.clientX; startY = e.clientY;
      startL = box.offsetLeft; startT = box.offsetTop;
      startW = box.offsetWidth; startH = box.offsetHeight;
      box.classList.add('is-dragging');
      try { box.setPointerCapture(e.pointerId); } catch (_) {}
    }

    function movePointer(e) {
      if (!mode || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      e.preventDefault();
      e.stopPropagation();
      var dx = e.clientX - startX, dy = e.clientY - startY;
      var sw = stage.clientWidth, sh = stage.clientHeight;

      if (mode === 'drag') {
        box.style.setProperty('left', clamp(startL + dx, 0, Math.max(0, sw - box.offsetWidth)) + 'px', 'important');
        box.style.setProperty('top', clamp(startT + dy, 0, Math.max(0, sh - box.offsetHeight)) + 'px', 'important');
      } else {
        var minW = 90, minH = 80;
        var maxW = Math.max(minW, sw - startL);
        var maxH = Math.max(minH, sh - startT);
        box.style.setProperty('width', clamp(startW + dx, minW, maxW) + 'px', 'important');
        box.style.setProperty('height', clamp(startH + dy, minH, maxH) + 'px', 'important');
      }
    }

    function endPointer(e) {
      if (!mode || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      e.preventDefault();
      e.stopPropagation();
      mode = null;
      activePointerId = null;
      box.classList.remove('is-dragging');
      try { box.releasePointerCapture(e.pointerId); } catch (_) {}
      keepInBounds();
    }

    /* Drag the window itself. The video/canvas cannot steal the gesture because
       both elements are pointer-events:none in CSS and the box captures the pointer. */
    box.addEventListener('pointerdown', function (e) {
      if (e.target === handle || handle.contains(e.target)) return;
      startPointer(e, 'drag');
    }, true);

    handle.addEventListener('pointerdown', function (e) {
      startPointer(e, 'resize');
    }, true);

    document.addEventListener('pointermove', movePointer, true);
    document.addEventListener('pointerup', endPointer, true);
    document.addEventListener('pointercancel', endPointer, true);

    /* Direct touch fallback for Android browsers/WebViews that do not keep
       pointer capture reliably while a video call is active. */
    var touchMode = null, touchId = null;
    var touchStartX = 0, touchStartY = 0, touchStartL = 0, touchStartT = 0, touchStartW = 0, touchStartH = 0;

    function findTouch(e) {
      if (!e.changedTouches) return null;
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (touchId === null || e.changedTouches[i].identifier === touchId) return e.changedTouches[i];
      }
      return null;
    }

    box.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches[0];
      if (!t) return;
      if (e.target === handle || handle.contains(e.target)) {
        touchMode = 'resize';
      } else {
        touchMode = 'drag';
      }
      ensurePosition();
      touchId = t.identifier;
      touchStartX = t.clientX; touchStartY = t.clientY;
      touchStartL = box.offsetLeft; touchStartT = box.offsetTop;
      touchStartW = box.offsetWidth; touchStartH = box.offsetHeight;
      box.classList.add('is-dragging');
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false, capture: true });

    box.addEventListener('touchmove', function (e) {
      if (!touchMode) return;
      var t = findTouch(e);
      if (!t) return;
      var dx = t.clientX - touchStartX, dy = t.clientY - touchStartY;
      var sw = stage.clientWidth, sh = stage.clientHeight;

      if (touchMode === 'drag') {
        box.style.setProperty('left', clamp(touchStartL + dx, 0, Math.max(0, sw - box.offsetWidth)) + 'px', 'important');
        box.style.setProperty('top', clamp(touchStartT + dy, 0, Math.max(0, sh - box.offsetHeight)) + 'px', 'important');
      } else {
        var minW = 90, minH = 80;
        box.style.setProperty('width', clamp(touchStartW + dx, minW, Math.max(minW, sw - touchStartL)) + 'px', 'important');
        box.style.setProperty('height', clamp(touchStartH + dy, minH, Math.max(minH, sh - touchStartT)) + 'px', 'important');
      }
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false, capture: true });

    function endTouch(e) {
      if (!touchMode) return;
      var t = findTouch(e);
      if (t || !e.changedTouches || e.type === 'touchcancel') {
        touchMode = null;
        touchId = null;
        box.classList.remove('is-dragging');
        keepInBounds();
        e.preventDefault();
        e.stopPropagation();
      }
    }

    box.addEventListener('touchend', endTouch, { passive: false, capture: true });
    box.addEventListener('touchcancel', endTouch, { passive: false, capture: true });

    window.addEventListener('resize', keepInBounds);
    setTimeout(ensurePosition, 0);
    setTimeout(ensurePosition, 300);
    setTimeout(ensurePosition, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else init();
  setTimeout(init, 500);
  setTimeout(init, 1500);
})();