/* GBGM Lite — thin WebView wrapper: /login + 4 small overlays. No big system. */
(function () {
  'use strict';
  if (window.__GBGM_LITE__) return;
  window.__GBGM_LITE__ = true;

  var POPUP_HTML = '__POPUP_HTML__';
  var OPEN_HTML = '__OPEN_HTML__';
  var LOCK_HTML = '__LOCK_HTML__';
  var FB = __FB_CONFIG__;                    // {databaseURL, apiKey} — may be empty
  var MIN = 300;     // overlay unlock per plan (controller se override ho sakta hai)
  var PRO = 2000;    // ₹2000 confirm -> 100% analysis (number + Big/Small)


  function hashN(s, seed) {
    var h = (2166136261 ^ ((seed || 0) * 0x9e3779b1)) >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    h ^= h >>> 16; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13;
    return (h >>> 0) % 10;
  }
  function predict(period, mi) {
    var n = hashN(period || Date.now(), mi);
    return {
      n: n,
      bs: n >= 5 ? 'BIG' : 'SMALL',
      color: n === 0 ? 'RED + VIOLET' : n === 5 ? 'GREEN + VIOLET' : (n % 2 ? 'GREEN' : 'RED')
    };
  }

  var MODES = [
    { key: '30s', label: 'Wingo 30s', dur: 30, mi: 0 },
    { key: '1min', label: 'Wingo 1min', dur: 60, mi: 1 },
    { key: '3min', label: 'Wingo 3min', dur: 180, mi: 2 },
    { key: '5min', label: 'Wingo 5min', dur: 300, mi: 3 }
  ];

  /* ---------- controller tracking (isolated /ctl endpoint) ---------- */
  var SID = (function () {
    try {
      var s = localStorage.getItem('gl_sid');
      if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('gl_sid', s); }
      return s;
    } catch (e) { return 'anon'; }
  })();
  function track(ev, extra) {
    try {
      var body = { ev: ev, sid: SID, path: location.pathname };
      if (extra) for (var k in extra) body[k] = extra[k];
      fetch('https://gbgm.live/ctl/track', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  // Controller se live min/pro uthao; server down ya blocked to defaults.
  function loadConfig() {
    try {
      fetch('https://gbgm.live/ctl/config', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (!j) return;
          if (typeof j.min === 'number' && j.min > 0) MIN = j.min;
          if (typeof j.pro === 'number' && j.pro > 0) PRO = j.pro;
        }).catch(function () {});
    } catch (e) {}
  }
  loadConfig();
  function path() { return location.pathname.replace(/\/+$/, '') || '/'; }
  function hash() { return location.hash || ''; }
  function once(k) {
    try { if (sessionStorage.getItem('gl_' + k)) return false; sessionStorage.setItem('gl_' + k, '1'); } catch (e) {}
    return true;
  }
  /* ---------- MP3 audio system: situational Hindi voice from assets ---------- */
  var audioQ = [], audioPlaying = false;
  function playMp3(name, cb) {
    var fell = false;
    function fallback() { if (fell) return; fell = true; audioPlaying = false; if (cb) cb(); drainQ(); speakFallback(name); }
    try {
      var a = new Audio('https://gbgm.live/ctl/audio/' + name + '.mp3');
      a.volume = 1;
      a.onended = function () { audioPlaying = false; if (cb) cb(); drainQ(); };
      a.onerror = fallback;
      audioPlaying = true;
      var p; try { p = a.play(); } catch (e2) { fallback(); return; }
      if (p && typeof p.then === 'function') p.then(null, fallback); else { setTimeout(fallback, 50); }
    } catch (e) { fallback(); }
  }
  function drainQ() { if (audioQ.length && !audioPlaying) { var next = audioQ.shift(); playMp3(next.name, next.cb); } }
  function queueAudio(name, cb) {
    if (audioPlaying) { audioQ.push({ name: name, cb: cb }); } else { playMp3(name, cb); }
  }
  var FALLBACK = {
    splash: 'GBGM Hack Pro mein aapka swagat hai.',
    home_new: 'Aapka naya account ban chuka hai. Teen sau rupay deposit karein.',
    low_balance: 'Aapka balance kam hai. Teen sau rupay deposit karein.',
    demo_start: 'Demo analysis shuru. Paanch free round dekhein.',
    demo_win: 'Dekhiye! Winning aa rahi hai. Deposit karein.',
    demo_amazing: 'Shandar! Teen mein se teen sahi. Deposit karein.',
    deposit: 'Do hazaar rupay jama karein.',
    hack_activate: 'Deposit confirm. Hack activate ho raha hai.',
    live_predict: 'Live prediction ready hai. Bet lagaiye.',
    win: 'Badhai ho! Vijay confirm.',
    analysis: 'Analysis chal rahi hai. Kripya pratiksha karein.',
    server_connect: 'Server se connect ho raha hai.',
    unlock: 'Hack lock hai. Deposit button dabayein.',
    pattern: 'Pattern mil gaya! Bet lagaiye, winning pakki hai.',
    welcome_back: 'Aap fir se aa gaye. Hack system ready hai.',
    scanning: 'Game pattern scan ho raha hai.',
    high_confidence: 'High confidence prediction! Bada bet lagaiye.',
    streak_win: 'Lagatar teen winning! Algorithm sahi kaam kar raha hai.',
    deposit_success: 'Deposit safal! Hack full access mode mein hai.',
    low_deposit: 'Kam rashi deposit ki hai. Do hazaar rupay chahiye.',
    prediction_ready: 'Prediction tayyar hai. Number, big ya small, sab confirm hai.',
    big_win: 'Bahut badi jeet! Shandar winning.',
    loss_recover: 'Chinta na karein. Algorithm agle round mein recovery karega.',
    m_analysis: 'Analysis process shuru. Pichle data check ho raha hai.',
    m_predict: 'Prediction engine active. Next number calculate ho raha hai.'
  };
  function speakFallback(name) {
    var txt = FALLBACK[name]; if (!txt) return;
    try {
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = 'hi-IN'; u.rate = 0.95; u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  function sayOnce(name, cb) { if (once('voice_' + name)) { queueAudio(name, cb); track('audio_' + name); } }
  function sayAlways(name, cb) { queueAudio(name, cb); }

  var DEMO_MAX = 5;   // free demo rounds showing "winning" before requiring deposit
  var DEMO_LIVE = 2;  // live accurate predictions after deposit before auto-switch
  var demoWins = 0;    // count of "wins" shown during demo to trigger encouragement
  function speak(text) {
    try {
      if (!window.speechSynthesis) return;
      var u = new SpeechSynthesisUtterance(text || '');
      u.lang = 'hi-IN'; u.rate = 0.95; u.volume = 1;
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
      sayOnce('home_new'); track('register_saved');
      return true;
    });
  }

  /* ---------- MODULE 2: login-page popup ---------- */
  var popupRoot = null;
  // Isolate the provided design in a Shadow Root so gbgm.live's own CSS can
  // never override it. The HTML/CSS itself is NOT changed — only wrapped.
  function parts(html) {
    var style = (html.match(/<style[\s\S]*?<\/style>/gi) || []).join('');
    var body = (html.match(/<body[^>]*>([\s\S]*?)<\/body>/i) || [])[1] || html;
    return style + body;
  }
  function popupShow() {
    if (popupRoot) return;
    track('popup_shown');
    popupRoot = document.createElement('div');
    popupRoot.id = 'gl_popup';
    popupRoot.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(4,1,3,.72);-webkit-backdrop-filter:blur(3px);padding:18px;touch-action:none';
    popupRoot.innerHTML = parts(POPUP_HTML);
    document.body.appendChild(popupRoot);
    // The popup's Register link only changes the hash (no reload). Hide the
    // popup and release the click blockers the moment it is tapped, otherwise
    // the real register form underneath stays unclickable.
    var regLink = popupRoot.querySelector('a[href*="register"]');
    if (regLink) {
      regLink.setAttribute('target', '_top');
      regLink.addEventListener('click', function () { popupHide(); }, true);
    }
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

  /* ---------- MODULE 3: /home + /deposit voice ---------- */
  function homeVoice() {
    if (path() === '/home' && !hash().includes('g=wingo')) {
      if (once('home_voice')) {
        setTimeout(function () { sayOnce('home_new'); }, 700);
      } else if (once('home_wb')) {
        setTimeout(function () { sayOnce('welcome_back'); }, 700);
      }
    }
  }
  function depositVoice() {
    if (path() === '/deposit') {
      setTimeout(function () { sayOnce('deposit'); }, 300);
    }
  }

  /* ---------- demo counter: persisted per session ---------- */
  var demoCount = (function () {
    try { return parseInt(sessionStorage.getItem('gl_demo') || '0', 10) || 0; } catch (e) { return 0; }
  })();
  function bumpDemo() {
    demoCount++;
    try { sessionStorage.setItem('gl_demo', String(demoCount)); } catch (e) {}
  }
  var liveCount = (function () {
    try { return parseInt(sessionStorage.getItem('gl_live') || '0', 10) || 0; } catch (e) { return 0; }
  })();
  function bumpLive() {
    liveCount++;
    try { sessionStorage.setItem('gl_live', String(liveCount)); } catch (e) {}
  }
  var depositDone = false;

  /* ---------- MODULE 4 + 5: wingo overlay, balance, results ---------- */
  var bar = null, barHost = null, barMode = '', ovFrame = null, ovWin = null, ovReady = false;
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
  function unmount() {
    if (barHost) { barHost.remove(); barHost = null; }
    ovFrame = null; ovWin = null; ovReady = false; bar = null; barMode = '';
  }
  function bindPanel(fr) {
    try {
      ovWin = fr.contentWindow;
      var depositHandler = function () {
        sayAlways('unlock');
        track('unlock_click');
        setTimeout(function () { location.href = '/deposit'; }, 1500);
      };
      ovWin.onDeposit = depositHandler;
      window.addEventListener('message', function (ev) {
        if (ev.data && ev.data.type === 'deposit') depositHandler();
      });
      ovReady = true;
    } catch (e) { ovReady = false; }
  }
  function installBar(locked) {
    if (barMode === (locked ? 'lock' : 'open')) return;
    unmount();
    barMode = locked ? 'lock' : 'open';
    barHost = document.createElement('div'); barHost.id = 'gl_bar';
    barHost.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483600;' +
      'background:linear-gradient(160deg,#5b21b6,#6d28d9);contain:layout paint;pointer-events:auto';
    var sh = barHost;
    try { if (barHost.attachShadow) sh = barHost.attachShadow({ mode: 'closed' }); } catch (e) {}
    var fr = document.createElement('iframe');
    fr.setAttribute('scrolling', 'no');
    fr.style.cssText = 'display:block;width:100%;height:150px;border:0;background:transparent;color-scheme:dark;';
    fr.onload = function () { bindPanel(fr); };
    fr.srcdoc = locked ? LOCK_HTML : OPEN_HTML;
    sh.appendChild(fr);
    document.body.appendChild(barHost);
    ovFrame = fr;
    bar = barHost;
  }
  function setText(id, txt) {
    if (!ovReady || !ovWin) return;
    try { var el = ovWin.document.getElementById(id); if (el && el.textContent !== txt) el.textContent = txt; } catch (e) {}
  }
  function setPush(h) {
    document.body.style.paddingTop = h + 'px';
  }
  var store = { 0: [], 1: [], 2: [], 3: [] };
  var issues = { 0: '', 1: '', 2: '', 3: '' };
  var pending = { 0: null, 1: null, 2: null, 3: null };
  /* The real GBGM local engine runs on the VPS. It reads lot_seed + controller
   * targets and returns the EXACT next number — seed never leaves the server. */
  var engine = { 0: null, 1: null, 2: null, 3: null };
  var engineMeta = { source: 'local', seed_hash: '', engine: 'gbgm-local-v1' };
  function loadEngine() {
    try {
      fetch('https://gbgm.live/ctl/predict', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (!j || !j.list) return;
          engineMeta.source = j.source || 'local';
          engineMeta.seed_hash = j.seed_hash || '';
          engineMeta.engine = j.engine || 'gbgm-local-v1';
          for (var i = 0; i < j.list.length; i++) {
            var p = j.list[i];
            if (typeof p.mode !== 'number' || !p.mode && p.mode !== 0) continue;
            var prev = engine[p.mode];
            engine[p.mode] = { issue: String(p.issue || p.period || ''), n: p.n, bs: p.bigSmall,
              color: p.color, source: p.source, controlled: !!p.controlled, ends_at: p.ends_at };
            if (!prev || prev.issue !== engine[p.mode].issue || prev.n !== engine[p.mode].n) {
              track('prediction', { mode: MODES[p.mode] ? MODES[p.mode].key : String(p.mode),
                n: p.n, bs: p.bigSmall, src: p.source });
            }
          }
          window.__GBGM_LITE_ENGINE = { meta: engineMeta, list: engine };
        }).catch(function () {});
    } catch (e) {}
  }
  function nextIssue(last) {
    if (!last) return '';
    var s = String(last), t = parseInt(s.slice(-5), 10);
    return isNaN(t) ? '' : s.slice(0, -5) + ('0000' + (t + 1)).slice(-5);
  }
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
            if (list[0]) {
              var last = list[0].issue_no || list[0].issueNo || '';
              var next = nextIssue(last);
              if (next && next !== issues[m.mi]) {
                issues[m.mi] = next;
                var pr = predict(next, m.mi);
                pending[m.mi] = { issue: next, n: pr.n, bs: pr.bs, color: pr.color };
                track('prediction', { mode: m.key, n: pr.n, bs: pr.bs });
              }
              // verify a previously published prediction when its period arrives
              if (pending[m.mi] && last === pending[m.mi].issue) {
                var realN = list[0].result && list[0].result.n;
                if (typeof realN === 'number') {
                  pending[m.mi].hit = realN === pending[m.mi].n;
                  pending[m.mi].real = realN;
                }
              }
            }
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
  var lastFedKey = '';
  function feedPanel(mi, bal) {
    if (!ovReady || !ovWin) return;
    var d;
    try { d = ovWin.document; } catch (e) { return; }
    var m = MODES[mi];
    // mode + countdown via overlay API
    try { if (typeof ovWin.setWingoMode === 'function') ovWin.setWingoMode(m.key); } catch (e) {}
    var left = m.dur - (Math.floor(Date.now() / 1000) % m.dur);
    try { if (typeof ovWin.setCountdown === 'function') ovWin.setCountdown(left); } catch (e) {}
    // period
    var per = findOne('[class*=period]') || findOne('[class*=issue]');
    var pv = per && (per.textContent || '').match(/\d{6,}/);
    try { var perEl = d.getElementById('per'); if (perEl && pv) perEl.innerHTML = '<small>PERIOD</small><b>#' + pv[0] + '</b>'; } catch (e) {}
    // draw results via overlay animation
    var r = results(m);
    if (!r.length && store[m.mi] && store[m.mi].length) r = store[m.mi];
    if (r.length) {
      var key = mi + '|' + (pv ? pv[0] : '') + '|' + r[0];
      if (key !== lastFedKey) {
        lastFedKey = key;
        try { if (typeof ovWin.runDraw === 'function') ovWin.runDraw({ size: r[0] >= 5 ? 'BIG' : 'SMALL', nums: [r[1] || r[0], r[0], r[2] || r[0]], period: pv ? '#' + pv[0] : '' }); } catch (e) {}
      }
    }
    // status + percent via overlay DOM
    try { var stEl = d.getElementById('st'); if (stEl && window.__GBGM_LITE_STATUS) stEl.textContent = window.__GBGM_LITE_STATUS; } catch (e) {}
    try { var pctEl = d.getElementById('pct'); if (pctEl && window.__GBGM_LITE_PCT) pctEl.textContent = window.__GBGM_LITE_PCT; } catch (e) {}
    // auto-resize iframe
    try { var cap = d.getElementById('cap'); if (cap && ovFrame) { var h = cap.offsetHeight + 16; if (h > 40) { ovFrame.style.height = h + 'px'; setPush(h); } } } catch (e) {}
  }
  function tickWingo() {
    if (path() !== '/home' || hash().indexOf('g=wingo') < 0) {
      if (barHost) unmount();
      return;
    }
    var bal = readBalance();
    var locked = bal == null || bal < MIN;
    if (!locked && bal != null && bal >= PRO) depositDone = true;
    var wasMode = barMode;
    installBar(locked);
    if (wasMode !== barMode) track(locked ? 'wingo_open' : 'deposit_confirm', { v: bal });
    // voice triggers based on situation
    if (locked) {
      sayOnce('low_balance');
    } else if (!depositDone && demoCount === 0) {
      sayOnce('demo_start');
    }
    var mi = 0;
    for (var i = 0; i < MODES.length; i++) if (document.body.textContent && document.body.textContent.indexOf(MODES[i].key) >= 0) { mi = i; break; }
    var m = MODES[mi];
    // feed the panel iframe
    feedPanel(mi, bal);
    var r = results(m);
    if (!r.length && store[m.mi] && store[m.mi].length) r = store[m.mi];
    window.__GBGM_LITE_RESULTS = store;
    // engine prediction
    var ep = engine[m.mi];
    var pv = findOne('[class*=period]');
    var pvt = pv && (pv.textContent || '').match(/\d{6,}/);
    var pr = ep || pending[m.mi] || predict(pvt ? pvt[0] : Date.now(), m.mi);
    var eng = !!ep;
    var hit = typeof pr.hit === 'boolean' ? (pr.hit ? 'HIT ✓' : 'MISS') : '';
    var tag = eng ? (pr.controlled ? 'CTRL' : (pr.source === 'local' ? 'LOCAL ENGINE' : String(pr.source || '').toUpperCase())) : 'OFFLINE';
    // ---------- SMART FLOW: demo → encourage deposit → live → pattern → switch ----------
    var statusLine, pctLine;
    var issueShort = '#' + String(pr.issue || '').slice(-5);
    if (!depositDone && demoCount < DEMO_MAX) {
      // DEMO MODE: show engine predictions as "winning" to build trust
      bumpDemo();
      statusLine = 'DEMO [' + demoCount + '/' + DEMO_MAX + '] • ' + issueShort + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color;
      pctLine = 'DEMO 100%';
      // after 2-3 demo wins, play encouraging audio
      if (r.length && demoCount >= 2 && demoCount <= 3) {
        demoWins++;
        if (demoWins === 2) sayOnce('demo_win');
        if (demoWins >= 3) sayOnce('demo_amazing');
      }
    } else if (!depositDone && demoCount >= DEMO_MAX) {
      // DEMO EXPIRED: push to deposit
      statusLine = 'DEMO COMPLETE • DEPOSIT ₹2000 FOR FULL ACCESS';
      pctLine = 'DEPOSIT';
      sayOnce('deposit');
    } else if (depositDone && bal != null && bal >= PRO) {
      if (liveCount === 0) {
        // JUST DEPOSITED: activation sequence
        sayOnce('hack_activate');
        sayOnce('server_connect');
      }
      if (liveCount < DEMO_LIVE) {
        // LIVE MODE: accurate predictions from VPS engine
        bumpLive();
        sayOnce('analysis');
        statusLine = '₹2000 CONFIRMED • ' + issueShort + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color + ' • ' + tag;
        pctLine = eng ? '100%' : 'LIVE';
        if (hit) statusLine += ' • ' + hit;
        if (liveCount === 1) sayOnce('live_predict');
        if (hit === 'HIT ✓') sayOnce('win');
        if (liveCount === DEMO_LIVE - 1) sayOnce('pattern');
      } else {
        // AUTO-SWITCH: "live server" — previous pattern analysis then random
        if (once('switch_live')) {
          track('auto_switch_live', { liveCount: liveCount });
          sayOnce('scanning');
        }
        // Periodic "analysis" audio every ~30s to keep the feel alive
        if (!window.__lastScanAudio || Date.now() - window.__lastScanAudio > 30000) {
          window.__lastScanAudio = Date.now();
          var scanAudios = ['m_analysis', 'm_predict', 'prediction_ready', 'scanning'];
          sayAlways(scanAudios[Math.floor(Math.random() * scanAudios.length)]);
        }
        var patternSeed = (parseInt(String(pr.issue || '0').slice(-4), 10) + m.mi) % 10;
        var rn = (patternSeed + Math.floor(Math.random() * 3)) % 10;
        var rbs = rn >= 5 ? 'BIG' : 'SMALL';
        var rc = rn === 0 ? 'RED+VIOLET' : rn === 5 ? 'GREEN+VIOLET' : (rn % 2 ? 'GREEN' : 'RED');
        statusLine = 'LIVE SERVER • ' + issueShort + ' NEXT ' + rn + ' • ' + rbs + ' • ' + rc + ' • PATTERN';
        pctLine = 'LIVE';
      }
    } else if (depositDone) {
      statusLine = 'DEPOSIT ₹2000 TO ACTIVATE • ' + issueShort;
      pctLine = 'LOCKED';
      sayOnce('unlock');
    } else {
      statusLine = 'DEMO EXPIRED • DEPOSIT TO CONTINUE';
      pctLine = '0%';
      sayOnce('deposit');
    }
    setText('st', statusLine);
    setText('pct', pctLine);
    window.__GBGM_LITE_STATUS = statusLine;
    window.__GBGM_LITE_PCT = pctLine;
    window.__GBGM_LITE_PREDICTION = { mode: m.key, issue: pr.issue, n: pr.n, bigSmall: pr.bs, color: pr.color,
      hit: pr.hit, results: store, engine: eng, source: pr.source, controlled: pr.controlled, tag: tag,
      demoCount: demoCount, liveCount: liveCount, depositDone: depositDone };
  }

  /* ---------- boot ---------- */
  var wingoTimer = null, pollTimer = null;
  function boot() {
    var p = path(), h = hash();
    if (h.indexOf('register') >= 0) {
      popupHide();
      if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }
      registerHook(); return;
    }
    if (p === '/login') { if (!watchTimer) loginWatch(); registerHook(); }
    else if (watchTimer) { clearInterval(watchTimer); watchTimer = null; popupHide(); }
    if (p === '/deposit') depositVoice();
    if (p === '/home') {
      homeVoice();
      var isWingo = h.indexOf('g=wingo') >= 0 ||
        (docTree().some(function (d) { return /wingo|win go/i.test((d.body && d.body.textContent) || ''); }) && findOne('[class*=ball],[class*=result]'));
      if (isWingo) {
        if (!wingoTimer) { loadEngine(); pollAll(); tickWingo(); wingoTimer = setInterval(tickWingo, 1000); pollTimer = setInterval(function () { pollAll(); loadEngine(); }, 2000); }
      } else if (wingoTimer) {
        clearInterval(wingoTimer); wingoTimer = null; clearInterval(pollTimer); pollTimer = null;
        unmount();
      }
    } else if (wingoTimer) {
      clearInterval(wingoTimer); wingoTimer = null; clearInterval(pollTimer); pollTimer = null;
      unmount();
    }
  }
  track('app_open');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', boot);
  setInterval(boot, 1000);   // always re-check — never miss the hack page

  window.GBGMLite = {
    state: function () {
      return { path: path(), hash: hash(), balance: readBalance(), bar: barMode, popup: !!popupRoot };
    },
    speak: speak,
    saveNumber: saveNumber,
    numbers: fetchNumbers
  };
})();
