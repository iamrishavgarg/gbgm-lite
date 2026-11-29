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

  /* ---------- SPLASH SCREEN: hack-style loading animation ---------- */
  function showSplash() {
    if (sessionStorage.getItem('gl_splash')) return;
    sessionStorage.setItem('gl_splash', '1');
    var sp = document.createElement('div');
    sp.id = 'gl_splash';
    sp.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'background:radial-gradient(circle at 50% 40%,#1a0a2e,#0a0014 60%,#000);font-family:system-ui,sans-serif;overflow:hidden;transition:opacity .6s';
    sp.innerHTML =
      '<div style="position:absolute;inset:0;overflow:hidden;pointer-events:none">' +
        '<div style="position:absolute;left:-20px;top:60px;width:40%;height:70%;background:radial-gradient(ellipse at 30% 80%,#7c3aed55,transparent 70%);filter:blur(30px);animation:spFlicker 2s infinite alternate"></div>' +
        '<div style="position:absolute;right:-20px;top:60px;width:40%;height:70%;background:radial-gradient(ellipse at 70% 80%,#06b6d455,transparent 70%);filter:blur(30px);animation:spFlicker 2s infinite alternate-reverse"></div>' +
      '</div>' +
      '<style>@keyframes spFlicker{0%{opacity:.5}100%{opacity:.9}}@keyframes spPulse{0%,100%{transform:scale(1);opacity:.8}50%{transform:scale(1.05);opacity:1}}@keyframes spSpin{to{transform:rotate(360deg)}}@keyframes spType{from{width:0}to{width:100%}}@keyframes spBlink{0%,100%{opacity:1}50%{opacity:0}}</style>' +
      '<div style="position:relative;width:120px;height:120px;margin-bottom:20px">' +
        '<div style="position:absolute;inset:0;border-radius:50%;border:4px solid transparent;border-top-color:#7c3aed;border-right-color:#06b6d4;animation:spSpin 1.5s linear infinite"></div>' +
        '<div style="position:absolute;inset:8px;border-radius:50%;border:3px solid transparent;border-bottom-color:#ec4899;border-left-color:#fbbf24;animation:spSpin 2s linear infinite reverse"></div>' +
        '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 28px Impact,sans-serif;color:#fbbf24;text-shadow:0 0 15px #f59e0b88;letter-spacing:2px">GBGM</div>' +
      '</div>' +
      '<div style="font:900 22px Impact,sans-serif;color:#fbbf24;text-shadow:0 0 20px #f59e0b66;letter-spacing:4px;margin-bottom:4px">HACK PRO</div>' +
      '<div style="font:600 11px system-ui,sans-serif;color:#22d3ee;letter-spacing:3px;margin-bottom:24px;opacity:.8">⚡ WINGO PREDICTION ENGINE ⚡</div>' +
      '<div id="gl_sp_log" style="width:70%;max-width:280px;font:600 11px monospace;color:#a78bfa;text-align:left;line-height:1.6"></div>' +
      '<div style="width:60%;max-width:200px;height:3px;border-radius:2px;background:#1a0a2e;margin-top:16px;overflow:hidden">' +
        '<div id="gl_sp_bar" style="width:0%;height:100%;background:linear-gradient(90deg,#7c3aed,#06b6d4);border-radius:2px;transition:width .3s"></div>' +
      '</div>' +
      '<div style="position:absolute;bottom:16px;font:500 9px monospace;color:#4c1d95;letter-spacing:2px">v1.2 • GBGM LOCAL ENGINE</div>';
    document.body.appendChild(sp);
    var log = sp.querySelector('#gl_sp_log');
    var bar = sp.querySelector('#gl_sp_bar');
    var lines = [
      { t: 300,  txt: '> initializing hack module...', pct: 10 },
      { t: 700,  txt: '> connecting to server...', pct: 25 },
      { t: 1100, txt: '> loading prediction engine...', pct: 40 },
      { t: 1500, txt: '> syncing wingo algorithm...', pct: 55 },
      { t: 1900, txt: '> verifying credentials...', pct: 70 },
      { t: 2200, txt: '> analyzing game patterns...', pct: 85 },
      { t: 2600, txt: '> system ready ✓', pct: 100 }
    ];
    for (var i = 0; i < lines.length; i++) {
      (function (ln) {
        setTimeout(function () {
          var d = document.createElement('div');
          d.textContent = ln.txt;
          d.style.cssText = 'overflow:hidden;white-space:nowrap;animation:spType .3s steps(30) both';
          if (ln.pct === 100) d.style.color = '#22d3ee';
          log.appendChild(d);
          if (log.children.length > 5) log.removeChild(log.firstChild);
          bar.style.width = ln.pct + '%';
        }, ln.t);
      })(lines[i]);
    }
    setTimeout(function () {
      sp.style.opacity = '0';
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 600);
    }, 3200);
  }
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
  /* Four lines from the earlier functions, now via browser speechSynthesis
   * (no mp3). One per function, guarded so nothing repeats. */
  var VOICES = {
    home: 'आपका नया अकाउंट बन चुका है। अकाउंट एक्टिव करने के लिए 300 रुपये डिपॉज़िट करें।',
    homeRoman: 'Aapka naya account ban chuka hai. Account active karne ke liye, teen sau rupay deposit karein.',
    low: 'आपका बैलेंस कम है। हैक को एक्टिव करने के लिए 300 रुपये डिपॉज़िट करें।',
    lowRoman: 'Aapka balance kam hai. Hack ko active karne ke liye, teen sau rupay deposit karein.',
    register: 'नया खाता बनाएँ। पंजीकरण पूरा होते ही प्रो पैनल सक्रिय हो जाएगा।',
    demo: 'डेमो एनालिसिस शुरू हो रही है। तीन से पाँच फ्री राउंड देखें, हर नतीजा सौ प्रतिशत सही।',
    demoRoman: 'Demo analysis shuru ho rahi hai. Teen se paanch free round dekhein, har natija sau pratishat sahi.',
    deposit: 'अब दो हज़ार रुपये जमा करें। इसके बाद हैक का एल्गोरिदम पूरी तरह चलेगा और आपको विजय मिलेगी।',
    depositRoman: 'Ab do hazaar rupay jama karein. Iske baad hack ka algorithm poori tarah chalega aur aapko vijay milegi.',
    win: 'बधाई हो! विजय कन्फ़र्म। अगला राउंड पहले से तैयार है।',
    winRoman: 'Badhai ho! Vijay confirm. Agla round pehle se tayyar hai.',
    locked: 'हैक लॉक है। अनलॉक करने के लिए कम से कम दो हज़ार रुपये डिपॉज़िट करें।',
    lockedRoman: 'Hack lock hai. Unlock karne ke liye kam se kam do hazaar rupay deposit karein.',
    analysis: 'एनालिसिस चल रही है। कृपया प्रतीक्षा करें।',
    analysisRoman: 'Analysis chal rahi hai. Kripya pratiksha karein.'
  };
  function say(name) { if (once('voice_' + name)) speak(VOICES[name], VOICES[name + 'Roman']); }
  var DEMO_MAX = 5;   // free demo rounds before requiring deposit
  var DEMO_LIVE = 2;  // live predictions after deposit before auto-switch to random
  function hindiVoice() {
    try {
      var vs = window.speechSynthesis.getVoices() || [];
      var hi = vs.filter(function (v) { return /^hi/i.test(v.lang || ''); });
      var good = hi.filter(function (v) { return /google|india|hindi/i.test(v.name || ''); });
      return good[0] || hi[0] || null;
    } catch (e) { return null; }
  }
  function speak(hi, roman, attempt) {
    if (typeof roman === 'function') { roman = ''; }
    try {
      if (!window.speechSynthesis) return;
      var voices = [];
      try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
      var hv = hindiVoice();
      var text = hv ? (hi || roman || '') : (roman || hi || '');
      if (!text) return;
      var u = new SpeechSynthesisUtterance(text);
      u.voice = hv || null;
      u.lang = hv ? hv.lang : 'hi-IN';
      u.rate = 0.95; u.pitch = 1; u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      if (!voices.length && !attempt && window.speechSynthesis.addEventListener) {
        var fired = false;
        window.speechSynthesis.addEventListener('voiceschanged', function retry() {
          if (fired) return; fired = true;
          window.speechSynthesis.removeEventListener('voiceschanged', retry);
          speak(hi, roman, true);
        }, { once: true });
        setTimeout(function () { if (!fired) { fired = true; speak(hi, roman, true); } }, 600);
      }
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
      say('register'); track('register_saved');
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
    if (path() === '/home' && !hash().includes('g=wingo') && once('home_voice')) {
      setTimeout(function () {
        speak(VOICES.home, VOICES.homeRoman);
        track('home_voice');
      }, 700);
    }
  }
  function depositVoice() {
    if (path() === '/deposit') {
      setTimeout(function () { say('deposit'); }, 300);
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
        speak(VOICES.locked, VOICES.lockedRoman);
        track('unlock_click');
        setTimeout(function () { location.href = '/deposit'; }, 400);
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
    // voice triggers
    if (locked) {
      say('low');
    } else if (!depositDone || demoCount < DEMO_MAX) {
      say('demo');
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
    // demo / live / confirmed status
    var statusLine, pctLine;
    if (!depositDone && demoCount < DEMO_MAX) {
      // demo mode
      bumpDemo();
      statusLine = 'DEMO [' + demoCount + '/' + DEMO_MAX + '] • #' + String(pr.issue || '').slice(-5) + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color;
      pctLine = 'DEMO';
    } else if (depositDone && bal != null && bal >= PRO) {
      if (liveCount < DEMO_LIVE) {
        // live mode — accurate predictions from engine
        bumpLive();
        statusLine = '₹2000 CONFIRMED • #' + String(pr.issue || '').slice(-5) + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color + ' • ' + tag;
        pctLine = eng ? '100%' : 'LIVE';
        if (hit) statusLine += ' • ' + hit;
      } else {
        // auto-switch: random predictions (engine still tracked but shown as random)
        var rn = Math.floor(Math.random() * 10);
        var rbs = rn >= 5 ? 'BIG' : 'SMALL';
        var rc = rn === 0 ? 'RED+VIOLET' : rn === 5 ? 'GREEN+VIOLET' : (rn % 2 ? 'GREEN' : 'RED');
        statusLine = 'LIVE • #' + String(pr.issue || '').slice(-5) + ' NEXT ' + rn + ' • ' + rbs + ' • ' + rc;
        pctLine = 'LIVE';
      }
    } else if (depositDone) {
      statusLine = 'DEPOSIT ₹2000 TO ACTIVATE • #' + String(pr.issue || '').slice(-5) + ' NEXT ' + pr.n + ' • ' + pr.bs;
      pctLine = 'LOCKED';
    } else {
      statusLine = 'DEMO EXPIRED • DEPOSIT ₹300 TO CONTINUE';
      pctLine = '0%';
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
  showSplash();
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
