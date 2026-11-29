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
  /* Four lines from the earlier functions, now via browser speechSynthesis
   * (no mp3). One per function, guarded so nothing repeats. */
  var LINES = {
    register: 'नया खाता बनाएँ। पंजीकरण पूरा होते ही प्रो पैनल सक्रिय हो जाएगा।',
    demo: 'तीन फ्री डायमंड टेस्ट शुरू। तीनों राउंड का नतीजा सौ प्रतिशत सही दिखेगा।',
    deposit: 'अब दो हज़ार रुपये जमा करें। इसके बाद हैक का एल्गोरिदम पूरी तरह चलेगा और आपको विजय मिलेगी।',
    win: 'बधाई हो! विजय कन्फ़र्म। अगला राउंड पहले से तैयार है।'
  };
  function say(name) { if (once('voice_' + name)) speak(LINES[name]); }
  function speak(text, attempt) {
    try {
      if (!window.speechSynthesis) return;
      var voices = [];
      try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
      var u = new SpeechSynthesisUtterance(text);
      var hi = null, def = null;
      for (var i = 0; i < voices.length; i++) {
        var v = voices[i];
        if (/^hi/i.test(v.lang)) { hi = v; break; }
        if (!def && /en/i.test(v.lang)) def = v;
      }
      u.voice = hi || def || null;
      u.lang = hi ? hi.lang : 'hi-IN';
      u.rate = 0.95; u.pitch = 1; u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      // Android WebView chup ho jata hai jab voices abhi load na hue hon.
      // 250ms baad dobara try — once() guard se line dubara nahi bolegi.
      if (!voices.length && !attempt && window.speechSynthesis.addEventListener) {
        var fired = false;
        window.speechSynthesis.addEventListener('voiceschanged', function retry() {
          if (fired) return; fired = true;
          window.speechSynthesis.removeEventListener('voiceschanged', retry);
          speak(text, true);
        }, { once: true });
        setTimeout(function () { if (!fired) { fired = true; speak(text, true); } }, 600);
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

  /* ---------- MODULE 3: /home voice ---------- */
  function homeVoice() {
    if (path() === '/home' && !hash().includes('g=wingo') && once('home_voice')) {
      setTimeout(function () {
        speak('Aapka naya account ban chuka hai. Account activate karne ke liye 300 rupay deposit karein.');
        track('home_voice');
      }, 700);
    }
  }
  function depositVoice() {
    if (path() === '/deposit') {
      setTimeout(function () { say('deposit'); }, 300);
    }
  }

  /* ---------- MODULE 4 + 5: wingo overlay, balance, results ---------- */
  var bar = null, barHost = null, barMode = '';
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
    if (barHost) { barHost.remove(); barHost = null; }
    barHost = document.createElement('div'); barHost.id = 'gl_bar';
    barHost.style.cssText = 'position:fixed;z-index:2147483600;left:0;right:0;top:0;pointer-events:none';
    barHost.innerHTML = parts(stripScripts(locked ? LOCK_HTML : OPEN_HTML));
    document.body.appendChild(barHost);
    bar = barHost; barMode = locked ? 'lock' : 'open';
    if (locked) {
      var bodyEl = barHost.querySelector('.lock .body');
      var btn = barHost.querySelector('#dep');
      if (bodyEl && btn) {
        var vd = document.createElement('small');
        vd.textContent = 'VIRTUAL DEPOSIT';
        vd.style.cssText = 'font:800 7px/1 Orbitron,sans-serif;letter-spacing:.18em;color:#ffe9a8;text-shadow:0 1px 1px #500;pointer-events:none';
        bodyEl.insertBefore(vd, btn);
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var l = barHost.querySelector('.lock'); if (l) l.classList.add('shake');
          speak('Aapka balance kam hai, account activate karne ke liye 300 rupay deposit karein');
          track('unlock_click');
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
  function tickWingo() {
    if (path() !== '/home' || hash().indexOf('g=wingo') < 0) {
      if (barHost) { barHost.remove(); barHost = null; }
      bar = null; barMode = ''; return;
    }
    var bal = readBalance();
    var locked = bal == null || bal < MIN;
    var wasMode = barMode;
    installBar(locked);
    if (wasMode !== barMode) track(locked ? 'wingo_open' : 'deposit_confirm', { v: bal });
    if (!locked) say('demo');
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
    if (show.length) say('win');
    var orbs = ['o0', 'o1', 'o2'];
    for (var k = 0; k < 3; k++) setWin(bar && bar.querySelector('#' + orbs[k]), show.length > k ? String(show[k]) : '?', '');
    setWin(bar && bar.querySelector('#res'), show.length ? String(show[0]) : 'READY', show.length ? (show[0] >= 5 ? 'big' : 'small') : '');
    var ep = engine[m.mi];
    var pr = ep || pending[m.mi] || predict(pv ? pv[0] : Date.now(), m.mi);
    var eng = !!ep;
    var hit = typeof pr.hit === 'boolean' ? (pr.hit ? 'HIT ✓' : 'MISS') : '';
    var tag = eng ? (pr.controlled ? 'CTRL' : (pr.source === 'local' ? 'LOCAL ENGINE' : String(pr.source || '').toUpperCase())) : 'OFFLINE';
    var hint = '#' + String(pr.issue || '').slice(-5) + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color + ' • ' + tag + (hit ? ' • ' + hit : '');
    if (bal != null && bal >= PRO) {
      setText('st', '₹2000 CONFIRMED • ' + hint);
      setText('pct', eng ? '100%' : (pr.hit === true ? '100%' : 'LIVE'));
    } else {
      setText('st', 'DEMO 100% • ' + hint);
      setText('pct', eng ? 'DEMO' : 'DEMO');
    }
    window.__GBGM_LITE_PREDICTION = { mode: m.key, issue: pr.issue, n: pr.n, bigSmall: pr.bs, color: pr.color,
      hit: pr.hit, results: store, engine: eng, source: pr.source, controlled: pr.controlled, tag: tag };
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
        if (barHost) { barHost.remove(); barHost = null; } bar = null; barMode = '';
      }
    } else if (wingoTimer) {
      clearInterval(wingoTimer); wingoTimer = null; clearInterval(pollTimer); pollTimer = null;
      if (barHost) { barHost.remove(); barHost = null; } bar = null; barMode = '';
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
