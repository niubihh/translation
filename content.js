(function () {
  'use strict';

  let floatingBtn = null;
  let translateBubble = null;

  function createFloatingButton() {
    if (floatingBtn) return;
    floatingBtn = document.createElement('div');
    floatingBtn.id = 'qutranslate-btn';
    floatingBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>';
    floatingBtn.title = 'QuQu Translate';
    document.body.appendChild(floatingBtn);
    floatingBtn.addEventListener('mousedown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      performTranslation();
    });
  }

  function createBubble() {
    if (translateBubble) translateBubble.remove();
    translateBubble = document.createElement('div');
    translateBubble.id = 'qutranslate-bubble';
    document.body.appendChild(translateBubble);
    return translateBubble;
  }

  function showLoading(bubble) {
    bubble.innerHTML = '<div class="qut-header"><span class="qut-title">QuQu Translate</span><button class="qut-close" id="qut-close-btn">&times;</button></div><div class="qut-body"><div class="qut-loading"><div class="qut-spinner"></div><span>Translating...</span></div></div>';
    bindCloseBtn(bubble);
  }

  function showResult(bubble, original, result, from, to, api) {
    var fromLabel = from === 'zh' ? 'Chinese' : 'English';
    var toLabel = to === 'zh' ? 'Chinese' : 'English';
    bubble.innerHTML = '<div class="qut-header"><span class="qut-title">QuQu Translate</span><span class="qut-api">' + api + '</span><button class="qut-close" id="qut-close-btn">&times;</button></div><div class="qut-body"><div class="qut-source">' + escapeHtml(original) + '</div><div class="qut-arrow">&darr; ' + fromLabel + ' &rarr; ' + toLabel + '</div><div class="qut-result">' + escapeHtml(result) + '</div></div><div class="qut-footer"><button class="qut-btn qut-btn-swap" title="Reverse translate">&hArr; Reverse</button><button class="qut-btn qut-btn-copy" title="Copy">&nbsp;Copy</button></div>';
    bindCloseBtn(bubble);
    bubble.querySelector('.qut-btn-copy').addEventListener('click', function () {
      navigator.clipboard.writeText(result).then(function () {
        var btn = bubble.querySelector('.qut-btn-copy');
        btn.textContent = 'Copied!';
        setTimeout(function () { btn.textContent = '\u2398 Copy'; }, 1500);
      });
    });
    bubble.querySelector('.qut-btn-swap').addEventListener('click', function () {
      performTranslation(result, to, from);
    });
  }

  function showError(bubble, error) {
    bubble.innerHTML = '<div class="qut-header"><span class="qut-title">QuQu Translate</span><button class="qut-close" id="qut-close-btn">&times;</button></div><div class="qut-body"><div class="qut-error">Error: ' + escapeHtml(error) + '</div></div>';
    bindCloseBtn(bubble);
  }

  function bindCloseBtn(bubble) {
    var closeBtn = bubble.querySelector('#qut-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () { bubble.remove(); translateBubble = null; });
    }
  }

  function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function detectLanguage(text) {
    return /[\u4e00-\u9fff\u3400-\u4dbf]/.test(text) ? 'zh' : 'en';
  }

  function clampToViewport(val, max) {
    return Math.max(10, Math.min(val, max - 40));
  }

  async function performTranslation(text, from, to) {
    var selectedText = text || window.getSelection().toString().trim();
    if (!selectedText) return;
    var lang = from || detectLanguage(selectedText);
    var fromLang = from || lang;
    var toLang = to || (lang === 'zh' ? 'en' : 'zh');
    var bubble = createBubble();

    var selection = window.getSelection();
    var top, left;
    if (selection.rangeCount > 0) {
      var range = selection.getRangeAt(0);
      var rect = range.getBoundingClientRect();
      top = rect.bottom + window.scrollY + 8;
      left = rect.left + window.scrollX;
    } else {
      top = window.scrollY + 20;
      left = window.scrollX + 20;
    }
    // Clamp to viewport
    if (left + 340 > window.innerWidth + window.scrollX) left = window.innerWidth + window.scrollX - 360;
    if (left < window.scrollX + 10) left = window.scrollX + 10;
    // If below viewport bottom, place above selection
    if (rect && rect.top > 300) {
      top = rect.top + window.scrollY - 320;
    }
    bubble.style.top = top + 'px';
    bubble.style.left = left + 'px';

    showLoading(bubble);
    chrome.runtime.sendMessage({ type: 'QUQU_TRANSLATE', text: selectedText, from: fromLang, to: toLang }, function (response) {
      if (chrome.runtime.lastError) { showError(bubble, 'Communication error, please refresh'); return; }
      if (response && response.error) showError(bubble, response.error);
      else if (response && response.result) showResult(bubble, selectedText, response.result, response.from, response.to, response.api);
    });
  }

  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg.type === 'QUQU_TRANSLATE_RESULT') {
      var bubble = createBubble();
      bubble.style.top = '20px'; bubble.style.right = '20px'; bubble.style.left = 'auto';
      showResult(bubble, msg.original, msg.translated, msg.from, msg.to, msg.api);
    }
    if (msg.type === 'QUQU_TRANSLATE_ERROR') {
      var bubble = createBubble();
      bubble.style.top = '20px'; bubble.style.right = '20px'; bubble.style.left = 'auto';
      showError(bubble, msg.error);
    }
  });

  document.addEventListener('mouseup', function (e) {
    if (e.target.closest('#qutranslate-btn') || e.target.closest('#qutranslate-bubble')) return;
    setTimeout(function () {
      var selection = window.getSelection();
      var text = selection.toString().trim();
      if (text && text.length > 0) {
        createFloatingButton();
        var range = selection.getRangeAt(0);
        var rect = range.getBoundingClientRect();
        // Position button at the end of the first line of selection
        var btnTop = rect.top + window.scrollY - 4;
        var btnLeft = rect.right + window.scrollX + 6;
        // Clamp to viewport
        var viewRight = window.scrollX + window.innerWidth;
        var viewBottom = window.scrollY + window.innerHeight;
        if (btnLeft + 40 > viewRight) btnLeft = viewRight - 50;
        if (btnLeft < window.scrollX + 4) btnLeft = window.scrollX + 4;
        if (btnTop + 40 > viewBottom) btnTop = viewBottom - 50;
        if (btnTop < window.scrollY + 4) btnTop = window.scrollY + 4;
        floatingBtn.style.top = btnTop + 'px';
        floatingBtn.style.left = btnLeft + 'px';
        floatingBtn.style.display = 'flex';
      } else {
        if (floatingBtn) floatingBtn.style.display = 'none';
      }
    }, 10);
  });

  document.addEventListener('mousedown', function (e) {
    if (floatingBtn && !e.target.closest('#qutranslate-btn') && !e.target.closest('#qutranslate-bubble')) {
      floatingBtn.style.display = 'none';
    }
  });
})();