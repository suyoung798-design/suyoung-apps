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

  // Marquees: 현장 사진 · 수강생 후기 — 실제 가로 스크롤(scrollLeft) 기반 자동 무한 흐름 + 손으로 밀고 당기기
  //  · 평소에는 requestAnimationFrame으로 scrollLeft를 아주 조금씩 움직여 천천히 흐르고,
  //    같은 트랙 두 벌의 절반 지점에서 이어 감겨 끊김 없는 무한 루프가 된다.
  //  · 손가락 터치(pointerdown) · 마우스 드래그 · 가로 휠 · 호버 · 키보드 포커스 중에는 즉시 멈추고
  //    사용자가 원하는 위치로 좌우로 자유롭게 밀고 당길 수 있다.
  //  · 드래그/터치/휠이 끝나면 약 1.6초 뒤 현재 위치에서 다시 천천히 자동 흐름 재개
  //  · prefers-reduced-motion: 자동 흐름 없이 수동 스와이프·드래그만 동작
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var RESUME_DELAY = 1600;
  var DRAG_THRESHOLD = 5;
  var marqueeList = [];
  var marqueeByViewport = typeof WeakMap === 'function' ? new WeakMap() : null;
  var lastPointerAt = 0;

  document.addEventListener('pointerdown', function () { lastPointerAt = performance.now(); }, true);

  function wrapMarqueePos(pos, half) {
    if (!(half > 0)) return pos;
    pos = pos % half;
    if (pos < 0) pos += half;
    return pos;
  }

  function setupMarquee(marquee) {
    var viewport = marquee.querySelector('.marquee-viewport');
    var scroller = marquee.querySelector('.marquee-scroller');
    if (!viewport || !scroller) return;

    var styles = window.getComputedStyle(marquee);
    var duration = parseFloat(styles.getPropertyValue('--marquee-duration')) || 95;
    var dir = parseFloat(styles.getPropertyValue('--marquee-dir')) || 1;

    var m = {
      marquee: marquee,
      viewport: viewport,
      scroller: scroller,
      dir: dir,
      duration: duration,
      half: 0,
      pos: 0,
      lastSet: -1,
      pointerId: null,
      dragging: false,
      moved: false,
      startX: 0,
      startY: 0,
      startScroll: 0,
      hovering: false,
      hoverAfterDrag: false,
      focusVisible: false,
      cooldownUntil: 0,
      inited: false,
      visible: true
    };
    marqueeList.push(m);
    if (marqueeByViewport) marqueeByViewport.set(viewport, m);

    function scheduleResume() {
      m.cooldownUntil = performance.now() + RESUME_DELAY;
    }

    function measure() {
      var clone = scroller.querySelector('.marquee-clone');
      var hasClone = !!(clone && clone.getClientRects().length && window.getComputedStyle(clone).display !== 'none');
      if (!hasClone) {
        // 모션 줄이기 등으로 복제본을 숨긴 경우: 한 벌만 스크롤(끝에서 멈춤), 자동 흐름 없음
        m.half = 0;
        m.pos = Math.min(viewport.scrollLeft, Math.max(0, viewport.scrollWidth - viewport.clientWidth));
        m.lastSet = m.pos;
        return;
      }
      var width = scroller.getBoundingClientRect().width;
      var half = width / 2;
      if (!(half > 0)) return;
      var prevHalf = m.half;
      m.half = half;
      if (!m.inited) {
        m.inited = true;
        m.pos = m.dir < 0 ? half : 0;
      } else {
        m.pos = prevHalf > 0 ? wrapMarqueePos((m.pos / prevHalf) * half, half) : 0;
      }
      m.viewport.scrollLeft = m.pos;
      m.lastSet = m.pos;
    }
    m.measure = measure;

    // ── 포인터(터치·마우스·펜) 드래그: 누르는 즉시 멈추고 좌우로 자유롭게 밀고 당김 ──
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (m.pointerId !== null) return;
      m.pointerId = e.pointerId;
      m.dragging = true;
      m.moved = false;
      m.startX = e.clientX;
      m.startY = e.clientY;
      m.startScroll = viewport.scrollLeft;
      m.pos = viewport.scrollLeft;
      m.hoverAfterDrag = false;
      scheduleResume();
      try { viewport.setPointerCapture(e.pointerId); } catch (err) {}
    });

    viewport.addEventListener('pointermove', function (e) {
      if (m.pointerId !== e.pointerId) return;
      if (viewport.scrollWidth <= viewport.clientWidth) return;
      var dx = e.clientX - m.startX;
      var dy = e.clientY - m.startY;
      if (!m.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        if (Math.abs(dy) > Math.abs(dx)) return; // 세로 스크롤 의도는 브라우저에 그대로 맡김
        m.moved = true;
        viewport.classList.add('is-dragging');
      }
      var desired = m.startScroll - dx;
      if (m.half > 0) {
        while (desired < 0) { desired += m.half; m.startScroll += m.half; }
        while (desired >= m.half) { desired -= m.half; m.startScroll -= m.half; }
      } else {
        var max = viewport.scrollWidth - viewport.clientWidth;
        desired = Math.max(0, Math.min(max, desired));
      }
      m.pos = desired;
      m.lastSet = desired;
      viewport.scrollLeft = desired;
      scheduleResume();
    });

    function endPointer(e) {
      if (m.pointerId === null || e.pointerId !== m.pointerId) return;
      var wasMoved = m.moved;
      m.pointerId = null;
      m.dragging = false;
      m.moved = false;
      viewport.classList.remove('is-dragging');
      m.pos = viewport.scrollLeft;
      m.lastSet = m.pos;
      scheduleResume();
      // 마우스로 끈 뒤에는 포인터가 위에 남아 있어도 잠시 후 다시 흐르게 함
      if (e.pointerType === 'mouse' && wasMoved) m.hoverAfterDrag = true;
    }
    viewport.addEventListener('pointerup', endPointer);
    viewport.addEventListener('pointercancel', endPointer);

    // ── 마우스 호버: 올려 둔 동안 멈춤, 벗어나면 다시 흐름 ──
    viewport.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return;
      m.hovering = true;
    });
    viewport.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') return;
      m.hovering = false;
      m.hoverAfterDrag = false;
    });

    // ── 가로 휠(트랙패드 가로 스와이프 등): 브라우저 기본 가로 스크롤을 살리고 자동 흐름만 잠시 멈춤 ──
    viewport.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      scheduleResume();
    }, { passive: true });

    // ── 키보드 포커스(:focus-visible) 동안 멈춤 — 화살표·휠로 자유롭게 넘겨 볼 수 있음 ──
    viewport.addEventListener('focus', function () {
      // 포인터로 누른 직후 생긴 포커스는 멈춤 사유로 보지 않음
      if (performance.now() - lastPointerAt < 800) { m.focusVisible = false; return; }
      try { m.focusVisible = viewport.matches(':focus-visible'); }
      catch (err) { m.focusVisible = true; }
    });
    viewport.addEventListener('blur', function () { m.focusVisible = false; });

    measure();
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-marquee]')).forEach(setupMarquee);

  function measureAllMarquees() {
    marqueeList.forEach(function (m) { if (m.measure) m.measure(); });
  }
  window.addEventListener('load', measureAllMarquees);
  window.addEventListener('resize', measureAllMarquees);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measureAllMarquees).catch(function () {});
  }
  if ('ResizeObserver' in window) {
    var marqueeResizeObs = new ResizeObserver(function () { measureAllMarquees(); });
    marqueeList.forEach(function (m) { marqueeResizeObs.observe(m.scroller); });
  }

  // 화면 밖에 있는 마퀴는 자동 흐름을 잠시 쉬게 함
  if ('IntersectionObserver' in window && marqueeByViewport) {
    var marqueeVisibilityObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var m = marqueeByViewport.get(entry.target);
        if (m) m.visible = entry.isIntersecting;
      });
    }, { rootMargin: '120px 0px' });
    marqueeList.forEach(function (m) { marqueeVisibilityObs.observe(m.viewport); });
  }

  // ── 자동 흐름 루프 ──
  var marqueeLastFrame = 0;
  function marqueeTick(now) {
    var dt = marqueeLastFrame ? Math.min((now - marqueeLastFrame) / 1000, 0.08) : 0;
    marqueeLastFrame = now;
    marqueeList.forEach(function (m) {
      if (!m.inited || m.half <= 0 || !m.visible) return;
      var actual = m.viewport.scrollLeft;
      if (m.dragging) { m.pos = actual; m.lastSet = actual; return; }
      // 트랙패드·키보드 등 사용자 스크롤로 위치가 바뀌면 그 위치에서 이어 가도록 동기화
      if (Math.abs(actual - m.lastSet) > 1.5) { m.pos = actual; }
      var paused = reduceMotion || m.focusVisible || (m.hovering && !m.hoverAfterDrag) || now < m.cooldownUntil;
      if (paused) { m.pos = actual; m.lastSet = actual; return; }
      var speed = m.half / m.duration; // px/s — 한 바퀴(절반 폭)를 duration 동안 천천히
      var next = wrapMarqueePos(m.pos + m.dir * speed * dt, m.half);
      m.pos = next;
      m.lastSet = next;
      m.viewport.scrollLeft = next;
    });
    window.requestAnimationFrame(marqueeTick);
  }
  if (marqueeList.length) window.requestAnimationFrame(marqueeTick);

  // 최근 강의 기록 — 더 보기 (16건) 펼치기 / 접기
  var lectureLog = document.getElementById('lecture-log');
  var lecturePanel = document.getElementById('lecture-more-panel');
  var lectureToggle = document.getElementById('lecture-toggle');
  if (lectureLog && lecturePanel && lectureToggle) {
    var lectureToggleText = lectureToggle.querySelector('.lecture-toggle-text');
    var setLectureExpanded = function (open) {
      lecturePanel.classList.toggle('is-collapsed', !open);
      lectureLog.classList.toggle('is-expanded', open);
      if ('inert' in lecturePanel) lecturePanel.inert = !open;
      lectureToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (lectureToggleText) lectureToggleText.textContent = open ? '접기' : '더 보기 (16건)';
    };
    setLectureExpanded(false);
    lectureToggle.hidden = false;
    lectureToggle.addEventListener('click', function () {
      var willOpen = lecturePanel.classList.contains('is-collapsed');
      setLectureExpanded(willOpen);
      var target = willOpen ? lecturePanel.querySelector('.lecture-row') : lectureToggle;
      if (target) {
        window.setTimeout(function () {
          target.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: willOpen ? 'start' : 'center'
          });
        }, willOpen ? 80 : 60);
      }
    });
  }

  // iOS Safari에서도 카드·버튼의 :active 눌림 반응이 동작하도록 빈 터치 리스너 하나 등록
  document.addEventListener('touchstart', function () {}, { passive: true });

  // 스크롤 등장 (v4.5) — JS + IntersectionObserver가 있고, 모션 줄이기를 원하지 않을 때만
  // 잠시 숨김 상태(.reveal)를 썼다가 등장 후 클래스를 걷어 내 호버·탭 반응과 충돌하지 않게 함
  function setupReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var selector = '.section-head, .about-identity, .award-card, .certs, .strengths, .program-card, .book, .field-card, .lecture-list-main, .qual-card, .qual-foot, .contact-box';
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
