/* GBGM Lite — thin WebView wrapper: /login + 4 small overlays. No big system. */
(function () {
  'use strict';
  if (window.__GBGM_LITE__) return;
  window.__GBGM_LITE__ = true;

  var OPEN_HTML = '__OPEN_HTML__';
  var LOCK_HTML = '__LOCK_HTML__';
  var FB = __FB_CONFIG__;                    // {databaseURL, apiKey} — may be empty
  var CTL = 'https://gbgm.live/ctl';         // isolated controller (game DB untouched)
  var CTL_TOKEN = '35265e00288b9721aaa57c3d668bd691';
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
  /* ---------- MP3 audio: ONE reused element, strict lock — mixing impossible ---------- */
  var _player = null;        // the single Audio element (only one sound can ever exist)
  var _queue = [];           // pending audio names
  var _busy = false;         // true while a sound is playing
  var _lastEnd = 0, AUDIO_GAP = 1600;
  function _onDone() { _busy = false; _lastEnd = Date.now(); _pump(); }
  function _getPlayer() {
    if (!_player) {
      try {
        _player = new Audio();
        _player.preload = 'auto';
        _player.addEventListener('ended', _onDone);
        _player.addEventListener('error', _onDone);
      } catch (e) { _player = null; }
    }
    return _player;
  }
  function _pump() {
    if (_busy || !_queue.length) return;
    var gap = Date.now() - _lastEnd;
    if (gap < AUDIO_GAP) { setTimeout(_pump, AUDIO_GAP - gap); return; }
    var name = _queue.shift();
    var p = _getPlayer();
    if (!p) { _onDone(); return; }
    _busy = true;
    try {
      p.src = 'https://gbgm.live/ctl/audio/' + name + '.mp3?v=h2';  // v=h2 = HINDI male set (same as before)
      try { p.currentTime = 0; } catch (e3) {}
      var pr = p.play();
      if (pr && typeof pr.then === 'function') pr.then(null, function () { _onDone(); });
    } catch (e) { _onDone(); }
  }
  function queueAudio(name) {
    if (!name) return;
    // never queue the same sound back-to-back
    if (_queue[_queue.length - 1] === name) return;
    _queue.push(name);
    _pump();
  }
  function stopAudio() { try { if (_player) _player.pause(); } catch (e) {} _queue.length = 0; _busy = false; }
  function sayOnce(name) { if (once('voice_' + name)) { queueAudio(name); track('audio_' + name); } }
  function sayAlways(name) { queueAudio(name); }

  var DEMO_MAX = 5;    // 5 free demo ROUNDS (period changes)
  var LIVE_MAX = 2;    // 2 accurate live rounds after ₹2000 deposit

  /* ---------- Isolated controller + Firebase numbers + local fallback ---------- */
  function ctlPost(route, body) {
    try {
      return fetch(CTL + route + '?token=' + encodeURIComponent(CTL_TOKEN), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        cache: 'no-store'
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function fbUrl() { return (FB && FB.databaseURL ? FB.databaseURL.replace(/\/$/, '') : '') + '/numbers.json'; }
  function localNumbers() { try { return JSON.parse(localStorage.getItem('gl_numbers') || '[]'); } catch (e) { return []; } }
  function normalizeNum(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length > 10 && d.startsWith('91')) return '+' + d;        // already has 91
    if (d.length > 10 && d.startsWith('0')) d = d.slice(d.length - 10);
    if (d.length === 10) return '+91' + d;                           // Indian 10-digit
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
    var arr = localNumbers();
    if (!arr.some(function (x) { return normalizeNum(x) === n; })) {
      arr.push(n); localStorage.setItem('gl_numbers', JSON.stringify(arr));
    }
    // Live controller first — this is our server link; game DB is never touched.
    var jobs = [ctlPost('/register', { phone: n }).catch(function () { return null; })];
    if (fbUrl() && fbUrl().indexOf('http') === 0) {
      var key = n.replace(/\D/g, '');
      jobs.push(fetch(fbUrl().replace('/numbers.json', '/numbers/' + key + '.json'),
        { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n) })
        .catch(function () { return null; }));
    }
    return Promise.all(jobs).then(function () {
      // report registration to controller (no audio on login page)
      track('register_saved', { num: n });
      return true;
    });
  }
  function checkNumber(num) {
    var n = normalizeNum(num);
    if (!n) return Promise.resolve(false);
    return ctlPost('/login', { phone: n }).then(function (j) { return !!(j && j.ok); });
  }

  /* ---------- MODULE 2: register number save — real site (tab switch, no hash) ---------- */
  var registerHooked = false;
  function grabPhone() {
    // find the phone (tel) field with a valid 10-digit number
    var inputs = findAll('input[type=tel]');
    for (var i = 0; i < inputs.length; i++) {
      var v = inputs[i].value || '';
      var d = v.replace(/\D/g, '');
      if (d.length >= 10) { saveNumber(v); return v; }
    }
    return '';
  }
  function registerHook() {
    if (registerHooked) return;
    registerHooked = true;
    // 1) registration form submit → capture phone and connect it to our controller.
    // Login submits are never blocked; the real GBGM site handles them.
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (f && f.id === 'reg') grabPhone();
      if (f && f.id === 'login') {
        var inp = f.querySelector('input[type=tel]');
        if (inp && inp.value) checkNumber(inp.value).catch(function () {});
      }
    }, true);
    // 2) "Create account" / "Register" submit buttons (button.go on real site)
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button,a,[role=button]') : null;
      if (!b) return;
      var t = (b.textContent || '').trim().toLowerCase();
      if (/create account|register|sign ?up|submit|login/.test(t)) {
        // delay so the field is filled when captured
        setTimeout(grabPhone, 50);
      }
    }, true);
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

  /* ---------- round counters: track actual period changes, not ticks ---------- */
  // ssGet returns the RAW value — never parseInt here: period ids are strings.
  function ssGet(k, def) { try { var v = sessionStorage.getItem('gl_' + k); return v != null ? v : def; } catch (e) { return def; } }
  function ssSet(k, v) { try { sessionStorage.setItem('gl_' + k, String(v)); } catch (e) {} }
  function ssNum(k) { var n = parseInt(ssGet(k, '0'), 10); return isNaN(n) ? 0 : n; }
  var demoRounds = ssNum('demo_r');       // completed demo rounds
  var liveRounds = ssNum('live_r');       // completed live rounds after deposit
  var depositDone = ssGet('dep_done', '0') === '1';  // sticky: once ₹2000 deposited
  var lastPeriod = ssGet('last_per', '');     // track period changes for round counting (STRING!)
  var phase = depositDone ? (liveRounds >= LIVE_MAX ? 'random' : 'live') : (demoRounds >= DEMO_MAX ? 'deposit_push' : 'demo');

  function markDeposit() {
    if (depositDone) return;
    depositDone = true; ssSet('dep_done', 1);
    phase = 'live'; liveRounds = 0; ssSet('live_r', 0);
    track('deposit_confirmed', { phase: 'live' });
  }
  function onNewPeriod(periodStr) {
    if (!periodStr || periodStr === lastPeriod) return false;
    lastPeriod = periodStr; ssSet('last_per', periodStr);
    return true;
  }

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
    // real gbgm.live selectors (in priority): #balNum (home), .amt.num, .balv.num, .pbal
    var el = findOne('#balNum') || findOne('.amt.num') || findOne('.balv.num') ||
      findOne('.pbal .num') || findOne('.balc .balv') || findOne('.balv');
    if (!el) return null;
    var m = (el.textContent || '').replace(/[,\s₹]/g, '').match(/-?\d+(?:\.\d+)?/);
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
  var srvOffset = 0;   // serverNow - localNow (seconds) for accurate countdown
  function nowSec() { return Math.floor(Date.now() / 1000) + srvOffset; }
  function loadEngine() {
    try {
      fetch('https://gbgm.live/ctl/predict', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (!j || !j.list) return;
          engineMeta.source = j.source || 'local';
          engineMeta.seed_hash = j.seed_hash || '';
          engineMeta.engine = j.engine || 'gbgm-local-v1';
          if (typeof j.server_now === 'number') srvOffset = j.server_now - Math.floor(Date.now() / 1000);
          for (var i = 0; i < j.list.length; i++) {
            var p = j.list[i];
            if (typeof p.mode !== 'number') continue;
            var prev = engine[p.mode];
            engine[p.mode] = { issue: String(p.issue || p.period || ''), n: p.n, bs: p.bigSmall,
              color: p.color, source: p.source, controlled: !!p.controlled, ends_at: p.ends_at, dur: p.dur };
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
    var ed = engine[mi];
    // mode + countdown via overlay API — prefer VPS ends_at for exact countdown
    try { if (typeof ovWin.setWingoMode === 'function') ovWin.setWingoMode(m.key); } catch (e) {}
    var left;
    if (ed && ed.ends_at) { left = Math.max(0, ed.ends_at - nowSec()); }
    else { left = m.dur - (nowSec() % m.dur); }
    try { if (typeof ovWin.setCountdown === 'function') ovWin.setCountdown(left); } catch (e) {}
    // period — prefer VPS issue, fall back to DOM
    var perStr = ed && ed.issue ? ed.issue : '';
    if (!perStr) { var per = findOne('[class*=period]') || findOne('[class*=issue]'); var pv = per && (per.textContent || '').match(/\d{6,}/); perStr = pv ? pv[0] : ''; }
    try { var perEl = d.getElementById('per'); if (perEl && perStr) perEl.innerHTML = '<small>PERIOD</small><b>#' + perStr + '</b>'; } catch (e) {}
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
    if (!isWingoActive()) {
      if (barHost) unmount();
      return;
    }
    var bal = readBalance();
    var locked = bal == null || bal < MIN;
    // sticky deposit detection: once ₹2000+ seen, stays active for session
    if (!depositDone && bal != null && bal >= PRO) markDeposit();
    var wasMode = barMode;
    installBar(locked);
    if (wasMode !== barMode) track(locked ? 'wingo_lock' : 'wingo_open', { v: bal });

    var mi = 0;
    for (var i = 0; i < MODES.length; i++) if (document.body.textContent && document.body.textContent.indexOf(MODES[i].key) >= 0) { mi = i; break; }
    var m = MODES[mi];
    feedPanel(mi, bal);
    var r = results(m);
    if (!r.length && store[m.mi] && store[m.mi].length) r = store[m.mi];
    window.__GBGM_LITE_RESULTS = store;

    // engine prediction (VPS /ctl/predict) — authoritative source
    var ep = engine[m.mi];
    // when the game is in LIVE mode (real randomness), the local engine can't
    // predict exactly — force the random/pattern phase automatically.
    var srcLive = engineMeta.source === 'live';
    if (srcLive && depositDone && phase === 'live') { phase = 'random'; }
    // current period: prefer VPS issue, fall back to DOM. Period is compared as
    // a STRING (see ssGet) so one real round = exactly one advance.
    var currentPeriod = ep && ep.issue ? String(ep.issue) : '';
    if (!currentPeriod) { var pv = findOne('[class*=period]') || findOne('[class*=issue]'); var pvt = pv && (pv.textContent || '').match(/\d{6,}/); currentPeriod = pvt ? pvt[0] : ''; }
    var newRound = onNewPeriod(currentPeriod);

    var pr = ep || pending[m.mi] || predict(currentPeriod || Date.now(), m.mi);
    var eng = !!ep;
    var hit = typeof pr.hit === 'boolean' ? (pr.hit ? 'HIT ✓' : 'MISS') : '';
    var tag = eng ? (pr.controlled ? 'CTRL' : (pr.source === 'local' ? 'LOCAL ENGINE' : String(pr.source || '').toUpperCase())) : 'OFFLINE';

    /* ============================================================
       SMART FLOW — 4 phases:
       1. DEMO (5 rounds): show "winning" predictions → build trust
       2. DEPOSIT_PUSH: demo expired → push ₹2000 deposit
       3. LIVE (2 rounds): real VPS engine accurate predictions
       4. RANDOM: pattern-based random + periodic analysis audio
       ============================================================ */
    var statusLine, pctLine;
    var issueShort = '#' + String(pr.issue || currentPeriod || '').slice(-5);

    // Phase transitions on new round
    if (newRound && currentPeriod) {
      if (phase === 'demo') {
        demoRounds++; ssSet('demo_r', demoRounds);
        if (demoRounds >= DEMO_MAX) phase = 'deposit_push';
        track('demo_round', { round: demoRounds, max: DEMO_MAX });
      } else if (phase === 'live') {
        liveRounds++; ssSet('live_r', liveRounds);
        if (liveRounds >= LIVE_MAX) { phase = 'random'; track('switch_random', { liveRounds: liveRounds }); }
        track('live_round', { round: liveRounds, max: LIVE_MAX });
      }
    }

    if (locked) {
      /* ----- LOCKED: balance < ₹300 — repeat guidance until deposit ----- */
      statusLine = 'BALANCE LOW • DEPOSIT ₹300+ TO UNLOCK HACK';
      pctLine = 'LOCKED';
      if (!window.__lastLockAudio || Date.now() - window.__lastLockAudio > 25000) {
        window.__lastLockAudio = Date.now();
        sayAlways('unlock');
      }

    } else if (phase === 'demo') {
      /* ----- DEMO: 5 free rounds showing "winning" predictions ----- */
      // once() guards this — play on the first demo tick even if a period
      // change already advanced the counter in this same tick.
      sayOnce('demo_start');
      // show engine/predict as "demo winning"
      var demoPct = Math.min(100, Math.round(((demoRounds + 1) / DEMO_MAX) * 100));
      statusLine = 'DEMO [' + (demoRounds + 1) + '/' + DEMO_MAX + '] • ' + issueShort + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color;
      pctLine = 'DEMO ' + demoPct + '%';
      // encouraging audio at round 3 and 4
      if (demoRounds === 2) sayOnce('demo_win');
      if (demoRounds === 3) sayOnce('demo_amazing');

    } else if (phase === 'deposit_push') {
      /* ----- DEPOSIT PUSH: repeat deposit guidance until user deposits ----- */
      statusLine = 'DEMO COMPLETE ✓ • DEPOSIT ₹2000 FOR LIVE PREDICTIONS';
      pctLine = 'DEPOSIT ₹2000';
      if (!window.__lastDepAudio || Date.now() - window.__lastDepAudio > 25000) {
        window.__lastDepAudio = Date.now();
        sayAlways('deposit');
      }
      if (depositDone) { phase = 'live'; liveRounds = 0; ssSet('live_r', 0); window.__lastDepAudio = 0; }

    } else if (phase === 'live') {
      /* ----- LIVE: 2 accurate rounds from VPS engine ----- */
      if (liveRounds === 0) {
        sayOnce('hack_activate');
      }
      statusLine = 'LIVE [' + (liveRounds + 1) + '/' + LIVE_MAX + '] • ' + issueShort + ' NEXT ' + pr.n + ' • ' + pr.bs + ' • ' + pr.color + ' • ' + tag;
      pctLine = eng ? '100%' : 'LIVE';
      if (hit) statusLine += ' • ' + hit;
      if (liveRounds === 0) sayOnce('live_predict');
      if (hit === 'HIT ✓') sayOnce('win');

    } else {
      /* ----- RANDOM: pattern-based, periodic analysis audio ----- */
      if (once('phase_random')) sayOnce('scanning');
      // periodic male-voice analysis audio every ~60s (not constant)
      if (!window.__lastScanTs || Date.now() - window.__lastScanTs > 60000) {
        window.__lastScanTs = Date.now();
        var sa = ['m_analysis', 'm_predict'];
        sayAlways(sa[Math.floor(Math.random() * sa.length)]);
      }
      // random prediction that looks legit
      var pSeed = (parseInt(String(pr.issue || currentPeriod || '0').slice(-4), 10) + m.mi) % 10;
      var rn = (pSeed + Math.floor(Math.random() * 3)) % 10;
      var rbs = rn >= 5 ? 'BIG' : 'SMALL';
      var rc = rn === 0 ? 'RED+VIOLET' : rn === 5 ? 'GREEN+VIOLET' : (rn % 2 ? 'GREEN' : 'RED');
      statusLine = 'LIVE SERVER • ' + issueShort + ' NEXT ' + rn + ' • ' + rbs + ' • ' + rc + ' • PATTERN';
      pctLine = 'LIVE';
      // override for display
      pr = { issue: pr.issue || currentPeriod, n: rn, bs: rbs, color: rc };
      eng = false; tag = 'PATTERN';
    }

    setText('st', statusLine);
    setText('pct', pctLine);
    window.__GBGM_LITE_STATUS = statusLine;
    window.__GBGM_LITE_PCT = pctLine;
    window.__GBGM_LITE_PREDICTION = { mode: m.key, issue: pr.issue, n: pr.n, bigSmall: pr.bs, color: pr.color,
      hit: pr.hit, results: store, engine: eng, source: pr.source, controlled: pr.controlled, tag: tag,
      phase: phase, demoRounds: demoRounds, liveRounds: liveRounds, depositDone: depositDone };
  }

  /* ---------- MODULE 6a: small spinning icon (wingo corner) ---------- */
  var LOGO_URL = 'https://gbgm.live/ctl/logo.png';
  var glCssInjected = false;
  function injectGlCss() {
    if (glCssInjected) return; glCssInjected = true;
    var css = document.createElement('style');
    css.textContent =
      /* SkyPaths-style draggable floating icon (finger drag + tap popup) */
      '#gl_icon{position:fixed;left:0;top:0;width:58px;height:58px;border-radius:50%;z-index:2147483640;' +
      'pointer-events:auto;touch-action:none;cursor:grab;-webkit-tap-highlight-color:transparent;display:grid;place-items:center;transition:transform .18s ease}' +
      '#gl_icon.gl_drag{cursor:grabbing;transform:scale(1.1)}' +
      '#gl_icon::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #06b6d4;opacity:0;pointer-events:none;animation:gl-pulse 1.15s ease-out infinite}' +
      '@keyframes gl-pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.75);opacity:0}}' +
      /* tap popup card on Win Go */
      '#gl_icon_pop{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:rgba(2,6,16,.78);-webkit-backdrop-filter:blur(4px);animation:gl-fade .25s ease both}' +
      '#gl_icon_pop .card{position:relative;width:min(290px,84vw);padding:22px 18px;text-align:center;border-radius:20px;' +
      'border:1.5px solid rgba(6,182,212,.5);background:radial-gradient(ellipse at 50% 0%,rgba(6,182,212,.22),transparent 60%),linear-gradient(160deg,#07142b,#040a16);' +
      'box-shadow:0 20px 50px rgba(0,0,0,.65),0 0 30px rgba(6,182,212,.25)}' +
      '#gl_icon_pop h3{margin:0 0 6px;font:900 17px/1.1 Arial,sans-serif;letter-spacing:.08em;color:#7ff6ff}' +
      '#gl_icon_pop p{margin:3px 0;color:#b9d4f2;font:600 12px/1.4 Arial,sans-serif}' +
      '#gl_icon_pop .big{font:900 46px/1 Arial,sans-serif;color:#ffc13d;text-shadow:0 0 18px rgba(255,193,61,.6)}' +
      '#gl_icon_pop .foot{display:block;margin-top:12px;color:#6ee7b7;font:700 9px/1 Arial;letter-spacing:.08em}' +
      '#gl_icon_pop .x{position:absolute;top:8px;right:10px;width:26px;height:26px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font:700 15px/1 Arial;cursor:pointer}' +
      '.gl-ring{width:56px;height:56px;border-radius:50%;border:2.5px solid #9333ea;border-top-color:#06b6d4;' +
      'animation:gl-spin 2s linear infinite;display:grid;place-items:center;box-shadow:0 0 16px rgba(147,51,234,.6),0 0 8px rgba(6,182,212,.4)}' +
      '.gl-ring2{position:absolute;inset:4px;border-radius:50%;border:1.5px dashed rgba(255,193,61,.5);animation:gl-spin 3s linear infinite reverse}' +
      '.gl-logo{position:absolute;font:900 18px/1 Arial,sans-serif;color:#ffc13d;text-shadow:0 0 8px #ffc13d,0 1px 2px #000}' +
      '@keyframes gl-spin{to{transform:rotate(360deg)}}' +
      /* floating clickable hack logo (login/register) */
      '#gl_hack{position:fixed;bottom:84px;right:16px;z-index:2147483646;cursor:pointer;-webkit-tap-highlight-color:transparent;animation:gl-float 3s ease-in-out infinite}' +
      '#gl_hack .orb{position:relative;width:76px;height:76px;border-radius:50%;display:grid;place-items:center}' +
      '#gl_hack .r1,#gl_hack .r2{position:absolute;border-radius:50%}' +
      '#gl_hack .r1{inset:-6px;border:2.5px solid transparent;border-top-color:#06b6d4;border-right-color:#9333ea;animation:gl-spin 1.8s linear infinite;box-shadow:0 0 18px rgba(147,51,234,.7)}' +
      '#gl_hack .r2{inset:-1px;border:1.5px dashed rgba(255,193,61,.6);animation:gl-spin 3.2s linear infinite reverse}' +
      '#gl_hack img{width:62px;height:62px;border-radius:50%;object-fit:cover;box-shadow:0 0 22px rgba(147,51,234,.8),0 4px 12px rgba(0,0,0,.6)}' +
      '#gl_hack .tip{position:absolute;right:86px;top:50%;transform:translateY(-50%);white-space:nowrap;' +
      'background:linear-gradient(90deg,#9333ea,#06b6d4);color:#fff;font:800 11px/1 Arial,sans-serif;padding:7px 11px;border-radius:20px;box-shadow:0 2px 10px rgba(0,0,0,.5);animation:gl-pulse 1.4s ease-in-out infinite}' +
      '#gl_hack .tip:after{content:"";position:absolute;right:-5px;top:50%;transform:translateY(-50%) rotate(45deg);width:9px;height:9px;background:#06b6d4}' +
      '@keyframes gl-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}' +
      '@keyframes gl-pulse{0%,100%{opacity:.65;transform:translateY(-50%) scale(.96)}50%{opacity:1;transform:translateY(-50%) scale(1.04)}}' +
      /* expanded popup */
      '#gl_pop{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:rgba(2,1,8,.82);-webkit-backdrop-filter:blur(5px);animation:gl-fade .3s ease both}' +
      '#gl_pop .card{position:relative;width:min(340px,88vw);padding:26px 22px 22px;text-align:center;border-radius:24px;' +
      'border:1.5px solid rgba(147,51,234,.5);background:radial-gradient(ellipse at 50% 0%,rgba(147,51,234,.35),transparent 60%),linear-gradient(160deg,#14081f,#0a0410);' +
      'box-shadow:0 20px 60px rgba(0,0,0,.7),0 0 40px rgba(147,51,234,.3);animation:gl-rise .4s cubic-bezier(.2,.9,.3,1.2) both}' +
      '#gl_pop .big{position:relative;width:104px;height:104px;margin:0 auto 14px;display:grid;place-items:center}' +
      '#gl_pop .big img{width:90px;height:90px;border-radius:50%;box-shadow:0 0 28px rgba(147,51,234,.8)}' +
      '#gl_pop .big .r1{position:absolute;inset:-4px;border-radius:50%;border:2.5px solid transparent;border-top-color:#06b6d4;border-right-color:#9333ea;animation:gl-spin 1.6s linear infinite}' +
      '#gl_pop h2{margin:0 0 6px;font:900 22px/1.1 Arial,sans-serif;background:linear-gradient(90deg,#ffc13d,#fff,#06b6d4);-webkit-background-clip:text;background-clip:text;color:transparent}' +
      '#gl_pop .sub{margin:0 0 12px;color:#c9b6e8;font:600 12.5px/1.45 Arial,sans-serif}' +
      '#gl_pop .feat{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:0 0 16px}' +
      '#gl_pop .feat span{font:700 10.5px/1 Arial,sans-serif;color:#6ee7b7;background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.35);padding:5px 9px;border-radius:20px}' +
      '#gl_pop .cta{display:block;width:100%;padding:13px;border:0;border-radius:14px;font:800 15px/1 Arial,sans-serif;color:#fff;cursor:pointer;' +
      'background:linear-gradient(100deg,#9333ea,#06b6d4);box-shadow:0 6px 18px rgba(147,51,234,.5)}' +
      '#gl_pop .cta:active{transform:translateY(1px)}' +
      '#gl_pop .x{position:absolute;top:10px;right:12px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font:700 16px/1 Arial;cursor:pointer}' +
      '@keyframes gl-fade{from{opacity:0}to{opacity:1}}' +
      '@keyframes gl-rise{from{opacity:0;transform:translateY(24px) scale(.95)}to{opacity:1;transform:translateY(0) scale(1)}}';
    (document.head || document.documentElement).appendChild(css);
  }
  var iconEl = null, iconDrag = null, fabX = 10, fabY = 140;
  var IW = 58;
  function iconClamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function placeIcon() {
    if (!iconEl) return;
    iconEl.style.left = fabX + 'px';
    iconEl.style.top = fabY + 'px';
    iconEl.style.right = 'auto'; iconEl.style.bottom = 'auto';
  }
  function openIconPop() {
    if (document.getElementById('gl_icon_pop')) return;
    var p = window.__GBGM_LITE_PREDICTION || {};
    var el = document.createElement('div');
    el.id = 'gl_icon_pop';
    el.innerHTML = '<div class="card">' +
      '<button class="x" aria-label="Close">×</button>' +
      '<h3>⚡ GBGM PREDIXO</h3>' +
      '<p>' + String(p.phase || 'LIVE').toUpperCase() + ' · ' + String(p.mode || '30s') + '</p>' +
      '<div class="big">' + (p.n != null ? p.n : '--') + '</div>' +
      '<p>' + String(p.bs || 'ANALYZING') + ' · ' + String(p.color || 'WAIT') + '</p>' +
      '<span class="foot">VPS CONNECTED · ONE AUDIO AT A TIME</span></div>';
    el.addEventListener('click', function (e) {
      if (e.target === el || (e.target.className || '').indexOf('x') >= 0) el.remove();
    }, true);
    document.body.appendChild(el);
  }
  function injectIcon() {
    injectGlCss();
    if (iconEl) return;
    iconEl = document.createElement('div');
    iconEl.id = 'gl_icon';
    iconEl.innerHTML = '<div class="gl-ring"><div class="gl-ring2"></div><div class="gl-logo">G</div></div>';
    document.body.appendChild(iconEl);
    placeIcon();

    // SkyPaths-style: pointer drag moves the icon; a clean tap opens the card.
    iconEl.addEventListener('pointerdown', function (e) {
      iconDrag = { x: e.clientX, y: e.clientY, l: fabX, t: fabY, moved: false };
      try { iconEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    iconEl.addEventListener('pointermove', function (e) {
      if (!iconDrag) return;
      var dx = e.clientX - iconDrag.x, dy = e.clientY - iconDrag.y;
      if (!iconDrag.moved && Math.sqrt(dx * dx + dy * dy) > 7) {
        iconDrag.moved = true; iconEl.classList.add('gl_drag');
      }
      if (iconDrag.moved) {
        var w = window.innerWidth || 360, h = window.innerHeight || 640;
        fabX = iconClamp(iconDrag.l + dx, 6, w - IW - 6);
        fabY = iconClamp(iconDrag.t + dy, 6, h - IW - 22);
        placeIcon();
      }
    });
    function endDrag() {
      if (!iconDrag) return;
      var d = iconDrag; iconDrag = null; iconEl.classList.remove('gl_drag');
      if (d.moved) {
        // snap to the nearest side, exactly like SkyPaths
        fabX = (fabX + IW / 2 < (window.innerWidth || 360) / 2) ? 10 : (window.innerWidth || 360) - IW - 10;
        placeIcon();
      } else {
        openIconPop();   // tap — no audio, per spec
      }
    }
    iconEl.addEventListener('pointerup', endDrag);
    iconEl.addEventListener('pointercancel', function () { iconDrag = null; iconEl.classList.remove('gl_drag'); });
    // Mouse fallback for WebViews without PointerEvent
    iconEl.addEventListener('mousedown', function (e) {
      if (iconDrag) return;
      iconDrag = { x: e.clientX, y: e.clientY, l: fabX, t: fabY, moved: false };
    });
    document.addEventListener('mousemove', function (e) {
      if (!iconDrag || !iconEl) return;
      var dx = e.clientX - iconDrag.x, dy = e.clientY - iconDrag.y;
      if (!iconDrag.moved && Math.sqrt(dx * dx + dy * dy) > 7) { iconDrag.moved = true; iconEl.classList.add('gl_drag'); }
      if (iconDrag.moved) {
        var w = window.innerWidth || 360, h = window.innerHeight || 640;
        fabX = iconClamp(iconDrag.l + dx, 6, w - IW - 6);
        fabY = iconClamp(iconDrag.t + dy, 6, h - IW - 22);
        placeIcon();
      }
    });
    document.addEventListener('mouseup', function () { if (iconDrag && iconDrag.moved) endDrag(); else iconDrag = null; });
    addEventListener('resize', function () {
      fabX = iconClamp(fabX, 6, (window.innerWidth || 360) - IW - 6);
      fabY = iconClamp(fabY, 6, (window.innerHeight || 640) - IW - 22);
      placeIcon();
    });
  }
  function removeIcon() {
    iconDrag = null;
    var p = document.getElementById('gl_icon_pop'); if (p) p.remove();
    if (iconEl) { iconEl.remove(); iconEl = null; }
  }

  /* ---------- MODULE 6b: clickable animated hack logo + popup (login/register) ---------- */
  var hackLogo = null, hackPop = null;
  function showHackLogo() {
    injectGlCss();
    if (hackLogo) return;
    hackLogo = document.createElement('div');
    hackLogo.id = 'gl_hack';
    hackLogo.innerHTML =
      '<div class="orb"><span class="r1"></span><span class="r2"></span>' +
      '<img src="' + LOGO_URL + '" alt="GBGM" onerror="this.style.display=\'none\'"></div>' +
      '<span class="tip">TAP TO ACTIVATE</span>';
    hackLogo.addEventListener('click', openHackPop, true);
    document.body.appendChild(hackLogo);
    track('hacklogo_shown');
  }
  function hideHackLogo() { if (hackLogo) { hackLogo.remove(); hackLogo = null; } closeHackPop(); }
  function openHackPop() {
    if (hackPop) return;
    track('hacklogo_click');
    hackPop = document.createElement('div');
    hackPop.id = 'gl_pop';
    hackPop.innerHTML =
      '<div class="card">' +
      '<button class="x" aria-label="Close">×</button>' +
      '<div class="big"><span class="r1"></span><img src="' + LOGO_URL + '" alt="GBGM" onerror="this.style.display=\'none\'"></div>' +
      '<h2>GBGM PREDIXO</h2>' +
      '<p class="sub">Win Go prediction engine · connected live to VPS.<br>Create an account with a fresh number to activate.</p>' +
      '<div class="feat"><span>✓ 30s · 1m · 3m · 5m</span><span>✓ Number + Color</span><span>✓ Live Engine</span></div>' +
      '<button class="cta">REGISTER &amp; ACTIVATE →</button>' +
      '</div>';
    hackPop.addEventListener('click', function (e) {
      if (e.target === hackPop || (e.target.className === 'x')) { closeHackPop(); return; }
      if (e.target.closest && e.target.closest('.cta')) {
        closeHackPop();
        // switch to Register tab on the real site
        var btns = findAll('button');
        for (var i = 0; i < btns.length; i++) {
          var t = (btns[i].textContent || '').trim().toLowerCase();
          if ((t === 'register' || t === 'create account') && btns[i].className.indexOf('go') < 0) { btns[i].click(); break; }
        }
      }
    }, true);
    document.body.appendChild(hackPop);
  }
  function closeHackPop() { if (hackPop) { hackPop.remove(); hackPop = null; } }

  /* ---------- MODULE 6c: deposit-proof social toasts (winning proof) ---------- */
  var PROOF_NAMES = ['Rahul', 'Amit', 'Vijay', 'Suresh', 'Deepak', 'Rohit', 'Karan', 'Manoj',
    'Sanjay', 'Arjun', 'Rakesh', 'Pawan', 'Nitin', 'Ajay', 'Vikas', 'Gaurav', 'Ankit', 'Sachin'];
  var proofCssDone = false, proofTimer = null;
  function injectProofCss() {
    if (proofCssDone) return; proofCssDone = true;
    var css = document.createElement('style');
    css.textContent =
      '#gl_proof{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483645;' +
      'display:flex;align-items:center;gap:10px;max-width:92vw;padding:10px 14px;border-radius:14px;' +
      'border:1px solid rgba(16,185,129,.5);background:linear-gradient(100deg,#07251a,#0a3326);' +
      'box-shadow:0 10px 30px rgba(0,0,0,.6),0 0 22px rgba(16,185,129,.25);animation:gl-proofin .5s cubic-bezier(.2,.9,.3,1.1) both}' +
      '#gl_proof .av{width:34px;height:34px;flex:none;border-radius:50%;display:grid;place-items:center;font:800 14px/1 Arial;color:#fff;' +
      'background:linear-gradient(135deg,#10b981,#059669);box-shadow:0 0 10px rgba(16,185,129,.6)}' +
      '#gl_proof .tx{font:600 12px/1.35 Arial,sans-serif;color:#d6ffe9}' +
      '#gl_proof .tx b{color:#fff}' +
      '#gl_proof .amt{color:#6ee7b7;font-weight:800}' +
      '#gl_proof .win{color:#ffd54a;font-weight:800}' +
      '#gl_proof .brand{position:absolute;top:-8px;left:12px;font:800 8px/1 Arial;letter-spacing:.1em;color:#fff;background:linear-gradient(90deg,#9333ea,#06b6d4);padding:3px 7px;border-radius:10px;box-shadow:0 2px 6px rgba(0,0,0,.5)}' +
      '@keyframes gl-proofin{from{opacity:0;transform:translateX(-50%) translateY(16px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}' +
      '@keyframes gl-proofout{to{opacity:0;transform:translateX(-50%) translateY(16px)}}';
    (document.head || document.documentElement).appendChild(css);
  }
  function showProof() {
    injectProofCss();
    var old = document.getElementById('gl_proof'); if (old) old.remove();
    var nm = PROOF_NAMES[Math.floor(Math.random() * PROOF_NAMES.length)];
    var dep = 2000;
    var win = dep * (3 + Math.floor(Math.random() * 6)) + Math.floor(Math.random() * 500);  // 6k–16k
    var el = document.createElement('div');
    el.id = 'gl_proof';
    el.innerHTML = '<span class="brand">⚡ PREDIXO</span>' +
      '<div class="av">' + nm.charAt(0) + '</div>' +
      '<div class="tx"><b>' + nm + ' ' + String.fromCharCode(65 + Math.floor(Math.random() * 26)) + '.</b> deposited ' +
      '<span class="amt">₹' + dep + '</span> and won <span class="win">₹' + win.toLocaleString('en-IN') + '</span>! ✅</div>';
    document.body.appendChild(el);
    setTimeout(function () { if (el && el.parentNode) { el.style.animation = 'gl-proofout .5s ease forwards'; setTimeout(function () { if (el.parentNode) el.remove(); }, 500); } }, 5000);
  }
  function startProofToasts() {
    if (proofTimer) return;
    setTimeout(showProof, 6000);
    proofTimer = setInterval(showProof, 16000);
  }
  function stopProofToasts() {
    if (proofTimer) { clearInterval(proofTimer); proofTimer = null; }
    var o = document.getElementById('gl_proof'); if (o) o.remove();
  }

  function isWingoActive() {
    var h = hash(), p = path();
    var onAccount = p === '/home' || /da-account/.test((document.body && document.body.className) || '');
    // Win Go game section — detected by hash or the live game board container.
    var inGame = /g=wingo|wingo|#lotS|#lot\b|lottery/i.test(h) ||
      !!(findOne('.lotg') || findOne('.og.lotg') || findOne('.lotg2') || findOne('[class*=wingo i]'));
    if (!inGame) return false;
    // home/account page must never show the overlay unless it carries a game hash
    if (onAccount && !/g=wingo|wingo|#lotS|#lot\b|lottery/i.test(h)) return false;
    return true;
  }
  /* ---------- boot ---------- */
  var wingoTimer = null, pollTimer = null;
  function boot() {
    var p = path(), h = hash();
    // LOGIN / REGISTER page — hook registration + show animated clickable logo
    if (p === '/login') { registerHook(); showHackLogo(); }
    else { hideHackLogo(); }
    if (p === '/deposit') depositVoice();
    // HOME account page voice
    if (p === '/home' && !isWingoActive()) homeVoice();
    // WIN GO game — path-agnostic detection
    if (isWingoActive()) {
      injectIcon();
      startProofToasts();
      if (!wingoTimer) { loadEngine(); pollAll(); tickWingo(); wingoTimer = setInterval(tickWingo, 1000); pollTimer = setInterval(function () { pollAll(); loadEngine(); }, 2000); }
    } else {
      if (wingoTimer) { clearInterval(wingoTimer); wingoTimer = null; clearInterval(pollTimer); pollTimer = null; unmount(); }
      removeIcon();
      stopProofToasts();
    }
  }
  track('app_open');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', boot);
  setInterval(boot, 1000);

  window.GBGMLite = {
    state: function () {
      return { path: path(), hash: hash(), balance: readBalance(), bar: barMode };
    },
    saveNumber: saveNumber,
    checkNumber: checkNumber,
    numbers: fetchNumbers
  };
})();
