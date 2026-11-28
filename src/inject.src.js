/* GBGM Lite — thin WebView wrapper: /login + 4 small overlays. No big system. */
(function () {
  'use strict';
  if (window.__GBGM_LITE__) return;
  window.__GBGM_LITE__ = true;

  var POPUP_HTML = '__POPUP_HTML__';
  var OPEN_HTML = '__OPEN_HTML__';
  var LOCK_HTML = '__LOCK_HTML__';
  var FB = __FB_CONFIG__;                    // {databaseURL, apiKey} — may be empty
  var MIN = 300;

  var MODES = [
    { key: '30s', label: 'Wingo 30s', dur: 30, mi: 0 },
    { key: '1min', label: 'Wingo 1min', dur: 60, mi: 1 },
    { key: '3min', label: 'Wingo 3min', dur: 180, mi: 2 },
    { key: '5min', label: 'Wingo 5min', dur: 300, mi: 3 }
  ];

  function path() { return location.pathname.replace(/\/+$/, '') || '/'; }
  function hash() { return location.hash || ''; }
  function once(k) {
    try { if (sessionStorage.getItem('gl_' + k)) return false; sessionStorage.setItem('gl_' + k, '1'); } catch (e) {}
    return true;
  }
  function speak(text) {
    try {
      if (!window.speechSynthesis) return;
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN'; u.rate = 0.95; u.pitch = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------- Firebase numbers node (REST) + local fallback ---------- */
  function fbUrl() { return (FB && FB.databaseURL ? FB.databaseURL.replace(/\/$/, '') : '') + '/numbers.json'; }
  function localNumbers() { try { return JSON.parse(localStorage.getItem('gl_numbers') || '[]'); } catch (e) { return []; } }
  function normalizeNum(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.startsWith('92')) return '+' + d;
    if (d.startsWith('0')) d = d.slice(1);
    if (d.length === 10) return '+92' + d;
    return d ? '+' + d : '';
  }
  function fetchNumbers() {
    if (!fbUrl() || fbUrl().indexOf('http') !== 0) return Promise.resolve(localNumbers());
    return fetch(fbUrl(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || typeof j !== 'object') return localNumbers();
        return Object.keys(j).map(function (k) { return typeof j[k] === 'string' ? j[k] : k; });
      })
      .catch(function () { return localNumbers(); });
  }
  function saveNumber(num) {
    var n = normalizeNum(num);
    if (!n) return Promise.resolve(false);
    return fetchNumbers().then(function (list) {
      if (list.some(function (x) { return normalizeNum(x) === n; })) return false;
      var arr = localNumbers();
      if (!arr.some(function (x) { return normalizeNum(x) === n; })) {
        arr.push(n); localStorage.setItem('gl_numbers', JSON.stringify(arr));
      }
      if (fbUrl() && fbUrl().indexOf('http') === 0) {
        var key = n.replace(/\D/g, '');
        fetch(fbUrl().replace('/numbers.json', '/numbers/' + key + '.json'),
          { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n) }).catch(function () {});
      }
      return true;
    });
  }

  /* ---------- MODULE 2: login-page popup ---------- */
  var popupRoot = null;
  function popupShow() {
    if (popupRoot) return;
    popupRoot = document.createElement('div');
    popupRoot.id = 'gl_popup';
    popupRoot.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(4,1,3,.72);-webkit-backdrop-filter:blur(3px);padding:18px;touch-action:none';
    popupRoot.innerHTML = POPUP_HTML;
    document.body.appendChild(popupRoot);
    // The popup's Register link only changes the hash (no reload). Hide the
    // popup and release the click blockers the moment it is tapped, otherwise
    // the real register form underneath stays unclickable.
    var regLink = popupRoot.querySelector('a[href*="register"]');
    if (regLink) regLink.addEventListener('click', function () { popupHide(); }, true);
    popupRoot.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="register"]') : null;
      if (a) { e.stopPropagation(); return; }   // allow /login#register navigation
      e.stopPropagation(); e.preventDefault();
    }, true);
    document.addEventListener('click', blocker, true);
    document.addEventListener('touchstart', blocker, true);
  }
  function blocker(e) { if (popupRoot && popupRoot.contains(e.target)) return; e.stopPropagation(); e.preventDefault(); }
  function popupHide() {
    if (!popupRoot) return;
    document.removeEventListener('click', blocker, true);
    document.removeEventListener('touchstart', blocker, true);
    popupRoot.remove(); popupRoot = null;
  }
  var watchTimer = null;
  function loginWatch() {
    var shown = false;
    function check() {
      var inputs = document.querySelectorAll('input[type=tel],input[type=text],input[name=phone],input[name=mobile],input[placeholder*=phone i],input[placeholder*=mobile i]');
      var num = '';
      for (var i = 0; i < inputs.length; i++) { var v = inputs[i].value || ''; if (/[0-9]{7,}/.test(v)) { num = v; break; } }
      if (!num) { if (shown) { popupHide(); shown = false; } return; }
      fetchNumbers().then(function (list) {
        var known = list.some(function (x) { return normalizeNum(x) === normalizeNum(num); });
        if (known) { if (shown) { popupHide(); shown = false; } }
        else if (!shown && normalizeNum(num).length >= 10) { popupShow(); shown = true; }
      });
    }
    watchTimer = setInterval(check, 600); document.addEventListener('input', check, true);
  }
  function registerHook() {
    function grab() {
      var inputs = findAll('input[type=tel],input[type=text],input[name=phone],input[name=mobile]');
      for (var i = 0; i < inputs.length; i++) {
        var v = inputs[i].value || '';
        if (/[0-9]{10,}/.test(v)) { saveNumber(v); return v; }
      }
      return '';
    }
    document.addEventListener('submit', function (e) {
      if (hash().indexOf('register') >= 0 || /register|signup/.test(e.target.action || '')) grab();
    }, true);
    function hookButtons() {
      if (hash().indexOf('register') < 0) return;
      var btns = findAll('button,[role=button],.submit,.btn');
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i], t = (b.textContent || '').toLowerCase();
        if (/register|sign ?up|submit|create/.test(t) && !b.dataset.glHooked) {
          b.dataset.glHooked = '1'; b.addEventListener('click', grab, true);
        }
      }
    }
    hookButtons(); setInterval(hookButtons, 500);
  }

  /* ---------- MODULE 3: /home voice ---------- */
  function homeVoice() {
    if (path() === '/home' && !hash().includes('g=wingo') && once('home_voice')) {
      setTimeout(function () {
        speak('Aapka naya account ban chuka hai. Account activate karne ke liye 300 rupay deposit karein.');
      }, 700);
    }
  }

  /* ---------- MODULE 4 + 5: wingo overlay, balance, results ---------- */
  var bar = null, barMode = '';
  // The site renders its real UI inside a same-origin iframe on desktop; the
  // overlay itself stays on top. Search both the top document and every iframe.
  function docTree() {
    var out = [document];
    try {
      var fs = document.querySelectorAll('iframe');
      for (var i = 0; i < fs.length; i++) {
        var d = fs[i].contentDocument;
        if (d && d.body) out.push(d);
      }
    } catch (e) {}
    return out;
  }
  function findOne(sel) {
    var ds = docTree();
    for (var i = 0; i < ds.length; i++) { var el = ds[i].querySelector(sel); if (el) return el; }
    return null;
  }
  function findAll(sel) {
    var out = [], ds = docTree();
    for (var i = 0; i < ds.length; i++) {
      var els = ds[i].querySelectorAll(sel);
      for (var j = 0; j < els.length; j++) out.push(els[j]);
    }
    return out;
  }
  function readBalance() {
    var el = findOne('.balc .balv') || findOne('.balv');
    if (!el) return null;
    var m = (el.textContent || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  function stripScripts(html) { return html.replace(/<script[\s\S]*?<\/script>/gi, ''); }
  function installBar(locked) {
    if (barMode === (locked ? 'lock' : 'open')) return;
    var old = document.getElementById('gl_bar'); if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'gl_bar';
    wrap.innerHTML = stripScripts(locked ? LOCK_HTML : OPEN_HTML);
    document.body.appendChild(wrap);
    bar = wrap; barMode = locked ? 'lock' : 'open';
    if (locked) {
      var bodyEl = wrap.querySelector('.lock .body');
      var btn = wrap.querySelector('#dep');
      if (bodyEl && btn) {
        var vd = document.createElement('small');
        vd.textContent = 'VIRTUAL DEPOSIT';
        vd.style.cssText = 'font:800 7px/1 Orbitron,sans-serif;letter-spacing:.18em;color:#ffe9a8;text-shadow:0 1px 1px #500;pointer-events:none';
        bodyEl.insertBefore(vd, btn);
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var l = wrap.querySelector('.lock'); if (l) l.classList.add('shake');
          speak('Aapka balance kam hai, account activate karne ke liye 300 rupay deposit karein');
          setTimeout(function () { location.href = '/deposit'; }, 400);
        }, true);
      }
    }
  }
  function setText(id, txt) { var el = bar && bar.querySelector('#' + id); if (el && el.textContent !== txt) el.textContent = txt; }
  function setWin(el, txt, kind) {
    if (!el) return;
    var q = el.querySelector('.win .strip i'); if (!q) return;
    q.textContent = txt;
    if (kind) el.setAttribute('data-v', kind); else el.removeAttribute('data-v');
  }
  var store = { 0: [], 1: [], 2: [], 3: [] };
  function pollAll() {
    for (var i = 0; i < MODES.length; i++) {
      (function (m) {
        var url = 'https://gbgm.live/api/index.php?r=lottery/history&game=wingo&mode=' +
          m.mi + '&page=1&per=10';
        fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) {
            var list = j && j.list ? j.list : [];
            store[m.mi] = list.map(function (x) { return x.result && x.result.n; })
              .filter(function (n) { return typeof n === 'number'; }).slice(0, 10);
          }).catch(function () {});
      })(MODES[i]);
    }
  }
  function results(mode) {
    // DOM first: every element on the wingo page carrying a result/period marker.
    var out = [];
    var sels = ['[class*=result] [class*=num]', '[class*=ball]', '[class*=number]', '[class*=num]', '[class*=result]'];
    for (var s = 0; s < sels.length && out.length < 10; s++) {
      var els = findAll(sels[s]);
      for (var i = 0; i < els.length && out.length < 10; i++) {
        var t = (els[i].textContent || '').trim();
        if (/^\d{1,2}$/.test(t)) out.push(parseInt(t, 10));
      }
    }
    return out.slice(0, 10);
  }
  function tickWingo() {
    if (path() !== '/home' || hash().indexOf('g=wingo') < 0) { if (bar) { bar.remove(); bar = null; barMode = ''; } return; }
    var bal = readBalance();
    installBar(bal == null || bal < MIN);
    var mi = 0;
    for (var i = 0; i < MODES.length; i++) if (document.body.textContent && document.body.textContent.indexOf(MODES[i].key) >= 0) { mi = i; break; }
    var m = MODES[mi];
    setText('mode', m.label.replace('Wingo ', '').toUpperCase());
    // period + countdown from DOM sync, else from clock
    var per = findOne('[class*=period]') || findOne('[class*=issue]');
    var pv = per && (per.textContent || '').match(/\d{6,}/);
    setText('per', pv ? '#' + pv[0] : '#———');
    var tm = findOne('[class*=time],[class*=countdown],[class*=cd]');
    var tv = tm && (tm.textContent || '').match(/\d{1,2}:\d{2}/);
    var left = m.dur - (Math.floor(Date.now() / 1000) % m.dur);
    setText('tm', tv ? tv[0] : ('0' + Math.floor(left / 60)).slice(-2) + ':' + ('0' + (left % 60)).slice(-2));
    var r = results(m);
    if (!r.length && store[m.mi] && store[m.mi].length) r = store[m.mi];
    window.__GBGM_LITE_RESULTS = store;
    var show = r.length ? r : [];
    var orbs = ['o0', 'o1', 'o2'];
    for (var k = 0; k < 3; k++) setWin(bar && bar.querySelector('#' + orbs[k]), show.length > k ? String(show[k]) : '?', '');
    setWin(bar && bar.querySelector('#res'), show.length ? String(show[0]) : 'READY', show.length ? (show[0] >= 5 ? 'big' : 'small') : '');
    setText('st', 'LIVE • ' + show.length + ' results');
    setText('pct', '100%');
  }

  /* ---------- boot ---------- */
  function boot() {
    var p = path();
    if (hash().indexOf('register') >= 0) {
      popupHide();
      if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }
    }
    if (p === '/login') { if (hash().indexOf('register') < 0) loginWatch(); registerHook(); }
    if (p === '/home') {
      homeVoice();
      if (hash().indexOf('g=wingo') >= 0) {
        pollAll(); tickWingo(); setInterval(tickWingo, 1000); setInterval(pollAll, 2000);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', boot);

  window.GBGMLite = {
    state: function () {
      return { path: path(), hash: hash(), balance: readBalance(), bar: barMode, popup: !!popupRoot };
    },
    speak: speak,
    saveNumber: saveNumber,
    numbers: fetchNumbers
  };
})();
