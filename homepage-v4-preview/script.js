(function () {
  'use strict';

  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');

  // Header shadow on scroll
  function onScroll() {
    if (window.scrollY > 8) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile menu toggle
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }

  toggle.addEventListener('click', function () {
    setMenu(!nav.classList.contains('is-open'));
  });

  // Close menu after choosing a link
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });

  // Close menu with Escape / on resize to desktop
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.addEventListener('resize', function () {
    if (window.innerWidth > 960 && nav.classList.contains('is-open')) setMenu(false);
  });

  // FAQ: keep only one item open at a time (accordion feel, still native <details>)
  var faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(function (item) {
    item.addEventListener('toggle', function () {
      if (item.open) {
        faqItems.forEach(function (other) {
          if (other !== item) other.open = false;
        });
      }
    });
  });

  // Carousels: 현장 사진 · 수강생 후기 (native scroll-snap + arrows + counter)
  function setupCarousel(root) {
    var viewport = root.querySelector('[data-viewport]');
    var track = root.querySelector('[data-track]');
    if (!viewport || !track) return;
    var slides = Array.prototype.slice.call(root.querySelectorAll('.carousel-slide'));
    var prev = root.querySelector('[data-prev]');
    var next = root.querySelector('[data-next]');
    var curEl = root.querySelector('[data-current]');
    var barEl = root.querySelector('[data-bar]');
    if (!slides.length) return;
    var total = slides.length;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function gapPx() {
      var cs = window.getComputedStyle(track);
      var g = parseFloat(cs.columnGap || cs.gap || '0');
      return isNaN(g) ? 0 : g;
    }
    function metrics() {
      var w0 = slides[0].getBoundingClientRect().width;
      var gap = gapPx();
      var step = w0 + gap;
      var max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      var visible = step > 0 ? Math.floor((viewport.clientWidth + gap + 1) / step) : 1;
      visible = Math.max(1, Math.min(total, visible));
      return { step: step, max: max, visible: visible };
    }
    function currentIndex(m) {
      if (m.max <= 1) return 0;
      var i = Math.round(viewport.scrollLeft / m.step);
      return Math.max(0, Math.min(total - 1, i));
    }
    function render() {
      var m = metrics();
      var i = currentIndex(m);
      var end = Math.min(total, i + m.visible);
      curEl.textContent = m.visible > 1 ? (i + 1) + '\u2013' + end : String(i + 1);
      var frac = m.max <= 1 ? 1 : (viewport.scrollLeft + viewport.clientWidth) / viewport.scrollWidth;
      barEl.style.width = Math.max(4, Math.min(100, frac * 100)) + '%';
      prev.disabled = viewport.scrollLeft <= 1;
      next.disabled = viewport.scrollLeft >= m.max - 1;
      root.classList.toggle('is-static', m.max <= 1);
    }
    function scrollToIndex(idx) {
      var m = metrics();
      var target = Math.max(0, Math.min(m.max, idx * m.step));
      viewport.scrollTo({ left: target, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    prev.addEventListener('click', function () { scrollToIndex(currentIndex(metrics()) - 1); });
    next.addEventListener('click', function () { scrollToIndex(currentIndex(metrics()) + 1); });
    viewport.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); scrollToIndex(currentIndex(metrics()) - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); scrollToIndex(currentIndex(metrics()) + 1); }
    });
    var raf = 0;
    viewport.addEventListener('scroll', function () {
      if (raf) return;
      raf = window.requestAnimationFrame(function () { raf = 0; render(); });
    }, { passive: true });
    window.addEventListener('resize', render);

    // Mouse drag (touch swipe and trackpad horizontal scroll are native)
    var dragging = false, startX = 0, startLeft = 0, moved = false;
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startLeft = viewport.scrollLeft;
      viewport.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      viewport.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove('is-dragging');
      if (moved) {
        var m = metrics();
        var i = Math.max(0, Math.min(total - 1, Math.round(viewport.scrollLeft / m.step)));
        scrollToIndex(i);
      }
      render();
    });
    viewport.addEventListener('dragstart', function (e) { e.preventDefault(); });

    render();
    window.addEventListener('load', render);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-carousel]'), setupCarousel);
})();
