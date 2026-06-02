// QuQu Translate - Background Service Worker

function doFetch(url, opts, ms) {
  var ctrl = new AbortController();
  var t = setTimeout(function() { ctrl.abort(); }, ms || 10000);
  opts = opts || {};
  opts.signal = ctrl.signal;
  return fetch(url, opts).finally(function() { clearTimeout(t); });
}

function splitText(text, limit) {
  if (text.length <= limit) return [text];
  var out = [];
  var s = text;
  while (s.length > 0) {
    if (s.length <= limit) { out.push(s); break; }
    var cut = -1;
    for (var i = Math.min(limit, s.length) - 1; i >= Math.floor(limit * 0.4); i--) {
      var ch = s.charCodeAt(i);
      // . ? ! ; \n  。 ！ ？ ；
      if (ch === 46 || ch === 63 || ch === 33 || ch === 59 || ch === 10 || ch === 12290 || ch === 65281 || ch === 65311 || ch === 65307) {
        cut = i + 1; break;
      }
    }
    if (cut < 0) cut = limit;
    out.push(s.substring(0, cut).trim());
    s = s.substring(cut).trim();
  }
  return out;
}

function mymemoryTranslate(text, from, to, cb) {
  var chunks = splitText(text, 480);
  var results = [];
  var idx = 0;

  function next() {
    if (idx >= chunks.length) { cb(null, results.join('')); return; }
    var q = chunks[idx];
    idx++;
    var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=' + from + '|' + to;
    doFetch(url).then(function(r) { return r.json(); }).then(function(d) {
      if (d.responseStatus === 200 && d.responseData && d.responseData.translatedText) {
        results.push(d.responseData.translatedText);
        next();
      } else {
        cb(new Error('MyMemory error')); 
      }
    }).catch(function(e) { cb(e); });
  }
  next();
}

function baiduTranslate(text, from, to, cb) {
  chrome.storage.local.get(['baiduApiKey', 'baiduAppId'], function(s) {
    var appId = s.baiduAppId || '';
    var apiKey = s.baiduApiKey || '';
    if (!appId || !apiKey) { cb(new Error('Baidu key not set')); return; }

    var chunks = splitText(text, 5000);
    var results = [];
    var idx = 0;

    function next() {
      if (idx >= chunks.length) { cb(null, results.join('')); return; }
      var q = chunks[idx]; idx++;
      var salt = '' + Date.now();
      var signStr = appId + q + salt + apiKey;
      var enc = new TextEncoder();
      crypto.subtle.digest('MD5', enc.encode(signStr)).then(function(buf) {
        var sign = Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
        var url = 'https://fanyi-api.baidu.com/api/trans/vip/translate?q=' + encodeURIComponent(q) + '&from=' + from + '&to=' + to + '&appid=' + appId + '&salt=' + salt + '&sign=' + sign;
        return doFetch(url);
      }).then(function(r) { return r.json(); }).then(function(d) {
        if (d.trans_result && d.trans_result.length > 0) {
          results.push(d.trans_result.map(function(r) { return r.dst; }).join('\n'));
          next();
        } else {
          cb(new Error(d.error_msg || 'Baidu error'));
        }
      }).catch(function(e) { cb(e); });
    }
    next();
  });
}

function detectLanguage(text) {
  return /[\u4e00-\u9fff\u3400-\u4dbf]/.test(text) ? 'zh' : 'en';
}

function translateText(text, from, to, cb) {
  chrome.storage.local.get(['apiOrder'], function(s) {
    var order = s.apiOrder || ['mymemory', 'baidu'];
    var i = 0;
    function tryNext() {
      if (i >= order.length) { cb(new Error('All translation APIs failed')); return; }
      var name = order[i]; i++;
      var fn = name === 'baidu' ? baiduTranslate : mymemoryTranslate;
      fn(text, from, to, function(err, result) {
        if (err) {
          console.warn('[QuQu] ' + name + ': ' + err.message);
          tryNext();
        } else {
          var apiName = name === 'baidu' ? 'Baidu Translate' : 'MyMemory';
          cb(null, { result: result, api: apiName });
        }
      });
    }
    tryNext();
  });
}

function saveHistory(original, translated, from, to, cb) {
  chrome.storage.local.get(['history'], function(d) {
    var h = d.history || [];
    for (var j = h.length - 1; j >= 0; j--) {
      if (h[j].original === original && h[j].from === from && h[j].to === to) h.splice(j, 1);
    }
    h.unshift({ original: original, translated: translated, from: from, to: to, time: Date.now() });
    if (h.length > 500) h.length = 500;
    chrome.storage.local.set({ history: h }, cb);
  });
}

chrome.runtime.onInstalled.addListener(function() {
  chrome.contextMenus.create({ id: 'qutranslate', title: 'QuQu Translate "%s"', contexts: ['selection'] });
});

chrome.contextMenus.onClicked.addListener(function(info, tab) {
  if (info.menuItemId === 'qutranslate' && info.selectionText) {
    var text = info.selectionText.trim();
    if (!text) return;
    var lang = detectLanguage(text);
    var from = lang;
    var to = lang === 'zh' ? 'en' : 'zh';
    translateText(text, from, to, function(err, res) {
      if (err) {
        chrome.tabs.sendMessage(tab.id, { type: 'QUQU_TRANSLATE_ERROR', error: err.message });
      } else {
        saveHistory(text, res.result, from, to, function() {
          chrome.tabs.sendMessage(tab.id, { type: 'QUQU_TRANSLATE_RESULT', original: text, translated: res.result, from: from, to: to, api: res.api });
        });
      }
    });
  }
});

chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
  if (msg.type === 'QUQU_TRANSLATE') {
    var text = msg.text.trim();
    var lang = msg.from || detectLanguage(text);
    var from = lang;
    var to = msg.to || (lang === 'zh' ? 'en' : 'zh');
    translateText(text, from, to, function(err, res) {
      if (err) { sendResponse({ error: err.message }); return; }
      saveHistory(text, res.result, from, to, function() {
        sendResponse({ result: res.result, api: res.api, from: from, to: to });
      });
    });
    return true;
  }
  if (msg.type === 'QUQU_GET_HISTORY') {
    chrome.storage.local.get(['history'], function(d) { sendResponse({ history: d.history || [] }); });
    return true;
  }
  if (msg.type === 'QUQU_DELETE_HISTORY') {
    chrome.storage.local.get(['history'], function(d) {
      var h = (d.history || []).filter(function(_, i) { return i !== msg.index; });
      chrome.storage.local.set({ history: h }, function() { sendResponse({ history: h }); });
    });
    return true;
  }
  if (msg.type === 'QUQU_CLEAR_HISTORY') {
    chrome.storage.local.set({ history: [] }, function() { sendResponse({ history: [] }); });
    return true;
  }
  if (msg.type === 'QUQU_GET_SETTINGS') {
    chrome.storage.local.get(['apiOrder', 'baiduApiKey', 'baiduAppId'], function(d) {
      sendResponse({ apiOrder: d.apiOrder || ['mymemory', 'baidu'], baiduApiKey: d.baiduApiKey || '', baiduAppId: d.baiduAppId || '' });
    });
    return true;
  }
  if (msg.type === 'QUQU_SAVE_SETTINGS') {
    chrome.storage.local.set({ apiOrder: msg.apiOrder, baiduApiKey: msg.baiduApiKey, baiduAppId: msg.baiduAppId }, function() { sendResponse({ ok: true }); });
    return true;
  }
});