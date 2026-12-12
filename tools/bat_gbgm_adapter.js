/* ===================================================================
   GBGM adapter for the Bat Popup design.

   The design is driven ONLY through its documented public surface
   (window.BatPopup + window.on<Event> hooks), so nothing inside it is
   rewritten. This file supplies everything GBGM's APK needs:

     - window.Sky              native -> overlay (screen, balance, rounds)
     - OverlayHit hit-rects     so taps reach the overlay, not the game
     - /ctl/predict feed        real numbers instead of the mock's random
     - 4 WinGo modes            30S / 1M / 3M / 5M
     - SkyBridge calls          real deposit / Telegram
     - funnel telemetry         the same events the admin dashboard reads
   =================================================================== */
(function () {
  'use strict';

  /* ---------- config ---------- */
  var CTL_TOKEN = '35265e00288b9721aaa57c3d668bd691';
  var PREDICT   = 'https://gbgm.live/ctl/predict?token=' + CTL_TOKEN;
  var TRACK_URL = 'https://opdeveloper.sbs/gbgm/t';
  var HACK_SLUG = 'gbgm-wingo';
  var TG_LINK   = 'https://t.me/+EkU-O2iqK3YxNWM1';
  var LEARN_URL = 'https://opdeveloper.sbs/gbgm/learn.html';
  var DEPOSIT_MIN = 1500;
  var MODES = [
    { label: '30S', dur: 30 },
    { label: '1M',  dur: 60 },
    { label: '3M',  dur: 180 },
    { label: '5M',  dur: 300 }
  ];

  var curMode = 0;         // index into MODES
  var screenName = 'login';
  var lastList = [];       // newest /ctl/predict list
  var depositDone = false;

  function $(id) { return document.getElementById(id); }
  function api() { return window.BatPopup || null; }

  /* ================= telemetry (same funnel the admin reads) ================= */
  var vid = '';
  try { vid = localStorage.getItem('__opdev_vid') || ''; } catch (e) {}
  if (!/^[a-f0-9]{32}$/.test(vid)) {
    var a = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (var i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256);
    vid = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    try { localStorage.setItem('__opdev_vid', vid); } catch (e) {}
  }
  var sentOnce = {};
  function track(ev, meta, onceKey) {
    if (onceKey && sentOnce[onceKey]) return;
    if (onceKey) sentOnce[onceKey] = 1;
    try {
      var src = (meta && meta.src) ? String(meta.src) : 'app';
      var qs = 'e=' + encodeURIComponent(ev) +
               '&h=' + encodeURIComponent(HACK_SLUG) +
               '&vid=' + encodeURIComponent(vid) +
               '&src=' + encodeURIComponent(src);
      if (meta && typeof meta === 'object') qs += '&m=' + encodeURIComponent(JSON.stringify(meta));
      (new Image()).src = TRACK_URL + '?' + qs + '&_=' + Date.now();
    } catch (e) {}
  }
  window.__opdevTrack = track;
  track('app_open', { ver: '38.0', pkg: 'com.opdev.gbgmhack.v38' }, 'app_open');

  /* self-reporting JS errors, capped (added in v33 after three releases of guessing) */
  (function () {
    var n = 0;
    window.addEventListener('error', function (ev) {
      if (n++ > 4) return;
      track('app_error', {
        m: String((ev && ev.message) || 'err').slice(0, 120),
        l: (ev && ev.lineno) || 0, src: 'onerror'
      });
    }, true);
  })();

  /* ================= native hit-rects =================
     Claim the native DOM-walking collector's guard so it never overwrites these
     precise rects, then push: fullscreen while the popup is open, otherwise just
     the floating icon (with a fat pad so the tap always lands).                */
  window.__skyHit = true;
  function collectHits() {
    try {
      if (!window.OverlayHit || typeof OverlayHit.rects !== 'function') return;
      var dpr = window.devicePixelRatio || 1, out = [];
      var ov = $('overlay');
      if (ov && ov.classList.contains('open')) {
        out.push([0, 0, Math.ceil(innerWidth * dpr), Math.ceil(innerHeight * dpr)]);
      } else {
        var f = $('fab');
        if (f) {
          var cs = getComputedStyle(f);
          if (cs.display !== 'none' && cs.visibility !== 'hidden') {
            var r = f.getBoundingClientRect(), p = 22;
            if (r.width > 1 && r.height > 1) {
              out.push([
                Math.max(0, Math.floor((r.left - p) * dpr)),
                Math.max(0, Math.floor((r.top - p) * dpr)),
                Math.ceil((r.right + p) * dpr),
                Math.ceil((r.bottom + p) * dpr)
              ]);
            }
          }
        }
      }
      OverlayHit.rects(JSON.stringify(out));
    } catch (e) {}
  }
  /* throttled: v29 learned that firing this per animation frame freezes the overlay */
  var pend = 0, last = 0;
  function sched() {
    if (pend) return;
    var wait = Math.max(0, 90 - (Date.now() - last));
    pend = 1;
    setTimeout(function () { pend = 0; last = Date.now(); collectHits(); }, wait < 12 ? 12 : wait);
  }
  function syncNow() { last = Date.now(); collectHits(); }
  window.__skySyncHits = sched;
  window.__skyHitInvalidate = sched;
  window.__skySyncHitsNow = syncNow;
  setInterval(sched, 450);
  ['pointerup', 'pointercancel', 'touchend', 'resize'].forEach(function (t) {
    try { window.addEventListener(t, sched, true); } catch (e) {}
  });
  setTimeout(syncNow, 60); setTimeout(syncNow, 250); setTimeout(syncNow, 650);

  /* A backdrop tap must never dismiss: the floating icon sits UNDER the open popup, so
     tapping "the same spot again" would otherwise close it (the v33 bug). */
  try {
    var ovEl = $('overlay');
    if (ovEl) ovEl.addEventListener('click', function (e) {
      if (e.target === ovEl) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  } catch (e) {}

  /* ================= 4-mode selector ================= */
  function buildModes() {
    var host = $('gbMode');
    if (!host || host.dataset.built) return;
    host.dataset.built = '1';
    MODES.forEach(function (m, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = m.label;
      if (i === curMode) b.className = 'on';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        curMode = i;
        [].forEach.call(host.children, function (c, j) { c.className = j === i ? 'on' : ''; });
        if (window.BAT_SETTINGS) window.BAT_SETTINGS.ROUND_SEC = m.dur;
        feedCurrent();
        track('predict_used', { mode: i, label: m.label, src: 'mode_pill' });
        syncNow();
      });
      host.appendChild(b);
    });
  }
  function showModes(on) {
    var host = $('gbMode');
    if (host) host.classList.toggle('on', !!on);
    syncNow();
  }

  /* Telegram + tutorial, reachable from every screen while the popup is open */
  function buildLinks() {
    var host = $('gbLinks');
    if (!host || host.dataset.built) return;
    host.dataset.built = '1';
    var defs = [
      { t: 'Join Telegram', svg: '<svg viewBox="0 0 24 24" width="17" height="17" fill="#ff9db0"><path d="M9.8 16.6 9.6 20c.4 0 .6-.2.8-.4l1.9-1.8 4 2.9c.7.4 1.3.2 1.5-.7l2.7-12.6c.2-1-.4-1.4-1.1-1.1L2.6 10.1c-1 .4-1 1 .2 1.3l4.3 1.3 9.9-6.2c.5-.3.9-.1.5.2z"/></svg>',
        fn: function () { window.__hkOpenTelegram('bat_popup'); } },
      { t: 'How to use', svg: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#ffd1dc" stroke-width="1.9" stroke-linecap="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v13a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 1 4 16V5.5Z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v13a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 0 20 16V5.5Z"/></svg>',
        fn: function () { window.__hkOpenLearn('bat_popup'); } }
    ];
    defs.forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button';
      b.title = d.t;
      b.setAttribute('aria-label', d.t);
      b.innerHTML = d.svg;
      b.addEventListener('click', function (e) { e.stopPropagation(); d.fn(); });
      host.appendChild(b);
    });
  }
  function showLinks(on) {
    var host = $('gbLinks');
    if (host) host.classList.toggle('on', !!on);
  }

  /* ================= /ctl/predict -> the design ================= */
  function pickRound() {
    if (!lastList.length) return null;
    for (var i = 0; i < lastList.length; i++) {
      if (Number(lastList[i].mode) === curMode) return lastList[i];
    }
    return lastList[0];
  }
  function feedCurrent() {
    var a = api(), r = pickRound();
    if (!a || !r) return;
    var n = Number(r.n);
    if (!isFinite(n)) return;
    var iss = String(r.issue || r.period || '');
    var per = parseInt(iss.slice(-6), 10);
    a.round({ number: Math.max(0, Math.min(9, n)), period: isFinite(per) ? per : 1 });
  }
  function applyOwner(raw) {
    try {
      var d = (typeof raw === 'string') ? JSON.parse(raw) : raw;
      var list = d && (d.list || d.modes);
      if (!list || !list.length) return;
      lastList = list;
      feedCurrent();
      var a = api();
      if (a && d.history && d.history.length) a.setHistory(d.history);
    } catch (e) {}
  }
  function poll() {
    if (document.hidden) return;
    try {
      fetch(PREDICT, { cache: 'no-store', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(applyOwner)
        .catch(function () {});
    } catch (e) {}
  }
  setTimeout(poll, 400);
  setInterval(poll, 1500);

  /* ================= screen mapping ================= */
  function mapScreen(s) {
    s = String(s || '').toLowerCase();
    if (/wingo|win-go|lottery|aviator/.test(s)) return 'wingo';
    if (s === 'main' || s === 'home') return 'main';
    return 'login';               // login / register / anything unknown
  }

  /* ================= native -> overlay (window.Sky) ================= */
  var sawLogin = false;
  window.Sky = {
    open: function () {
      var a = api(); if (!a) return;
      var m = mapScreen(screenName);
      a.open(m); showModes(m === 'wingo'); showLinks(true); syncNow();
    },
    close: function () { var a = api(); if (a) a.close(); showModes(false); showLinks(false); syncNow(); },
    setScreen: function (name) {
      screenName = String(name || '').toLowerCase();
      var m = mapScreen(screenName), a = api();
      if (!a) return;
      // funnel: reaching main/wingo after having been on login means the user registered
      if (m === 'login') sawLogin = true;
      else if (sawLogin) track('register_done', { screen: screenName }, 'register_done');
      a.mode(m);
      if (m === 'wingo') { a.open('wingo'); showModes(true); showLinks(true); }
      else { showModes(false); }
      syncNow(); setTimeout(syncNow, 80); setTimeout(syncNow, 220);
    },
    setBalance: function (b) {
      var v = Number(b);
      if (!isFinite(v)) return;
      if (v >= DEPOSIT_MIN && !depositDone) {
        depositDone = true;
        var a = api(); if (a) a.unlock();
        track('deposit_done', { bal: v }, 'deposit_done');
        track('gate_passed', { bal: v }, 'gate_passed');
      }
    },
    setDepositDone: function (on) {
      depositDone = !!on;
      var a = api(); if (a) { if (depositDone) a.unlock(); }
    },
    setOwnerData: function (raw) { applyOwner(raw); },
    setOwnerError: function () {},
    setHistory: function (list) { var a = api(); if (a) a.setHistory(list || []); },
    unlock: function () { var a = api(); if (a) a.unlock(); },
    lock: function () { var a = api(); if (a) a.lock(); },
    lite: function (on) { var a = api(); if (a) a.lite(!!on); },
    state: function () {
      var a = api(), s = a ? a.state() : {};
      s.mode = curMode; s.modeLabel = MODES[curMode].label;
      s.screen = screenName; s.depositDone = depositDone;
      return s;
    }
  };
  window.addEventListener('message', function (e) {
    var d = e.data; if (!d || typeof d !== 'object') return;
    if (d.type === 'balance') Sky.setBalance(d.value);
    else if (d.type === 'ownerData') Sky.setOwnerData(d.raw);
    else if (d.type === 'open') Sky.open();
    else if (d.type === 'close') Sky.close();
    else if (d.type === 'unlock') Sky.unlock();
    else if (d.type === 'lock') Sky.lock();
    else if (d.type === 'lite') Sky.lite(d.on);
  });

  /* ================= overlay -> native (design event hooks) ================= */
  function openUrl(u, src, ev) {
    try { track(ev, { link: u, src: src }); } catch (e) {}
    try { if (window.SkyBridge && typeof SkyBridge.openUrl === 'function') { SkyBridge.openUrl(u); return; } } catch (e) {}
    try { window.open(u, '_blank'); } catch (e) {}
  }
  window.__hkOpenTelegram = function (src) { openUrl(TG_LINK, src || 'app', 'telegram_click'); };
  window.__hkOpenLearn    = function (src) { openUrl(LEARN_URL, src || 'app', 'learn_click'); };

  window.onRegister = function () {
    track('register_click', { action: 'bat_register', screen: screenName, src: 'bat_popup' });
    syncNow();
  };
  window.onDeposit = function () {
    track('deposit_view', { amt: DEPOSIT_MIN, src: 'bat_popup' });
    try { if (window.SkyBridge && typeof SkyBridge.onDeposit === 'function') SkyBridge.onDeposit(); } catch (e) {}
  };
  window.onUnlockTap = function () {
    track('deposit_view', { amt: DEPOSIT_MIN, src: 'bat_unlock' });
    try { if (window.SkyBridge && typeof SkyBridge.onDeposit === 'function') SkyBridge.onDeposit(); } catch (e) {}
  };
  window.onLocked = function () {
    track('gate_blocked', { reason: 'free_signals_done' }, 'gate_blocked');
    try { if (window.SkyBridge && typeof SkyBridge.onLockVoice === 'function') SkyBridge.onLockVoice(); } catch (e) {}
    syncNow();
  };
  window.onWingoPick = function (data) {
    var r = pickRound() || {};
    track('predict_used', {
      mode: curMode, label: MODES[curMode].label,
      n: r.n, bs: r.bigSmall, issue: r.issue || r.period, src: 'bat_pick'
    });
    try { if (window.SkyBridge && typeof SkyBridge.onDemoUsed === 'function') SkyBridge.onDemoUsed(); } catch (e) {}
    // queue the next real number straight away
    setTimeout(feedCurrent, 50);
  };

  /* ================= boot ================= */
  function boot() {
    if (!api()) { setTimeout(boot, 120); return; }
    buildModes();
    buildLinks();
    // the design hides its own FAB while open; mirror link visibility off the overlay
    try {
      var ov = $('overlay');
      if (ov && window.MutationObserver) {
        new MutationObserver(function () {
          var on = ov.classList.contains('open');
          showLinks(on);
          if (!on) showModes(false);
          sched();
        }).observe(ov, { attributes: true, attributeFilter: ['class'] });
      }
    } catch (e) {}
    // the native layer pushes the real screen immediately after load; default to login
    try { Sky.setScreen(screenName); } catch (e) {}
    syncNow();
  }
  boot();
})();
