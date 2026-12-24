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

  // iOS Safari에서도 카드·버튼의 :active 눌림 반응이 동작하도록 빈 터치 리스너 하나 등록
  document.addEventListener('touchstart', function () {}, { passive: true });

  // 스크롤 등장 (v4.5) — JS + IntersectionObserver가 있고, 모션 줄이기를 원하지 않을 때만
  // 잠시 숨김 상태(.reveal)를 썼다가 등장 후 클래스를 걷어 내 호버·탭 반응과 충돌하지 않게 함
  function setupReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var selector = '.section-head, .about-identity, .award-card, .certs, .strengths, .program-card, .book, .field-card, .lecture-list, .qual-card, .qual-foot, .contact-box';
    var targets = Array.prototype.slice.call(document.querySelectorAll(selector));
    if (!targets.length) return;
    var stagger = { '.program-card': 70, '.book': 55, '.field-card': 80, '.qual-card': 110 };

    targets.forEach(function (el) {
      Object.keys(stagger).forEach(function (sel) {
        if (el.matches(sel)) {
          var idx = Array.prototype.indexOf.call(el.parentElement.children, el);
          var delay = Math.min(idx * stagger[sel], 300);
          if (delay > 0) el.style.setProperty('--reveal-delay', delay + 'ms');
        }
      });
      el.classList.add('reveal');
    });
    document.documentElement.classList.add('reveal-ready');

    function finish(el) {
      el.classList.remove('reveal', 'is-visible');
      el.style.removeProperty('--reveal-delay');
    }

    var io;
    try {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          io.unobserve(el);
          el.classList.add('is-visible');
          var done = false;
          var onEnd = function (e) {
            if (e.target !== el || e.propertyName !== 'opacity' || done) return;
            done = true;
            el.removeEventListener('transitionend', onEnd);
            finish(el);
          };
          el.addEventListener('transitionend', onEnd);
          setTimeout(function () {
            if (done) return;
            done = true;
            el.removeEventListener('transitionend', onEnd);
            finish(el);
          }, 1400);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    } catch (err) {
      // 관측을 만들지 못하면 숨김 상태를 바로 풀어 내용이 그대로 보이게 함
      targets.forEach(finish);
      document.documentElement.classList.remove('reveal-ready');
      return;
    }
    targets.forEach(function (el) { io.observe(el); });
  }
  setupReveal();
})();
