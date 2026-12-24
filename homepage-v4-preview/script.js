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

  // Marquees: 현장 사진 · 수강생 후기 — 자동 무한 흐름을 터치·포커스 중에는 멈춤
  // (마우스 오버 일시정지는 CSS :hover / :focus-within에서 처리)
  function setupMarquee(root) {
    var viewport = root.querySelector('.marquee-viewport');
    if (!viewport) return;
    var paused = false;
    function pause() {
      if (paused) return;
      paused = true;
      viewport.classList.add('is-paused');
    }
    function resume() {
      if (!paused) return;
      paused = false;
      viewport.classList.remove('is-paused');
    }
    viewport.addEventListener('touchstart', pause, { passive: true });
    viewport.addEventListener('touchend', resume, { passive: true });
    viewport.addEventListener('touchcancel', resume, { passive: true });
    viewport.addEventListener('focusin', pause);
    viewport.addEventListener('focusout', resume);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-marquee]'), setupMarquee);
})();
