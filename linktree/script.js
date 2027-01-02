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

  /* 연락처 행: 모바일에서는 mailto:/tel: 그대로 열고, PC에서는 클릭 시 주소·번호를 복사 */
  var isMobileDevice = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches);

  if (!isMobileDevice) {
    document.documentElement.classList.add('is-desktop');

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
