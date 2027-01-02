/* AI 커넥터 김수영 — 공식 링크 모음 : 공유 / 링크 복사 */
(function () {
  'use strict';

  var PAGE_URL = 'https://suyoung798-design.github.io/suyoung-apps/linktree/';
  var SHARE_TITLE = 'AI 커넥터 김수영 | 공식 링크 모음';
  var SHARE_TEXT = 'AI로 사람과 일을 연결하는 AI 전문 강사 김수영의 공식 링크 모음';
  var TOAST_MS = 2200;

  var toast = document.getElementById('toast');
  var toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, TOAST_MS);
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      area.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch (err) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function copyPageLink() {
    return copyText(PAGE_URL).then(function (ok) {
      showToast(ok ? '링크를 복사했습니다' : '복사하지 못했습니다. 주소창의 주소를 복사해 주세요');
      return ok;
    });
  }

  /* 연락처 행
     - 모바일(모바일 UA + pointer: coarse): 이메일은 mailto:, 전화는 tel: 그대로 열기
     - PC(마우스·트랙패드가 있는 터치 노트북 포함): 이메일은 Gmail 새 메일 창을 새 탭으로 열고,
       전화는 클릭 시 번호를 복사 */
  function mediaMatches(query) {
    return !!(window.matchMedia && window.matchMedia(query).matches);
  }
  var isMobileDevice = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) &&
    mediaMatches('(pointer: coarse)');

  if (!isMobileDevice) {
    document.documentElement.classList.add('is-desktop');

    /* PC 이메일: mailto: 대신 Gmail 웹 새 메일 창을 새 탭으로 연다 (팝업 차단에 걸리지 않도록 href 직접 설정) */
    var gmailLinks = document.querySelectorAll('[data-gmail-compose]');
    Array.prototype.forEach.call(gmailLinks, function (link) {
      var composeUrl = link.getAttribute('data-gmail-compose');
      if (!composeUrl) return;
      link.setAttribute('href', composeUrl);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.setAttribute('title', '클릭하면 Gmail 새 메일 창이 열립니다');
      link.setAttribute('aria-label', '강의 문의 · 이메일 suyoung798@gmail.com — 클릭하면 Gmail 새 메일 창이 열립니다');

      var hint = link.querySelector('.link-copy-hint');
      if (hint) {
        hint.classList.add('link-copy-hint--gmail');
        hint.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M7 17 17 7"/><path d="M9 7h8v8"/></svg><span>Gmail</span>';
      }
    });

    /* PC 전화: 클릭 시 번호 복사 + 토스트 */
    var contactLinks = document.querySelectorAll('[data-copy-text]');
    Array.prototype.forEach.call(contactLinks, function (link) {
      var title = link.getAttribute('data-copy-title');
      if (title) link.setAttribute('title', title);

      link.addEventListener('click', function (e) {
        e.preventDefault();
        var value = link.getAttribute('data-copy-text') || '';
        var message = link.getAttribute('data-copy-toast') || '복사했습니다';
        copyText(value).then(function (ok) {
          showToast(ok ? message : '복사하지 못했습니다. ' + value);
        });
      });
    });
  }

  var copyButtons = document.querySelectorAll('[data-copy-link]');
  Array.prototype.forEach.call(copyButtons, function (button) {
    button.addEventListener('click', function () {
      copyPageLink();
    });
  });

  var shareButtons = document.querySelectorAll('[data-share]');
  Array.prototype.forEach.call(shareButtons, function (button) {
    button.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: PAGE_URL }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copyPageLink();
        });
        return;
      }
      copyPageLink();
    });
  });
})();
