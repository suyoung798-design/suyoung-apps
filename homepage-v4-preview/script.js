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

  // Marquees: 현장 사진 · 수강생 후기 — 자동 무한 흐름을 손으로 멈추고 다시 이어 가기
  // PC: 마우스 오버(:hover) · 키보드 포커스(:focus-visible) 동안 CSS로 일시정지
  // 터치: 한 번 탭하면 .is-paused로 멈추고, 다시 탭하거나 바깥을 탭하면 다시 흐름
  // (탭으로 생기는 포커스는 :focus-visible에 걸리지 않아 두 번째 탭에서 바로 재생된다)
  var marqueeViewports = Array.prototype.slice.call(document.querySelectorAll('[data-marquee] .marquee-viewport'));
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DRAG_THRESHOLD = 12;

  function setMarqueePaused(viewport, paused) {
    viewport.classList.toggle('is-paused', paused);
  }

  function setupMarquee(viewport) {
    var start = null;
    var dragged = false;

    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      start = { x: e.clientX, y: e.clientY };
      dragged = false;
    }, { passive: true });

    viewport.addEventListener('pointermove', function (e) {
      if (!start) return;
      if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > DRAG_THRESHOLD) dragged = true;
    }, { passive: true });

    viewport.addEventListener('pointercancel', function () { start = null; }, { passive: true });

    viewport.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse' || !start) return;
      var wasDrag = dragged;
      start = null;
      // 스크롤 중 스쳤거나 좌우로 끈 경우에는 멈춤을 바꾸지 않는다
      if (wasDrag || reduceMotion) return;
      setMarqueePaused(viewport, !viewport.classList.contains('is-paused'));
    });
  }

  marqueeViewports.forEach(setupMarquee);

  // 멈춰 있는 마퀴 바깥을 탭하면 다시 천천히 흐르게 함
  document.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'mouse') return;
    marqueeViewports.forEach(function (viewport) {
      if (viewport.classList.contains('is-paused') && !viewport.contains(e.target)) {
        setMarqueePaused(viewport, false);
      }
    });
  }, true);
})();
