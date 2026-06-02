document.addEventListener('DOMContentLoaded', () => {
  const inputText = document.getElementById('input-text');
  const btnTranslate = document.getElementById('btn-translate');
  const btnSwap = document.getElementById('btn-swap');
  const btnCopy = document.getElementById('btn-copy');
  const btnClear = document.getElementById('btn-clear');
  const btnSettings = document.getElementById('btn-settings');
  const btnSaveBaidu = document.getElementById('btn-save-baidu');
  const baiduAppId = document.getElementById('baidu-appid');
  const baiduApiKey = document.getElementById('baidu-apikey');
  const fromLang = document.getElementById('from-lang');
  const toLang = document.getElementById('to-lang');
  const resultArea = document.getElementById('result-area');
  const resultApi = document.getElementById('result-api');
  const resultText = document.getElementById('result-text');
  const searchInput = document.getElementById('search-input');
  const historyList = document.getElementById('history-list');
  const apiList = document.getElementById('api-list');

  const API_NAMES = { mymemory: 'MyMemory', baidu: 'Baidu Translate' };

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
  });

  btnSettings.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelector('[data-tab="settings"]').classList.add('active');
    document.getElementById('tab-settings').classList.add('active');
  });

  btnTranslate.addEventListener('click', doTranslate);
  inputText.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doTranslate(); } });

  async function doTranslate() {
    const text = inputText.value.trim();
    if (!text) return;
    btnTranslate.textContent = '...';
    btnTranslate.disabled = true;
    resultArea.classList.remove('hidden');
    resultText.textContent = 'Translating...';
    resultApi.textContent = '';
    let from = fromLang.value;
    let to = toLang.value;
    if (from === 'auto') {
      from = /[\u4e00-\u9fff\u3400-\u4dbf]/.test(text) ? 'zh' : 'en';
      to = from === 'zh' ? 'en' : 'zh';
    }
    chrome.runtime.sendMessage({ type: 'QUQU_TRANSLATE', text, from, to }, (response) => {
      btnTranslate.textContent = 'Translate';
      btnTranslate.disabled = false;
      if (chrome.runtime.lastError || !response) { resultText.textContent = 'Translation failed'; return; }
      if (response.error) { resultText.textContent = response.error; }
      else { resultApi.textContent = 'via ' + response.api; resultText.textContent = response.result; loadHistory(); }
    });
  }

  btnSwap.addEventListener('click', () => {
    const fv = fromLang.value; const tv = toLang.value;
    if (fv === 'auto') { fromLang.value = tv === 'zh' ? 'en' : 'zh'; toLang.value = 'zh'; }
    else { fromLang.value = tv; toLang.value = fv; }
  });

  btnCopy.addEventListener('click', () => {
    const text = resultText.textContent;
    if (text && !text.startsWith('Error')) {
      navigator.clipboard.writeText(text).then(() => { btnCopy.textContent = 'Copied!'; setTimeout(() => { btnCopy.textContent = '\u2398 Copy'; }, 1500); });
    }
  });

  function loadHistory(filter) {
    chrome.runtime.sendMessage({ type: 'QUQU_GET_HISTORY' }, (response) => {
      if (!response || !response.history) return;
      let items = response.history;
      if (filter) {
        const q = filter.toLowerCase();
        items = items.filter(h => h.original.toLowerCase().includes(q) || h.translated.toLowerCase().includes(q));
      }
      if (items.length === 0) { historyList.innerHTML = '<div class="empty-state">No translation history</div>'; return; }
      historyList.innerHTML = items.map((h, i) => '<div class="history-item" data-index="' + i + '"><div class="history-content"><div class="history-original">' + escapeHtml(h.original) + '</div><div class="history-translated">' + escapeHtml(h.translated) + '</div><div class="history-meta">' + (h.from === 'zh' ? 'ZH>EN' : 'EN>ZH') + ' \u00b7 ' + formatTime(h.time) + '</div></div><div class="history-actions"><button class="btn-icon" data-action="copy" title="Copy">\u2398</button><button class="btn-icon" data-action="delete" title="Delete">\u2716</button></div></div>').join('');

      historyList.querySelectorAll('.btn-icon').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const item = btn.closest('.history-item');
          const index = parseInt(item.dataset.index);
          if (btn.dataset.action === 'copy') {
            const translated = item.querySelector('.history-translated').textContent;
            navigator.clipboard.writeText(translated).then(() => { btn.textContent = '\u2714'; setTimeout(() => { btn.textContent = '\u2398'; }, 1000); });
          } else if (btn.dataset.action === 'delete') {
            chrome.runtime.sendMessage({ type: 'QUQU_DELETE_HISTORY', index }, (resp) => { if (resp && resp.history) loadHistory(searchInput.value.trim()); });
          }
        });
      });

      historyList.querySelectorAll('.history-content').forEach(content => {
        content.addEventListener('click', () => {
          const item = content.closest('.history-item');
          inputText.value = item.querySelector('.history-original').textContent;
          doTranslate();
        });
      });
    });
  }

  searchInput.addEventListener('input', () => loadHistory(searchInput.value.trim()));
  btnClear.addEventListener('click', () => { if (confirm('Clear all translation history?')) chrome.runtime.sendMessage({ type: 'QUQU_CLEAR_HISTORY' }, () => loadHistory()); });

  function loadSettings() {
    chrome.runtime.sendMessage({ type: 'QUQU_GET_SETTINGS' }, (response) => {
      if (!response) return;
      renderApiList(response.apiOrder);
      if (response.baiduAppId) baiduAppId.value = response.baiduAppId;
      if (response.baiduApiKey) baiduApiKey.value = response.baiduApiKey;
    });
  }

  function renderApiList(order) {
    apiList.innerHTML = order.map((id, i) => '<div class="api-item" draggable="true" data-api="' + id + '"><span class="api-handle">&#9617;&#9617;</span><span class="api-name">' + (API_NAMES[id] || id) + '</span><span class="api-num">#' + (i + 1) + '</span></div>').join('');
    let dragItem = null;
    apiList.querySelectorAll('.api-item').forEach(item => {
      item.addEventListener('dragstart', (e) => { dragItem = item; item.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      item.addEventListener('dragend', () => { item.classList.remove('dragging'); apiList.querySelectorAll('.api-item').forEach(i => i.classList.remove('drag-over')); dragItem = null; });
      item.addEventListener('dragover', (e) => { e.preventDefault(); if (item !== dragItem) item.classList.add('drag-over'); });
      item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
      item.addEventListener('drop', (e) => {
        e.preventDefault(); item.classList.remove('drag-over');
        if (dragItem && dragItem !== item) {
          const items = [...apiList.querySelectorAll('.api-item')];
          const fromIdx = items.indexOf(dragItem); const toIdx = items.indexOf(item);
          if (fromIdx < toIdx) apiList.insertBefore(dragItem, item.nextSibling);
          else apiList.insertBefore(dragItem, item);
          updateApiOrder();
        }
      });
    });
  }

  function updateApiOrder() {
    const items = apiList.querySelectorAll('.api-item');
    const order = [...items].map(i => i.dataset.api);
    items.forEach((item, i) => { item.querySelector('.api-num').textContent = '#' + (i + 1); });
    chrome.runtime.sendMessage({ type: 'QUQU_SAVE_SETTINGS', apiOrder: order, baiduAppId: baiduAppId.value, baiduApiKey: baiduApiKey.value });
  }

  btnSaveBaidu.addEventListener('click', () => {
    const items = apiList.querySelectorAll('.api-item');
    const order = [...items].map(i => i.dataset.api);
    chrome.runtime.sendMessage({ type: 'QUQU_SAVE_SETTINGS', apiOrder: order, baiduAppId: baiduAppId.value, baiduApiKey: baiduApiKey.value }, () => {
      btnSaveBaidu.textContent = 'Saved!';
      setTimeout(() => { btnSaveBaidu.textContent = 'Save'; }, 1500);
    });
  });

  function escapeHtml(text) { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; }
  function formatTime(ts) {
    const d = new Date(ts); const now = new Date(); const diff = now - d;
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    if (diff < 604800000) return Math.floor(diff / 86400000) + 'd ago';
    return d.toLocaleDateString();
  }

  loadHistory();
  loadSettings();
  inputText.focus();
});