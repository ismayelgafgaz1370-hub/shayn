/* Shayn self-video floating window: drag + resize, touch and mouse. */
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
      var w = Math.min(150, Math.max(110, sw * 0.32));
      var h = Math.round(w * 1.33);
      w = clamp(w, 100, Math.max(100, sw - 20));
      h = clamp(h, 90, Math.max(90, sh - 20));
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
    }

    var initialized = false;
    function ensurePosition() {
      if (!initialized || !box.style.width || !box.style.height) {
        placeInitial();
        initialized = true;
      }
      keepInBounds();
    }

    var mode = null, startX = 0, startY = 0, startL = 0, startT = 0, startW = 0, startH = 0;

    function startPointer(e, type) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      ensurePosition();
      mode = type;
      startX = e.clientX; startY = e.clientY;
      startL = box.offsetLeft; startT = box.offsetTop;
      startW = box.offsetWidth; startH = box.offsetHeight;
      box.classList.add('is-dragging');
      try { box.setPointerCapture(e.pointerId); } catch (_) {}
    }

    function movePointer(e) {
      if (!mode) return;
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
        var w = clamp(startW + dx, minW, maxW);
        var h = clamp(startH + dy, minH, maxH);
        box.style.setProperty('width', w + 'px', 'important');
        box.style.setProperty('height', h + 'px', 'important');
      }
    }

    function endPointer(e) {
      if (!mode) return;
      e.preventDefault();
      e.stopPropagation();
      mode = null;
      box.classList.remove('is-dragging');
      try { box.releasePointerCapture(e.pointerId); } catch (_) {}
      keepInBounds();
    }

    box.addEventListener('pointerdown', function (e) {
      if (e.target === handle || handle.contains(e.target)) return;
      startPointer(e, 'drag');
    }, true);

    /* Mobile fallback: handle touch directly so the self-video moves smoothly even when
       the browser/video element captures pointer gestures. */
    var touchMode = false, touchStartX = 0, touchStartY = 0, touchStartL = 0, touchStartT = 0;
    box.addEventListener('touchstart', function (e) {
      if (!e.touches || !e.touches[0] || e.target === handle || handle.contains(e.target)) return;
      var t = e.touches[0];
      ensurePosition();
      touchMode = true;
      touchStartX = t.clientX; touchStartY = t.clientY;
      touchStartL = box.offsetLeft; touchStartT = box.offsetTop;
      box.classList.add('is-dragging');
      e.preventDefault();
      e.stopPropagation();
    }, {passive:false, capture:true});
    box.addEventListener('touchmove', function (e) {
      if (!touchMode || !e.touches || !e.touches[0]) return;
      var t = e.touches[0], sw = stage.clientWidth, sh = stage.clientHeight;
      box.style.setProperty('left', clamp(touchStartL + t.clientX - touchStartX, 0, Math.max(0, sw - box.offsetWidth)) + 'px', 'important');
      box.style.setProperty('top', clamp(touchStartT + t.clientY - touchStartY, 0, Math.max(0, sh - box.offsetHeight)) + 'px', 'important');
      e.preventDefault();
      e.stopPropagation();
    }, {passive:false, capture:true});
    function endTouch(e) {
      if (!touchMode) return;
      touchMode = false;
      box.classList.remove('is-dragging');
      keepInBounds();
      if (e) { e.preventDefault(); e.stopPropagation(); }
    }
    box.addEventListener('touchend', endTouch, {passive:false, capture:true});
    box.addEventListener('touchcancel', endTouch, {passive:false, capture:true});

    handle.addEventListener('pointerdown', function (e) {
      startPointer(e, 'resize');
    }, true);

    /* Track movement on the document as well as the box so dragging continues
       even when the pointer leaves the video element or the box. */
    document.addEventListener('pointermove', movePointer, true);
    document.addEventListener('pointerup', endPointer, true);
    document.addEventListener('pointercancel', endPointer, true);

    window.addEventListener('resize', keepInBounds);
    var observer = new MutationObserver(function () {
      if (!document.getElementById('videoCall')?.hidden) setTimeout(ensurePosition, 0);
    });
    observer.observe(box, { attributes: true, attributeFilter: ['class', 'style'] });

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
