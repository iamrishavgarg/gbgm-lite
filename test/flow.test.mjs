import fs from 'node:fs';
const ROOT = 'C:/Users/RISHAV GARG/Projects/_hacks/gbgm-lite';
const code = fs.readFileSync(ROOT + '/dist/gbgm-lite.js', 'utf8');
const { JSDOM } = await import('file:///C:/Users/RISHAV%20GARG/Projects/_hacks/gbgm-wingo-hack/test/node_modules/jsdom/lib/api.js');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
function check(n, c, d) { results.push({ n, c: !!c }); console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' [' + d + ']' : '')); }

function make(url, html, engineList) {
  const dom = new JSDOM(html || '<!doctype html><html><head></head><body></body></html>', {
    runScripts: 'outside-only', pretendToBeVisual: true, url
  });
  const w = dom.window;
  w.speechSynthesis = { cancel() {}, speak() {} };
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  w.__audios = [];
  w.__calls = [];
  w.Audio = function (initSrc) {
    let _src = initSrc || '';
    const listeners = {};
    const a = {
      volume: 1, preload: '', currentTime: 0, onended: null, onerror: null,
      addEventListener(ev, fn) { listeners[ev] = fn; },
      pause() {},
      play() {
        if (_src) w.__audios.push(_src);
        // simulate the sound finishing -> fire 'ended'
        setTimeout(() => { if (listeners.ended) listeners.ended(); if (a.onended) a.onended(); }, 40);
        return Promise.resolve();
      }
    };
    Object.defineProperty(a, 'src', { set(v) { _src = v; }, get() { return _src; } });
    return a;
  };
  const SRV = Math.floor(Date.now() / 1000);
  w.fetch = (u, opts) => {
    const us = String(u);
    w.__calls.push({ url: us, method: (opts && opts.method) || 'GET', body: opts && opts.body });
    if (us.indexOf('/ctl/register') >= 0 || us.indexOf('/ctl/login') >= 0) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, phone: '919876543210' }) });
    }
    if (us.indexOf('/ctl/predict') >= 0 && engineList) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, engine: 'gbgm-local-v1', source: 'local', server_now: SRV, list: engineList, seed_hash: 'testseed' }) });
    }
    if (us.indexOf('/ctl/config') >= 0) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ min: 300, pro: 2000, source: 'local', ok: true }) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  };
  w.eval(code);
  return w;
}

// 1. LOGIN: no blocking popup, but clickable hack logo shows
let w = make('https://gbgm.live/login', '<!doctype html><html><head></head><body><input type="tel"></body></html>');
await wait(1100);
check('login: no blocking popup', !w.document.getElementById('gl_popup'));
check('login: clickable hack logo shown', !!w.document.getElementById('gl_hack'));
// tapping the logo opens the popup
w.document.getElementById('gl_hack').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(100);
check('login: tap logo opens popup', !!w.document.getElementById('gl_pop'));

// Login form submit must never be intercepted — real GBGM handles the session.
const lw = make('https://gbgm.live/login', '<!doctype html><html><head></head><body><form id="login"><input type="tel" value="9876543210"></form></body></html>');
await wait(100);
lw.document.getElementById('login').dispatchEvent(new lw.Event('submit', { bubbles: true, cancelable: true }));
await wait(300);
check('login: form is never blocked by app', !lw.document.getElementById('gl_pop'));
check('login: number checked on controller', lw.__calls.some(c => /\/ctl\/login/.test(c.url) && /919876543210/.test(String(c.body || ''))), JSON.stringify(lw.__calls.filter(c => /\/ctl\/login/.test(c.url))));

// 2. register via "Create account" button (real site: tab switch, no hash) -> saves +91
w = make('https://gbgm.live/login', '<!doctype html><html><head></head><body><input type="tel"><button class="go">Create account</button></body></html>');
await wait(100);
w.document.querySelector('input[type=tel]').value = '98765 43210';
w.document.querySelector('button.go').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await wait(400);
const nums = JSON.parse(w.localStorage.getItem('gl_numbers') || '[]');
check('register: number saved +91 India', nums.some(n => n === '+919876543210'), JSON.stringify(nums));
check('register: number sent to controller', w.__calls.some(c => /\/ctl\/register/.test(c.url) && /919876543210/.test(String(c.body || ''))), JSON.stringify(w.__calls.filter(c => /\/ctl\//.test(c.url))));

// 3. home: balance read from real selector #balNum
w = make('https://gbgm.live/home', '<!doctype html><html><head></head><body class="da-account"><div class="pbal"><div class="amt num"><small>Rs</small><span id="balNum">0<span class="da-dec">.00</span></span></div></div></body></html>');
await wait(900);
check('home: MP3 audio triggered', w.__audios.some(s => /ctl\/audio/.test(s)), JSON.stringify(w.__audios));
// home page must NOT show the wingo overlay bar
check('home: NO overlay bar (only on Win Go)', !w.document.getElementById('gl_bar'));

// 4. WIN GO detection via #lotS + balance from #balNum, DEMO phase
w = make('https://gbgm.live/index.html#lotS',
  '<!doctype html><html><head></head><body><div class="lotg">Win Go</div><div class="amt num"><small>Rs</small><span id="balNum">500<span class="da-dec">.00</span></span></div></body></html>');
await wait(1300);
let pred = w.__GBGM_LITE_PREDICTION;
check('wingo: detected via #lotS', !!w.document.getElementById('gl_bar'));
check('wingo: balance read (demo not lock)', pred && pred.phase === 'demo', pred?.phase);
check('wingo: demo_start audio', w.__audios.some(s => /demo_start/i.test(s)), JSON.stringify(w.__audios));
check('wingo: small spinning icon', !!w.document.getElementById('gl_icon'));
// icon drifts (has absolute top/left set)
check('wingo: icon moves (top set)', !!(w.document.getElementById('gl_icon') && w.document.getElementById('gl_icon').style.top));

// 5. LOW balance -> lock
w = make('https://gbgm.live/index.html#lotS',
  '<!doctype html><html><head></head><body><div class="lotg">Win Go</div><span id="balNum">150.00</span></body></html>');
await wait(1200);
check('wingo lock: overlay shown', !!w.document.getElementById('gl_bar'));
check('wingo lock: unlock audio', w.__audios.some(s => /unlock/i.test(s)), JSON.stringify(w.__audios));

// 6. deposit page audio
w = make('https://gbgm.live/deposit');
await wait(500);
check('deposit: audio triggered', w.__audios.some(s => /deposit/i.test(s)), JSON.stringify(w.__audios));

// 7. LIVE phase: ₹2000 + VPS engine predictions (exact number + VPS countdown)
const eng = [
  { mode: 0, dur: 30, issue: '59865005', period: 59865005, ends_at: Math.floor(Date.now() / 1000) + 25, n: 7, bigSmall: 'BIG', color: 'RED', source: 'local', controlled: false },
  { mode: 1, dur: 60, issue: '29932503', period: 29932503, ends_at: Math.floor(Date.now() / 1000) + 40, n: 2, bigSmall: 'SMALL', color: 'RED', source: 'ctrl', controlled: true },
  { mode: 2, dur: 180, issue: '9977501', period: 9977501, ends_at: Math.floor(Date.now() / 1000) + 90, n: 0, bigSmall: 'SMALL', color: 'RED + VIOLET', source: 'local', controlled: false },
  { mode: 3, dur: 300, issue: '5986495', period: 5986495, ends_at: Math.floor(Date.now() / 1000) + 150, n: 9, bigSmall: 'BIG', color: 'GREEN', source: 'local', controlled: false }
];
w = make('https://gbgm.live/index.html#lotS',
  '<!doctype html><html><head></head><body><div class="lotg">Win Go</div><span id="balNum">2500.00</span></body></html>', eng);
await wait(1400);
pred = w.__GBGM_LITE_PREDICTION;
check('live: engine exact number', pred && pred.engine === true && pred.n === 7, JSON.stringify(pred));
check('live: depositDone sticky', pred && pred.depositDone === true, pred?.depositDone);
check('live: phase live', pred && pred.phase === 'live', pred?.phase);
check('live: hack_activate audio', w.__audios.some(s => /hack_activate/i.test(s)), JSON.stringify(w.__audios));

// 8. audio never mixes: single Audio element, no two overlapping srcs at once.
// Queue is deduped — same sound not queued back-to-back.
check('audio: single-track (no dup back-to-back)', (function(){
  const seen = w.__audios; let dup = false;
  for (let i = 1; i < seen.length; i++) if (seen[i] === seen[i-1]) dup = true;
  return !dup;
})(), JSON.stringify(w.__audios));

// 9. deposit-proof social toast appears on wingo
w = make('https://gbgm.live/index.html#lotS',
  '<!doctype html><html><head></head><body><div class="lotg">Win Go</div><span id="balNum">2500.00</span></body></html>', eng);
await wait(6400);
check('proof: deposit social toast shown', !!w.document.getElementById('gl_proof'), w.document.getElementById('gl_proof') ? w.document.getElementById('gl_proof').textContent.slice(0,60) : 'none');

// 10. DEMO must advance once per REAL period change, never on every 1s tick.
// (Regression: ssGet used to parseInt() the period string, so string===number
// was always false and the demo burned through all 5 rounds in ~5 seconds.)
const demoEng = [{ mode: 0, dur: 30, issue: '11111999', period: 11111999,
  ends_at: Math.floor(Date.now() / 1000) + 25, n: 3, bigSmall: 'SMALL', color: 'GREEN', source: 'local', controlled: false }];
const dw = make('https://gbgm.live/index.html#lotS',
  '<!doctype html><html><head></head><body><div class="lotg">Win Go</div><span id="balNum">500.00</span></body></html>', demoEng);
await wait(1500);
const d0 = dw.__GBGM_LITE_PREDICTION && dw.__GBGM_LITE_PREDICTION.demoRounds;
await wait(2600); // several ticks, SAME period
const d1 = dw.__GBGM_LITE_PREDICTION && dw.__GBGM_LITE_PREDICTION.demoRounds;
check('demo: no advance on repeated ticks', d0 === d1, d0 + ' -> ' + d1);
demoEng[0].issue = '22222999'; demoEng[0].period = 22222999; // real new round
await wait(2600);
const d2 = dw.__GBGM_LITE_PREDICTION && dw.__GBGM_LITE_PREDICTION.demoRounds;
check('demo: advances on new period only', d2 === d1 + 1, d1 + ' -> ' + d2);

// 11. Every audio URL must use the HINDI male cache-bust (audio kept same)
check('audio: all URLs use Hindi male cache v=h2',
  w.__audios.length > 0 && w.__audios.every(s => /[?&]v=h2/.test(s)), JSON.stringify(w.__audios));

// 12. Splash: versioned audio + explicit stop before navigation + English UI
const splashHtml = fs.readFileSync(ROOT + '/apk-build/assets/splash.html', 'utf8');
check('splash: NO audio at startup', !/new Audio|\.mp3|splashAudio/.test(splashHtml));
check('splash: English UI', /<html lang="en">/.test(splashHtml) && /PREDIXO/.test(splashHtml));
check('splash: navigates to login', /window\.location\.href = 'https:\/\/gbgm\.live\/login'/.test(splashHtml));

// 13. Only the 18 male audio files may be bundled (no old female files)
const bundledAudio = fs.readdirSync(ROOT + '/apk-build/assets/audio').filter(f => /\.mp3$/i.test(f));
check('audio: only 18 male files bundled', bundledAudio.length === 18, String(bundledAudio.length));

// 14. SkyPaths-style floating icon: finger drag moves it and snaps to an edge
const fi = dw.document.getElementById('gl_icon');
if (fi) {
  const mev = (type, x, y) => new dw.MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  const before = fi.style.left;
  fi.dispatchEvent(mev('pointerdown', 100, 200));
  fi.dispatchEvent(mev('pointermove', 260, 200));
  const during = fi.style.left;
  fi.dispatchEvent(mev('pointerup', 260, 200));
  const after = parseInt(fi.style.left, 10);
  check('icon: drag moves under finger', during !== before && parseInt(during, 10) > parseInt(before, 10),
    before + ' -> ' + during);
  check('icon: snaps to nearest edge', after === 10 || after === (dw.innerWidth - 68), String(after));
  // clean tap (no movement) opens the card, with NO audio
  const audBefore = dw.__audios.length;
  fi.dispatchEvent(mev('pointerdown', 260, 200));
  fi.dispatchEvent(mev('pointerup', 260, 200));
  check('icon: tap opens popup', !!dw.document.getElementById('gl_icon_pop'));
  check('icon: tap plays no audio', dw.__audios.length === audBefore, JSON.stringify(dw.__audios.slice(audBefore)));
} else {
  check('icon: drag moves + snaps to edge', false, 'no icon');
  check('icon: tap opens popup', false, 'no icon');
  check('icon: tap plays no audio', false, 'no icon');
}

// 15. English UI text everywhere
check('popup: English copy', code.indexOf('Create an account with a fresh number') > -1);
check('proof: English copy', code.indexOf('deposited ') > -1 && code.indexOf('and won ') > -1);

// 16. v6.0 FINAL: real GBGM register/login/main flow kept; ONLY aviator -> VPS Wingo.
const skyRoot = ROOT + '/tools/sky_gbgm/assets/sky';
const skySplash = fs.readFileSync(skyRoot + '/splash.html', 'utf8');
check('sky splash: silent startup', !/new Audio|\.mp3|Audio\(/.test(skySplash));
check('sky splash: SplashBridge done', /SplashBridge\.done\(\)/.test(skySplash));
check('sky splash: English brand', /<html lang="en">/.test(skySplash) && (/WINGO/.test(skySplash) || /DEVELOPER/.test(skySplash)) && !/BALOCHI/.test(skySplash));

const skyTransparent = fs.readFileSync(skyRoot + '/transparent-path.html', 'utf8');
check('sky real login: transparent touch-pass overlay', /background:transparent/.test(skyTransparent) && /OverlayHit\.rects\('\[\]'\)/.test(skyTransparent));
check('sky real login: no custom card/audio', !/<input|<form|new Audio|\.mp3/.test(skyTransparent));
const skyMain = fs.readFileSync(skyRoot + '/main-path.html', 'utf8');
check('sky main: reference demo/deposit path restored', /onSkyDemo/.test(skyMain) && /onSkyDeposit/.test(skyMain));
check('sky main: English copy only', /DAILY 2 CONFIRMED SIGNALS/.test(skyMain) && !/[\u0600-\u06FF\u0900-\u097F]/.test(skyMain) && !/Pata hai|Deposit ke baad/i.test(skyMain));
check('sky blank overlay: removed from flow', !fs.existsSync(skyRoot + '/blank.html'));

const skyAv = fs.readFileSync(skyRoot + '/wingo-path.html', 'utf8');
check('sky overlay: standalone wingo path exists (no aviator mix)', /id="fab"/.test(skyAv) && /id="card"/.test(skyAv) && /onLockVoice/.test(skyAv) && !/BALOCHI/.test(skyAv));
check('sky overlay: reference shell kept', /id="fab"/.test(skyAv) && /id="card"/.test(skyAv) && /onLockVoice/.test(skyAv));
check('sky overlay: 4 Wingo modes', /WMODES=\['30S','1M','3M','5M'\]/.test(skyAv));
check('sky overlay: VPS prediction parsed', /JSON\.parse\(raw\)/.test(skyAv) && /j\.list/.test(skyAv) && /bigSmall/.test(skyAv));
check('sky overlay: ends_at seconds normalised to ms', /if\(ends>0&&ends<1e12\)ends\*=1000/.test(skyAv));
check('sky overlay: selected mode drives signal', /_wingoMode=mode/.test(skyAv) && /_wingoList\[_wingoMode\]/.test(skyAv));
check('sky overlay: BIG/SMALL + color shown', /r\.n\+' '\+r\.bs/.test(skyAv) && /r\.color/.test(skyAv));
check('sky overlay: transparent touch-pass HUD', /background:transparent/.test(skyAv) && /pointer-events:none/.test(skyAv));
check('sky overlay: native deposit/state bridge', /window\.Sky=/.test(skyAv) && /depositDone/.test(skyAv));
check('sky overlay: finger drag + edge snap', /pointermove/.test(skyAv) && /innerWidth-FW-6/.test(skyAv) && /setPointerCapture/.test(skyAv));
check('sky overlay: mode tap is silent', /_wingoMode=mode/.test(skyAv) && !/_wingoMode=mode[\s\S]{0,120}playVoice/.test(skyAv));
check('sky overlay: English copy only', !/[\u0600-\u06FF\u0900-\u097F]/.test(skyAv) && !/GAAND|MAA CHUD|paisa|HAD SE ZYADA/i.test(skyAv));

const skySmali = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity.smali', 'utf8');
check('sky native: GBGM WebView linked', /gbgm\.live/.test(skySmali) && !/92pak99/.test(skySmali));
check('sky native: Wingo board routes to overlay', /const-string v1, "wingo"/.test(skySmali) && /const-string v1, "lots"/.test(skySmali));
check('sky native: dashboard root maps to main not board', /:sf_main\s+const-string p1, "main"/.test(skySmali) && !/const-string v5, "#\/"/.test(skySmali) && /:sf_board\s+const-string p1, "aviator"/.test(skySmali));
check('sky native: VPS /ctl/predict authoritative', /ctl\/predict\?token=35265e00288b9721aaa57c3d668bd691/.test(skySmali) && !/api\/owner\/aviator\/next/.test(skySmali));
check('sky native: VPS fetch uses browser user agent', /const-string v2, \"User-Agent\"/.test(skySmali) && /Mozilla\/5\.0 \(Linux; Android 13/.test(skySmali));
check('sky native: owner push waits for overlay Sky API', /if\(window\.Sky&&typeof Sky\.setOwnerData==='function'\)Sky\.setOwnerData\(/.test(skySmali));
check('sky native: VPS controller payload accepted', /:cond_legacy/.test(skySmali) && /const-string v3, \"list\"/.test(skySmali) && /Lorg\/json\/JSONObject;->has\(Ljava\/lang\/String;\)Z/.test(skySmali) && !/skyOwner/.test(skySmali));
check('sky native: real GBGM page is the auth screen', /gbgm\.live\/login/.test(skySmali) && /gbgm\.live\/#\//.test(skySmali) && !/login-register-path\.html/.test(skySmali));
check('sky native: overlay unified on every screen (wingo-path.html carries the engine)', /v8\.31: full hack overlay on every screen/.test(skySmali) && !/const-string p1, "transparent-path\.html"/.test(skySmali) && !/const-string p1, "main-path\.html"/.test(skySmali) && /const-string p1, "wingo-path\.html"/.test(skySmali) && !/const-string p1, "bat-path\.html"/.test(skySmali));
check('sky real auth: page fields drive controller', /input\[data-phone\]/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8')) && /\/ctl\//.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8')) && /shaan_auth/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8')));
check('sky real auth: GBGM submit is not blocked', /Do not prevent\/stop: GBGM's own handler/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8')));
check('sky real auth: success enters real dashboard', /location\.origin \+ '\/#\/'/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8')));
const skyBridge = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$skyBridge$1.smali', 'utf8');
const skyBridgeRoute = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8');
check('sky native: legacy auth bridge retained', /appAuth\(Ljava\/lang\/String;\)V/.test(skyBridge) && /api\/index\.php\?r=auth\//.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$skyBridge$1$appAuth$1.smali', 'utf8')));
const skyPhoneStore = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/PhoneStore.smali', 'utf8');
check('sky native: old phone IDs normalized and stored', /PhoneStore;->normalize/.test(skyBridge) && /PhoneStore;->exists/.test(skyBridge) && /PhoneStore;->save/.test(skyPhoneStore));
check('sky native: register phone captured, login checked', /bridge\(\)\.checkLogin\(phone\)/.test(skyBridgeRoute) && /bridge\(\)\.onRegisterAttempt\(phone\)/.test(skyBridgeRoute));
check('sky native: auth guard redirects to real login form', /location\.origin \+ '\/login'/.test(skyBridgeRoute));
check('sky native: app session bypasses auth guard', /__skyAppSession=true/.test(skySmali) && /__skyAppSession===true/.test(skyBridgeRoute));
check('sky native: login callback allows app session', /access\$allowLogin/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$skyBridge$1$checkLogin$1$1.smali', 'utf8')));
check('sky board: markers drive native overlay', /sky:\/\/board/.test(skySmali) && /sky:\/\/noboard/.test(skySmali) && /sky:\/\/board/.test(skyBridgeRoute) && /MutationObserver/.test(skyBridgeRoute));
check('sky board: real Win Go route drives overlay', skyBridgeRoute.indexOf('/\\\\/games\\\\/(wingo|win-go') > -1 && /return pathGame \|\| hashGame;/.test(skyBridgeRoute));
check('sky board: no lobby-tile false positives', !/\.lotg,\.og\.lotg,\.lotg2/.test(skyBridgeRoute) && !/\[class\*=wingo i\]/.test(skyBridgeRoute) && !/querySelectorAll\('\[data-game=/.test(skyBridgeRoute) && !/boardDom/.test(skyBridgeRoute) && !/skyV8 boardcheck/.test(skyBridgeRoute) && !/skyDBG/.test(skyBridgeRoute));
check('sky native: all overlay pushes guard their API', (skySmali.match(/if\(window\.Sky&&typeof Sky\./g) || []).length >= 9);
const skyManifest = fs.readFileSync(ROOT + '/tools/sky_gbgm/AndroidManifest.xml', 'utf8');
check('sky native: v40.0 fresh-install bump (all five markers v40)', /versionCode: 400/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/apktool.yml', 'utf8')) && /versionName: 40\.0/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/apktool.yml', 'utf8')) && /renameManifestPackage: com\.opdev\.gbgmhack\.v40/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/apktool.yml', 'utf8')) && /android:versionCode="400"/.test(skyManifest) && /android:versionName="40\.0"/.test(skyManifest) && /com\.opdev\.gbgmhack\.v40\.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION/.test(skyManifest) && /authorities="com\.opdev\.gbgmhack\.v40\.androidx-startup"/.test(skyManifest) && /hkModalIn/.test(skyAv) && /__skySyncHits/.test(skyAv) && /hkLobbyCard/.test(skyAv) && /patDots/.test(skyAv) && /hkRegGuide/.test(skyAv) && /hkRegCode/.test(skyAv) && /opdeveloper\.sbs\/gbgm\/t/.test(skyAv) && /_v11LockVoiceSent/.test(skyAv) && /shaan_auth/.test(skyBridgeRoute) && /v8\.31: full hack overlay on every screen/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity.smali', 'utf8')));
/* ============ v39 ROLLBACK GUARD: never ship the heavy design AS the overlay ============
   v38 pointed overlayFileForScreen() at the 1.5 MB Bat design. On a real device the app
   froze: that design runs continuous animations (wing flap, bat breathe, eye blink, embers,
   lasers, radar spin) on EVERY screen, layered over the game WebView, and its adapter did
   not carry the engine that lives in wingo-path.html (auth/register bridge, board
   detection, game-skin injection, scroll sync).
   The reference is a DESIGN reference: its look gets applied to wingo-path.html. It must
   never again be loaded as the overlay itself. */
{
  const mainSm = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity.smali', 'utf8');
  const SKY = ROOT + '/tools/sky_gbgm/assets/sky';

  check('v39 rollback: the engine overlay is live and the heavy design is not shipped',
    /const-string p1, "wingo-path\.html"/.test(mainSm) &&
    !/const-string p1, "bat-path\.html"/.test(mainSm) &&
    !fs.existsSync(SKY + '/bat-path.html'));

  check('v39 rollback: no overlay asset is heavy enough to freeze the app',
    fs.readdirSync(SKY)
      .filter(f => f.endsWith('.html'))
      .every(f => fs.statSync(SKY + '/' + f).size < 400000));

  check('v40 red theme: reference palette applied as COLOURS ONLY (no new animation)',
    (() => {
      const i = skyAv.indexOf('v40 RED THEME');
      if (i < 0) return false;
      const raw = skyAv.slice(i, skyAv.indexOf('v37: telemetry pill updater'));
      // drop the prose first: it explains why there is no animation and would otherwise
      // trip the very check it describes. The slice starts mid-comment, so cut to the
      // first close marker, then strip any remaining comments.
      const blk = raw.slice(raw.indexOf('*/') + 2).replace(/\/\*[\s\S]*?\*\//g, '');
      // the reference's reds are in use on the chrome
      const reds = /#ff4d72/.test(blk) && /#a30021/.test(blk) &&
                   /#140409/.test(blk) && /#ff9db0/.test(blk) && /#ffd1dc/.test(blk);
      // and this step must add ZERO runtime cost - that is what froze v38
      const noMotion = !/animation\s*:/.test(blk) && !/transition\s*:/.test(blk) &&
                       !/@keyframes/.test(blk);
      return reds && noMotion;
    })());

  check('v40 red theme: WinGo SEMANTIC colours survive (green/violet = the real draw)',
    /\.hist i\.wg-green\{color:#2bff88!important/.test(skyAv) &&
    /\.hist i\.wg-violet\{color:#c08bff!important/.test(skyAv) &&
    /#core #mult\.cn-green\{background:radial-gradient\(circle at 50% 30%,#56ffa6[^}]*!important/.test(skyAv) &&
    /#core #mult\.cn-violet\{background:radial-gradient\(circle at 50% 30%,#cda0ff[^}]*!important/.test(skyAv));

  check('v39 rollback: the engine the adapter lacked is back in the loaded overlay',
    // auth/register + board detection + game-skin injection all live on the native side
    // and talk to wingo-path.html, so these must stay wired
    /shaan_auth/.test(skyBridgeRoute) &&
    /sky:\/\/board/.test(skySmali) &&
    /onRegisterAttempt/.test(skyBridgeRoute) &&
    /_v11LockVoiceSent/.test(skyAv) && /hkRegGuide/.test(skyAv));
}

check('v37 telemetry pill: SEQ | MOD | PING fed from Sky.state(), no engine coupling',
  /<div class="hkTel" id="hkTel">/.test(skyAv) &&
  /id="hkTelSeq"/.test(skyAv) && /id="hkTelMod"/.test(skyAv) && /id="hkTelPing"/.test(skyAv) &&
  /Sky\.state==='function'\) \? Sky\.state\(\)/.test(skyAv) &&
  /set\('hkTelMod', 'MOD : '/.test(skyAv) &&
  /st\.apiMode \? \(ms \|\| 'LIVE'\) : 'LOCAL'/.test(skyAv) &&
  /#card \.in \.hkTel\{/.test(skyAv));

check('v37 register popup: MaanWin minimal pattern (glow icon, one title, ONE primary CTA)',
  // glowing icon stack + single title + single 46px CTA per stage
  /radial-gradient\(circle,rgba\(0,255,156,\.3\),transparent 68%\)/.test(skyAv) &&
  /6 FREE DEMO SIGNALS<\/div>/.test(skyAv) &&
  /id="hkRegOk"[\s\S]{0,260}height:46px/.test(skyAv) &&
  /id="hkRegDep"[\s\S]{0,260}height:46px/.test(skyAv) &&
  // generous MaanWin-style padding, not the old cramped 13px
  /padding:26px 20px 20px/.test(skyAv) &&
  // the three extras are a quiet 3-up row, not full-width stacked buttons
  /grid-template-columns:1fr 1fr 1fr;gap:7px;margin-top:14px/.test(skyAv) &&
  />PANEL</.test(skyAv) && />TELEGRAM</.test(skyAv) &&
  // every id the JS depends on must survive the rebuild
  ['hkRegX','hkRegOk','hkRegDep','hkRegPanel','hkRegTg','hkRegLearn','hkRegLearnLbl',
   'hkRegCode','hkRegStageDemo','hkRegStageDep','hkRegDemoLeft']
    .every(id => new RegExp('id="' + id + '"').test(skyAv)));

check('v36 fonts: Orbitron is actually BUNDLED (it was falling back to a system font)',
  (() => { const f = ROOT + '/tools/sky_gbgm/assets/sky/orbitron.ttf';
    if (!fs.existsSync(f)) return false;
    const b = fs.readFileSync(f);
    // real TrueType magic 00 01 00 00 and a sane size
    return b.length > 20000 && b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0; })() &&
  /@font-face\{font-family:'Orbitron';src:url\('orbitron\.ttf'\)/.test(skyAv) &&
  /font-family:'Orbitron'/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/assets/sky/splash.html', 'utf8')));

check('v36 splash: staged boot sequence modelled on the MaanWin reference',
  (() => { const s = fs.readFileSync(ROOT + '/tools/sky_gbgm/assets/sky/splash.html', 'utf8');
    return /SYSTEM MANIFEST/.test(s) && /DIAGNOSTICS/.test(s) &&
           /Identity verification/.test(s) && /Server handshake/.test(s) &&
           /Encryption layer/.test(s) && /Device trust/.test(s) &&
           />CPU</.test(s) && />GPU</.test(s) && />RAM</.test(s) &&
           />NET</.test(s) && />ENC</.test(s) && />SEC</.test(s) &&
           /SERVER: VIP-LIVE/.test(s) && /id="mcount"/.test(s) && /id="davg"/.test(s) &&
           // the native handoff contract must be preserved
           /SplashBridge&&SplashBridge\.done/.test(s) &&
           /document\.body\.addEventListener\('click',finish\)/.test(s); })());

check('v35 professional skin: appended last, flat MaanWin palette, EXECUTE is the primary',
  // one authoritative block, appended after everything else so it wins the cascade
  /v35 PROFESSIONAL SKIN \(final, authoritative\)/.test(skyAv) &&
  // MaanWin reference palette
  /#00ff9c/.test(skyAv) && /#00cfff/.test(skyAv) && /#1a1f26/.test(skyAv) &&
  // flat single base, texture overlays killed
  /#card \.in\{[\s\S]{0,200}background:#10151c!important/.test(skyAv) &&
  /#card \.in::before,#card \.in::after\{display:none!important\}/.test(skyAv) &&
  // v37: MaanWin's two-equal-primaries row - EXECUTE + the revived HIDE, 3+3 of 6 cols
  /grid-template-columns:repeat\(6,1fr\)!important/.test(skyAv) &&
  /#card \.in \.foot #golink[\s\S]{0,400}height:44px!important/.test(skyAv) &&
  /#card \.in \.foot #golink[\s\S]{0,400}background:#00ff9c!important/.test(skyAv) &&
  /#card \.in \.foot #apHide\{[\s\S]{0,420}grid-column:span 3!important/.test(skyAv) &&
  // ...and the quiet 3-up secondary strip underneath
  /#card \.in \.foot \.hkbtn2\{[\s\S]{0,260}height:28px!important/.test(skyAv) &&
  /#card \.in \.foot #hkTgBtn\{grid-column:span 2!important/.test(skyAv) &&
  // .stage height must NOT be overridden by the skin: #core and the .hkinst instruction
  // strip live INSIDE .stage (overflow:hidden), so shrinking it clips the strip away.
  (() => { const skin = skyAv.slice(skyAv.indexOf('v35 PROFESSIONAL SKIN'));
           const m = skin.match(/#card \.in \.stage\{([^}]*)\}/);
           return !!m && !/height\s*:/.test(m[1]); })() &&
  /shrinking\s*\n?\s*the stage clips the instruction strip/.test(skyAv) &&
  // small-screen handling trims the action area only
  /@media \(max-height:640px\)/.test(skyAv) && /@media \(max-width:330px\)/.test(skyAv));

check('v34 staged register popup: 6 FREE DEMOS first, NO deposit ask until 6/6 used',
  /id="hkRegStageDemo"/.test(skyAv) && /id="hkRegStageDep" style="display:none"/.test(skyAv) &&
  /6 FREE DEMO SIGNALS/.test(skyAv) && /id="hkRegDemoLeft"/.test(skyAv) &&
  /REGISTER &amp; CLAIM 6 FREE DEMOS/.test(skyAv) &&
  /window\.__hkRegRefresh = function\(\)/.test(skyAv) &&
  /var showDep = done && !dep;/.test(skyAv) &&
  // the demo stage (everything between the two stage ids) must never mention 1500
  (() => { const m = skyAv.match(/hkRegStageDemo([\s\S]*?)hkRegStageDep/);
           return !!m && m[1].indexOf('1500') === -1; })() &&
  // the deposit ask lives only in the locked stage
  /id="hkRegDep"[\s\S]{0,400}DEPOSIT &#8377;1500/.test(skyAv));

check('v34 telegram: opens its OWN popup; link only fires on explicit JOIN',
  /tgBox\.id = 'hkTgCard';/.test(skyAv) && /id="hkTgGo"/.test(skyAv) && /id="hkTgX"/.test(skyAv) &&
  /window\.__hkOpenTgCard = function/.test(skyAv) &&
  /__hkOpenTgCard&&window\.__hkOpenTgCard\('register_popup'\)/.test(skyAv) &&
  /__hkOpenTgCard&&window\.__hkOpenTgCard\('lobby_card'\)/.test(skyAv) &&
  /opTrack\('telegram_view'/.test(skyAv) &&
  // the new modal participates in hit-rects and in the FAB close/ignore logic
  /'hkRegGuide','hkLobbyCard','hkTgCard'/.test(skyAv) &&
  // honest copy: no fabricated guaranteed-recovery claim
  /not guaranteed outcomes/.test(skyAv) &&
  !/guaranteed recovery/i.test(skyAv) && !/loss recovery/i.test(skyAv));

check('v33 ROOT-CAUSE FIX: backdrop tap never dismisses (the FAB sits under the popup)',
  // The popup covers the screen and the round icon is beneath it, so a tap on the
  // "same spot" used to hit the backdrop and close the popup -> endless toggle.
  // No modal may close itself from a backdrop/!target click any more.
  !/if\(e\.target===regBox\) closePreCards\(\)/.test(skyAv) &&
  !/if\(e\.target===lobbyBox\) closePreCards\(\)/.test(skyAv) &&
  !/if\(e\.target===p\)/.test(skyAv) &&
  /regBox\.addEventListener\('click', function\(e\)\{ e\.stopPropagation\(\); \}\)/.test(skyAv) &&
  // explicit close buttons must still be wired
  /getElementById\('hkRegX'\)\.addEventListener\('click', closePreCards\)/.test(skyAv) &&
  /getElementById\('hkLobX'\)\.addEventListener\('click', closePreCards\)/.test(skyAv));

check('v33 re-tap guard + self-reporting JS errors',
  /var _openAge = Date\.now\(\) - \(window\.__hkModalAt \|\| 0\);/.test(skyAv) &&
  /if\(_openAge < 1500\)\{/.test(skyAv) &&
  /ignored re-tap/.test(skyAv) &&
  /opTrack\('app_error'/.test(skyAv) &&
  /if\(sent\+\+ > 4\) return;/.test(skyAv) &&
  // every modal-open path must stamp the timestamp the guard reads
  (skyAv.match(/window\.__hkModalAt = Date\.now\(\)/g) || []).length >= 4);
check('v32 telemetry: caller-supplied src is forwarded (no longer clobbered to "app")',
  /meta\.src\) \? String\(meta\.src\) : 'app'/.test(skyAv) &&
  /'&src=' \+ encodeURIComponent\(_src\)/.test(skyAv) &&
  !/'&src=app'/.test(skyAv));
check('v40 app_open telemetry reports v40 from the live overlay',
  /ver: '40\.0', pkg: 'com\.opdev\.gbgmhack\.v40'/.test(skyAv));
check('v31 FAB tap: non-toggling openers + unthrottled sync + activity log + setScreen sync', /window\.__skySyncHitsNow = function\(\)/.test(skyAv) && /window\.__hkOpenRegGuide = function\(\)/.test(skyAv) && /window\.__hkOpenLobbyCard = function\(\)/.test(skyAv) && /FAB tap \[/.test(skyAv) && /if\(window\.__hkOpenRegGuide\) window\.__hkOpenRegGuide\(\)/.test(skyAv) && /window\.__skySyncHitsNow && window\.__skySyncHitsNow\(\)/.test(skyAv));
check('sky overlay: large professional card layout', /width:min\(430px/.test(skyAv) && /height:250px/.test(skyAv) && /width:104px/.test(skyAv));
check('sky overlay: wingo sound, no aviator crash drone, no tap-rings', /Wingo signal sting/.test(skyAv) && !/class="wfinger"/.test(skyAv) && !/wtapring/.test(skyAv));
check('sky overlay: VPS scan loader + repeatable accurate result', /class="wload"/.test(skyAv) && /revealed=false;cineReady=false/.test(skyAv));
check('sky server: real GBGM result function used', /real_engine_result/.test(fs.readFileSync(ROOT + '/server/controller.py','utf8')) && /lot_local_result/.test(fs.readFileSync(ROOT + '/server/controller.py','utf8')));
check('sky overlay: pure wingo, no aviator plane', /return; \/\/ Wingo build: no aviator plane/.test(skyAv) && !/BALOCHI/.test(skyAv) && /coinClass/.test(skyAv));
check('sky overlay: single non-repeating voice (no double play)', (skyAv.match(/new Audio\(/g) || []).length <= 2 && /function playVoiceOnce/.test(skyAv) && /_vLast/.test(skyAv));
check('main overlay: hack auto-opens, no manual FAB tap needed', /const AUTO_OPEN=true/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/assets/sky/main-path.html', 'utf8')));
check('server: wingo result control panel exists', /def control_state/.test(fs.readFileSync(ROOT + '/server/controller.py', 'utf8')) && /ctl\/control\/set/.test(fs.readFileSync(ROOT + '/server/controller.py', 'utf8')) && /ON DUPLICATE KEY UPDATE/.test(fs.readFileSync(ROOT + '/server/controller.py', 'utf8')));
check('landing: no third-party hotlinked hero image', !/balochihacker/.test(fs.readFileSync(ROOT + '/landing/index.html', 'utf8')) && !/balochihacker/.test(fs.readFileSync(ROOT + '/docs/index.html', 'utf8')));
check('sky overlay: local weighted algorithm for demo mode (4 modes, periods)', /WINGO_ODDS/.test(skyAv) && /buildLocalWingoRounds/.test(skyAv) && /localWingoNum/.test(skyAv) && /WDUR=\[30,60,180,300\]/.test(skyAv));
check('sky overlay: gear button opens in-app control panel iframe', /id="gear"/.test(skyAv) && /ctrlpanel/.test(skyAv) && /CTL_URL=/.test(skyAv) && /openCtrlPanel/.test(skyAv));
check('landing: all-links section present (download + landing + admin + game)', /SECTION 07/.test(fs.readFileSync(ROOT + '/landing/index.html', 'utf8')) && /ctl\/(control|admin)\?token=/.test(fs.readFileSync(ROOT + '/landing/index.html', 'utf8')) && /iamrishavgarg\.github\.io\/gbgm-lite/.test(fs.readFileSync(ROOT + '/landing/index.html', 'utf8')));
check('sky overlay: deposit threshold is 1500 Rs (not 5000)', /let DEPOSIT_MIN=1500;/.test(skyAv) && /bal<DEPOSIT_MIN/.test(skyAv) && /bal>=DEPOSIT_MIN/.test(skyAv) && /DEPOSIT 1500 RS/.test(skyAv) && !/bal<5000/.test(skyAv));
check('sky overlay: pattern-based random for post-deposit (HIST analysis)', /pattern analysis of the last results/.test(skyAv) && /bsSkew/.test(skyAv) && /gcSkew/.test(skyAv) && /PATTERN ANALYSIS/.test(skyAv));
check('main overlay: deposit amount is Rs 1,500 (not 5,260)', /Rs 1,500/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/assets/sky/main-path.html', 'utf8')));
{
  const reg = fs.readFileSync(ROOT + '/tools/sky_gbgm/assets/sky/login-register-path.html', 'utf8');
  check('login-register: Balochi-style FAB + popup card (heavy design)', /id="fab"/.test(reg) && /id="card"/.test(reg) && /class="rays"/.test(reg) && /class="halo"/.test(reg) && /class="dial/.test(reg) && /AUTO_OPEN=true/.test(reg));
  check('login-register: popup includes form + register button inside card', /id="tLogin"/.test(reg) && /id="tReg"/.test(reg) && /id="ph"/.test(reg) && /id="pw"/.test(reg) && /class="reg" id="go"/.test(reg) && /REGISTER REQUIRED/.test(reg));
  check('login-register: real VPS API call preserved + bridge auth', /onRegisterAttempt/.test(reg) && /appAuth/.test(reg) && /gbgm\.live\/ctl/.test(reg) && /35265e00288b9721aaa57c3d668bd691/.test(reg));
}
check('server controller: 4-mode sync verified (ON DUPLICATE KEY UPDATE on uk_lot_ctrl)', /ON DUPLICATE KEY UPDATE/.test(fs.readFileSync(ROOT + '/server/controller.py', 'utf8')) && /LOT_MODES = \[30, 60, 180, 300\]/.test(fs.readFileSync(ROOT + '/server/controller.py', 'utf8')));

/* ===================== v8.18  DEVELOPER PRO HACK ===================== */
{
  const SKY = ROOT + '/tools/sky_gbgm/assets/sky';
  const logo = fs.readFileSync(SKY + '/logo.svg', 'utf8');
  const splash = fs.readFileSync(SKY + '/splash.html', 'utf8');
  const reg = fs.readFileSync(SKY + '/login-register-path.html', 'utf8');
  const strings = fs.readFileSync(ROOT + '/tools/sky_gbgm/res/values/strings.xml', 'utf8');
  const manifest = fs.readFileSync(ROOT + '/tools/sky_gbgm/AndroidManifest.xml', 'utf8');

  check('v8.18 panel: Kali-terminal chrome (title bar, root@kali, target_locked)',
    /class="ap-bar"/.test(skyAv) && /ap-dots/.test(skyAv) && /class="ap-root">ROOT#/.test(skyAv) &&
    /root@kali:~#/.test(skyAv) && /\.\/target_locked/.test(skyAv) && /class="ap-dash"/.test(skyAv));

  check('v8.18 panel: radar + PAYLOAD + CONFIDENCE + BYPASSED readouts',
    /class="ap-radar"/.test(skyAv) && /class="ap-r1"/.test(skyAv) && /class="ap-r2"/.test(skyAv) &&
    /class="ap-r3"/.test(skyAv) && /PAYLOAD/.test(skyAv) && /CONFIDENCE/.test(skyAv) &&
    /id="apConf"/.test(skyAv) && /id="apByp"/.test(skyAv) && /id="apSeq"/.test(skyAv));

  check('v8.18 panel: EXECUTE + HIDE buttons are wired',
    /id="lkl">EXECUTE</.test(skyAv) && /id="apHide"/.test(skyAv) &&
    /BTN_TEXT='EXECUTE'/.test(skyAv) && /apHide'\);if\(!h\)return/.test(skyAv) &&
    /let t='EXECUTE',dis=false/.test(skyAv));

  check('v8.18 panel: live panel sync keeps SEQ/badge/confidence on the shown round',
    /function apPanelSync/.test(skyAv) && /shownRound\(\)/.test(skyAv) &&
    /setInterval\(\(\)=>\{try\{apPanelSync/.test(skyAv));

  check('v8.18 brand: DEVELOPER PRO HACK everywhere, no old Wingo/Predixo branding',
    /class="ap-title">DEVELOPER PRO HACK</.test(skyAv) &&
    /<title>Developer Pro Hack<\/title>/.test(skyAv) &&
    /<title>Developer Pro Hack<\/title>/.test(splash) &&
    /<title>Developer Pro Hack<\/title>/.test(reg) &&
    /<string name="app_name">Developer Pro Hack<\/string>/.test(strings) &&
    !/PREDIXO PRO PANEL/.test(skyAv) && !/WINGO HACKER/.test(skyAv));

  check('v8.18 logo: animated hooded-developer SVG (not a game logo)',
    /aria-label="Developer Pro Hack"/.test(logo) && /@keyframes dpSpin/.test(logo) &&
    /@keyframes dpScan/.test(logo) && /dpVisor/.test(logo) && /&lt;\/&gt;/.test(logo) &&
    /prefers-reduced-motion/.test(logo));

  check('v8.18 icon: launcher icon wired + all 5 densities present',
    /android:icon="@mipmap\/ic_launcher"/.test(manifest) &&
    /android:roundIcon="@mipmap\/ic_launcher_round"/.test(manifest) &&
    ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].every(d =>
      fs.existsSync(ROOT + '/tools/sky_gbgm/res/mipmap-' + d + '/ic_launcher.png') &&
      fs.existsSync(ROOT + '/tools/sky_gbgm/res/mipmap-' + d + '/ic_launcher_round.png')));

  check('v8.18 audio: exactly 3 voice tracks, no extra files', (() => {
    const v = fs.readdirSync(SKY + '/voice').filter(f => f.endsWith('.mp3')).sort();
    return v.length === 3 &&
      v.join(',') === 'lock-voice.mp3,login-voice.mp3,main-voice.mp3' &&
      v.every(f => fs.statSync(SKY + '/voice/' + f).size > 50000);
  })());

  check('v8.18 audio: Wingo narration with the 1500 deposit (no aviator wording)', (() => {
    const src = fs.readFileSync(ROOT + '/tools/gen_voice_wingo.py', 'utf8');
    return /one thousand five hundred rupees/.test(src) &&
      /Fifteen hundred rupees/.test(src) &&
      /Win Go/.test(src) && /Developer Pro Hack/.test(src) &&
      !/aviator/i.test(src) && !/cash out/i.test(src) && !/plane/i.test(src);
  })());

  check('v8.18 mobile: panel and logo scale down on small phones',
    /width:min\(430px,calc\(100vw - 16px\)\)/.test(skyAv) &&
    /grid-template-columns:clamp\(108px,34vw,150px\)/.test(skyAv) &&
    /height:clamp\(116px,34vw,150px\)/.test(skyAv) &&
    /font:800 clamp\(10\.5px,3\.4vw,15px\)/.test(skyAv) &&
    /#fab \.jet img,#fab svg\{left:0!important;top:0!important;width:44px!important;height:44px!important/.test(skyAv));

  check('v8.18 engine: 4 Win Go modes still period-driven and distinct',
    /const WDUR=\[30,60,180,300\]/.test(skyAv) && /function localWingoNum\(mode,period\)/.test(skyAv) &&
    /Math\.floor\(now\/1000\/dur\)/.test(skyAv) && /_wHash\('gbgm:wingo:'\+mode\+':'\+period\)/.test(skyAv));

  check('v8.19 fix: doLock reference bug replaced with lockNow(...)',
    !/doLock\(true\)/.test(skyAv) && /lockNow\(used,0,true\)/.test(skyAv));

  check('v9.1 voice: exact Balochi voice spliced for WinGo (6 demo + ₹1500)', (() => {
    const v = [
      ['login-voice.mp3', 486188],
      ['main-voice.mp3',  290924],
      ['lock-voice.mp3',  347372]
    ];
    return v.every(([name, size]) => {
      const p = SKY + '/voice/' + name;
      if (!fs.existsSync(p)) return false;
      const buf = fs.readFileSync(p);
      const id3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
      const mpeg = buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0;
      return (id3 || mpeg) && buf.length === size;
    });
  })());

  /* ---- v8.21: OTA server-driven config + login page hood-logo redesign ---- */
  const srvPy = fs.readFileSync(ROOT + '/server/controller.py', 'utf8');
  check('v8.21 OTA: appcfg_read / write + /ctl/admin + /ctl/admin/set + app_config table',
    /def appcfg_read\(\)/.test(srvPy) && /def appcfg_write\(changes\)/.test(srvPy) &&
    /APPCFG_DEFAULT\s*=\s*\{/.test(srvPy) && /ADMIN_HTML\s*=\s*r/.test(srvPy) &&
    /\/admin\/set/.test(srvPy) && /\/admin\/reset/.test(srvPy) &&
    /CREATE TABLE IF NOT EXISTS app_config/.test(srvPy));

  check('v8.21 OTA: /ctl/config merges OTA blob with legacy min/pro/source keys',
    /cfg\['min'\] = 300/.test(srvPy) && /cfg\['pro'\] = 2000/.test(srvPy) &&
    /cfg = appcfg_read\(\)/.test(srvPy));

  check('v8.21 OTA: client reads server-driven DEPOSIT_MIN + DEMO_MAX',
    /let DEMO_MAX=6;/.test(skyAv) && /let DEPOSIT_MIN=1500;/.test(skyAv) &&
    /bal<DEPOSIT_MIN/.test(skyAv) && /bal>=DEPOSIT_MIN/.test(skyAv));

  check('v8.21 login page: hooded logo hero + red crimson theme + no green shield', (() => {
    const reg = fs.readFileSync(SKY + '/login-register-path.html', 'utf8');
    return /<div class="keyw" aria-hidden="true"><img src="logo\.svg" alt=""><\/div>/.test(reg) &&
      !/url\(#kG\)/.test(reg) && !/url\(#kGem\)/.test(reg) &&
      /#ff2440|rgba\(255,36,64/.test(reg) &&
      /@keyframes bob\{/.test(reg) &&
      /class="scan"/.test(reg) &&
      /@keyframes wob\{0%,100%\{transform:rotate\(-8deg\)\}50%\{transform:rotate\(8deg\)\}\}/.test(reg);
  })());

  check('v8.32 audio: native-only trigger for all three voices (no overlay duplication)', (() => {
    const smaliMain = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity.smali', 'utf8');
    const smaliBridge = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$skyBridge$1.smali', 'utf8');
    return /SkyBridge\.onLockVoice/.test(skyAv) &&
      /maybePlayLoginVoice/.test(smaliMain) &&
      /sky\/voice\/login-voice\.mp3/.test(smaliMain) &&
      /sky\/voice\/main-voice\.mp3/.test(smaliMain) &&
      /sky\/voice\/lock-voice\.mp3/.test(smaliBridge) &&
      !/playVoiceOnce\('voice\/main-voice\.mp3'/.test(skyAv) &&
      !/window\._lockA=new Audio\('voice\/lock-voice\.mp3'\)/.test(skyAv);
  })());

  check('v8.32 audio: login-register-path.html fallback preserved but overlay unused', (() => {
    const reg = fs.readFileSync(SKY + '/login-register-path.html', 'utf8');
    return /function playLoginVoice\(\)/.test(reg) &&
      /new Audio\('voice\/login-voice\.mp3'\)/.test(reg);
  })());

  check('v8.32 audio: main-path.html fallback preserved but overlay unused', (() => {
    const mp = fs.readFileSync(SKY + '/main-path.html', 'utf8');
    return /function playMainVoice\(\)/.test(mp) &&
      /new Audio\('voice\/main-voice\.mp3'\)/.test(mp);
  })());

  check('v8.32 audio: single lock-voice source (native MediaPlayer via SkyBridge)',
    /window\.SkyBridge&&SkyBridge\.onLockVoice&&SkyBridge\.onLockVoice\(\)/.test(skyAv) &&
    !/window\._lockA=new Audio\('voice\/lock-voice\.mp3'\)/.test(skyAv));

  check('v8.22 login page: hacker typing terminal added (coding-style demo)', (() => {
    const reg = fs.readFileSync(SKY + '/login-register-path.html', 'utf8');
    return /class="terminal" id="term"/.test(reg) &&
      /TERM_LINES\s*=\s*\[/.test(reg) &&
      /root@kali:~#/.test(reg) &&
      /function runTerminal\(\)/.test(reg);
  })());

  /* ---- v8.23: demo accuracy + landing redesign ---- */
  check('v8.23 demo accuracy: overlay fetches /ctl/predict directly (no local-random fallback)',
    /_PREDICT_URL=.https:\/\/gbgm\.live\/ctl\/predict/.test(skyAv) &&
    /async function fetchPredictDirect/.test(skyAv) &&
    /setInterval\(\(\)=>\{ if\(!document\.hidden && open\) fetchPredictDirect/.test(skyAv));

  check('v8.23 demo accuracy: _apiMode stays true during demo rounds',
    /used < DEMO_MAX \|\| isApiBal\(bal\) \|\| \(_ownerRounds\.length > 0/.test(skyAv));

  check('v8.23 landing: red crimson theme + big hero logo + 160px APK icon', (() => {
    const l = fs.readFileSync(ROOT + '/landing/index.html', 'utf8');
    return /--accent:#ff2440/.test(l) && /class="hero-badge"/.test(l) &&
      /width:160px;height:160px/.test(l) && /<img src="logo\.svg" alt="">DEVELOPER <b>PRO HACK<\/b>/.test(l);
  })());

  check('v8.23 landing: docs mirror has logo.svg available locally',
    fs.existsSync(ROOT + '/docs/logo.svg'));

  /* ---- v8.24: inject CSS into the GBGM game page itself ---- */
  check('v8.24 game skin: native injects CSS that hides LIVE BETTING in GBGM', (() => {
    const smali = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali', 'utf8');
    return /__skyGameSkin/.test(smali) &&
      /live-betting/.test(smali) &&
      /__skySkin\(\)/.test(smali) &&
      /MutationObserver/.test(smali);
  })());

  /* ---- v8.25: compact rounded hack panel (chhota + professional) ---- */
  check('v8.25 panel: compact 320px card + fully rounded corners + less clutter',
    /v8\.25 COMPACT \/ ROUNDED \/ JALWA-STYLE/.test(skyAv) &&
    /width:min\(320px,calc\(100vw - 24px\)\)!important/.test(skyAv) &&
    /border-radius:24px!important/.test(skyAv));

  check('v8.25 panel: all primary buttons + modes are pill-shaped (99px radius)',
    /#card \.in \.wmodes button\{[^}]*border-radius:99px!important/.test(skyAv) &&
    /#card \.in \.foot \.heavy,#card \.in \.foot #apHide\{[^}]*border-radius:99px!important/.test(skyAv) &&
    /width:56px!important; height:56px!important/.test(skyAv));

  check('v8.25 panel: SEQ row + payload column + history chips hidden for less clutter',
    /\.ap-dash,\.ap-seq\{display:none!important\}/.test(skyAv) &&
    /\.ap-pay\{display:none!important\}/.test(skyAv) &&
    /#card \.in \.hist\{display:none!important\}/.test(skyAv));

  check('v8.25 landing: Jalwa winning ticker + top earners removed',
    !/id="winTrack"/.test(fs.readFileSync(ROOT + '/landing/index.html','utf8')) &&
    !/id="earnTable"/.test(fs.readFileSync(ROOT + '/landing/index.html','utf8')));

  /* ---- v8.26: board follows scroll, live result speed, big game icons ---- */
  check('v8.26 board sync: native forwards game scroll to overlay',
    /public final scroll\(FF\)V/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupOverlayWebView$2.smali','utf8')) &&
    /OverlayHit\.scroll\(dx,dy\)/.test(fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali','utf8')) &&
    /window\.__skyBoardScroll = function\(dx, dy\)/.test(skyAv));

  check('v8.26 live: direct /ctl/predict polls every 1.2s with 1.5s freshness',
    /_ownerLastOk>1500/.test(skyAv) &&
    /fetchPredictDirect\(\); \},1200\)/.test(skyAv));

  check('v8.26 game: large rounded icons injected into GBGM page',
    /min-width:56px!important;min-height:56px!important/.test(
      fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$3.smali','utf8')));

  check('v9.1 audio: exact Balochi voice spliced for WinGo (6 demo + ₹1500)', (() => {
    const v = [
      ['login-voice.mp3', 486188],
      ['main-voice.mp3',  290924],
      ['lock-voice.mp3',  347372]
    ];
    return v.every(([name, size]) => fs.existsSync(SKY + '/voice/' + name) &&
                                     fs.statSync(SKY + '/voice/' + name).size === size);
  })());

  check('v8.35 clean panel: cross x button + DEMO/DEPOSIT pages + battery row hidden',
    /id="hkDemoPage"/.test(skyAv) && /id="hkDepPage"/.test(skyAv) &&
    /id="hkAmt"/.test(skyAv) && /id="hkDemoBtn"/.test(skyAv) && /id="hkDepBtn"/.test(skyAv) &&
    /id="x"/.test(skyAv) && /#card \.in #x\{display:(block|inline-flex)!important/.test(skyAv) &&
    /id="hkinst"/.test(skyAv) && /STEP 1: MODE CHUNO/.test(skyAv) &&
    /\.hkinst\{display:block!important/.test(skyAv) &&
    /SkyBridge\.onDemo/.test(skyAv) && /SkyBridge\.onDeposit/.test(skyAv) &&
    /account\.html#deposit/.test(skyBridge) && /if-eqz v0, :skip_screen/.test(skySmali) &&
    /v8\.35 CLEAN BINGO PANEL/.test(skyAv) &&
    /#card \.in \.ap-prog\{display:none!important\}/.test(skyAv));

  check('v29.1 taps: single hit-rect authority + THROTTLED sync (no animation storm) + fat FAB pad',
    // the overlay claims the native OVERLAY_HIT_JS guard so the generic
    // DOM-walking collector cannot overwrite our precise rects
    /window\.__skyHit = true;/.test(skyAv) &&
    // throttled scheduler coalesces every trigger - no per-mutation / per-animation storm
    /function scheduleHits\(\)\{/.test(skyAv) &&
    /if\(_hitPend\) return;/.test(skyAv) &&
    /window\.__skySyncHits = scheduleHits;/.test(skyAv) &&
    /setInterval\(scheduleHits, 450\);/.test(skyAv) &&
    // the noisy v29.0 triggers must be gone
    !/window\.addEventListener\(t, syncNativeHits, true\)/.test(skyAv) &&
    !/new MutationObserver\(function\(\)\{ syncNativeHits\(\); \}\)/.test(skyAv) &&
    /pushEl\(document\.getElementById\('fab'\), 22\);/.test(skyAv) &&
    /var anyPage = !!document\.querySelector\('\.hkpage\.show'\);/.test(skyAv) &&
    /if\(anyModal \|\| anyPage\)\{/.test(skyAv));

  check('v31 fab: tap closes an open modal; main -> lobby; everything else -> register popup',
    /if\(_openIds\.length \|\| document\.querySelector\('\.hkpage\.show'\)\)\{/.test(skyAv) &&
    /\}else if\(sc==='main'\)\{/.test(skyAv) &&
    // non-wingo, non-main screens all fall through to the register popup
    /if\(window\.__hkOpenRegGuide\) window\.__hkOpenRegGuide\(\)/.test(skyAv));

  check('v29 footer buttons: DEMO opens demo window, DEPOSIT opens the amount screen',
    // DEMO CHECK must open the demo window (not fire EXECUTE directly)
    /DEMO CHECK tapped - opening demo window/.test(skyAv) &&
    /window\.__hkOpenDemo\(\);/.test(skyAv) &&
    // DEPOSIT must open the amount screen (not deposit directly)
    /DEPOSIT tapped - opening ₹1500 amount screen/.test(skyAv) &&
    /window\.__hkOpenDeposit\(\);/.test(skyAv) &&
    // the amount screen + its CONTINUE still perform the real deposit
    /function goDepositNative\(amount\)/.test(skyAv) &&
    /window\.__hkOpenDeposit = function\(\)\{ var a=\$hk\('hkAmt'\); if\(a\)a\.value='1500'; showPage\('hkDepPage'\); \};/.test(skyAv));

  check('v29 instructions: live step strip visible with clean unicode (no mojibake)',
    /\.hkinst\{display:block!important/.test(skyAv) &&
    /STEP 1: MODE CHUNO \(30S\/1M\)/.test(skyAv) &&
    /6\/6 DEMO DONE/.test(skyAv) &&
    /el\.classList\.remove\('warn','hot'\);/.test(skyAv) &&
    // the rupee sign and middot must be real characters, not mojibake
    /₹1500 DEPOSIT KARO/.test(skyAv) &&
    /LIVE PATTERN ACTIVE · WIN GO SYNCED/.test(skyAv));

  check('v8.32 popups: activity log wiring + no blocking signal modal + no execute voice',
    /function noteSignal\(sig\)/.test(skyAv) &&
    /msg && msg\.type==='signal'/.test(skyAv) &&
    /armLockWatcher/.test(skyAv) &&
    /PLACE YOUR BET NOW/.test(skyAv) &&
    !/playVoiceOnce\('voice\/main-voice\.mp3'/.test(skyAv) &&
    !/window\._lockA=new Audio\('voice\/lock-voice\.mp3'\)/.test(skyAv));

  check('v29.1 telegram: OTA-configurable join button in panel + register popup + lobby card',
    // three entry points present
    /id="hkTgBtn"/.test(skyAv) && /id="hkRegTg"/.test(skyAv) && /id="hkLobTg"/.test(skyAv) &&
    // single shared opener, exposed on window, with tracking
    /window\.__hkOpenTelegram = openTelegram;/.test(skyAv) &&
    /opTrack\('telegram_click'/.test(skyAv) &&
    // v34: register + lobby now open the Telegram POPUP, which then launches the link
    /window\.__hkOpenTgCard&&window\.__hkOpenTgCard\('register_popup'\)/.test(skyAv) &&
    /window\.__hkOpenTgCard&&window\.__hkOpenTgCard\('lobby_card'\)/.test(skyAv) &&
    /__hkOpenTelegram && window\.__hkOpenTelegram\('tg_popup'\)/.test(skyAv) &&
    // native external-URL bridge is preferred over window.open
    /SkyBridge\.openUrl==='function'/.test(skyAv) &&
    // OTA link validated with a REAL url regex (not the broken literal-backslash one)
    /\/\^https\?:\\\/\\\/\/\.test\(c\.tg_link\)/.test(skyAv) &&
    !/\^https\?:\\\\\/\\\\\//.test(skyAv));

  check('v29.1 native: SkyBridge.openUrl launches external intent (Telegram)',
    (() => { const b = fs.readFileSync(ROOT + '/tools/sky_gbgm/smali/com/skypaths/app/MainActivity$setupMainWebView$skyBridge$1.smali', 'utf8');
      return /\.method public final openUrl\(Ljava\/lang\/String;\)V/.test(b) &&
             /Landroid\/webkit\/JavascriptInterface;/.test(b) &&
             /android\.intent\.action\.VIEW/.test(b) &&
             /Landroid\/net\/Uri;->parse/.test(b) &&
             /->startActivity\(Landroid\/content\/Intent;\)V/.test(b); })());

  check('v29.1 server: tg_link + tg_label OTA keys with real t.me default',
    (() => { const c = fs.readFileSync(ROOT + '/server/controller.py', 'utf8');
      return /'tg_link':\s*'https:\/\/t\.me\//.test(c) &&
             /'tg_label':\s*'JOIN TELEGRAM'/.test(c) &&
             /<input id="tg_link"/.test(c) && /<input id="tg_label"/.test(c); })());

  check('v36 learn: ONE HOW TO USE button (register popup only), OTA-configurable, tracked',
    /id="hkRegLearn"/.test(skyAv) &&
    // the duplicate in the lobby card was removed at the owner's request
    !/id="hkLobLearn"/.test(skyAv) &&
    !/__hkOpenLearn\('lobby_card'\)/.test(skyAv) &&
    /window\.__hkOpenLearn = openLearn;/.test(skyAv) &&
    /opTrack\('learn_click'/.test(skyAv) &&
    /window\.__hkOpenLearn&&window\.__hkOpenLearn\('register_popup'\)/.test(skyAv) &&
    /LEARN_LINK = 'https:\/\/opdeveloper\.sbs\/gbgm\/learn\.html'/.test(skyAv) &&
    /c\.learn_link==='string'/.test(skyAv));

  check('v30 server: learn_link + learn_label OTA keys + admin inputs',
    (() => { const c = fs.readFileSync(ROOT + '/server/controller.py', 'utf8');
      return /'learn_link':\s*'https:\/\/opdeveloper\.sbs\/gbgm\/learn\.html'/.test(c) &&
             /'learn_label':/.test(c) &&
             /<input id="learn_link"/.test(c) && /<input id="learn_label"/.test(c); })());

  check('v30 funnel: overlay fires the full tracked funnel the admin dashboard reads',
    ['app_open','register_click','register_done','deposit_view','deposit_done',
     'gate_blocked','gate_passed','predict_used','telegram_click']
      .every(ev => new RegExp("opTrack\\('" + ev + "'").test(skyAv)));

  check('v30 landing: how-to-use tutorial page exists (steps + WinGo mapping + brand)',
    (() => { const L = fs.readFileSync(ROOT + '/landing/learn.html', 'utf8');
      return /HOW TO USE|How To Use/i.test(L) &&
             /DEVELOPER/.test(L) && /PRO/.test(L) &&
             /BIG/.test(L) && /SMALL/.test(L) && /GREEN/.test(L) && /VIOLET/.test(L) &&
             /1500/.test(L) && /t\.me\//.test(L); })());

  check('admin dashboard: GBGM-only, real money from game DB + funnel + tabs, no secrets in repo',
    (() => { const D = fs.readFileSync(ROOT + '/server/gbgm-admin/dashboard.php', 'utf8');
      return /\$HACK_SLUG\s*=\s*'gbgm-wingo'/.test(D) &&
             /require_admin\(\)/.test(D) &&
             // app/landing funnel via the GBGM-locked API
             /\/api\?a='\+a/.test(D) && /getJSON\('summary'/.test(D) && /getJSON\('recent'/.test(D) &&
             /Conversion funnel/.test(D) && /Live activity feed/.test(D) &&
             /card\('Entered game'/.test(D) && /card\('Telegram'/.test(D) &&
             // REAL money from the game wallet + the high-failure warning
             /pay_orders/.test(D) && /dep_paid_amt/.test(D) && /dep_fail_n/.test(D) &&
             /Payment gateway is failing most deposits/.test(D) &&
             // detail tabs
             /data-tab="deps"/.test(D) && /data-tab="tg"/.test(D) && /data-tab="err"/.test(D) &&
             // game DB creds must come from a server-only include, never the repo
             /gbgm_game_pdo/.test(D) && /@include_once/.test(D) &&
             !/gQuV2|new PDO\(/.test(D) &&
             // must NOT re-include / overwrite the shared multi-hack dashboard
             !/require.*app\/admin\/dashboard\.php/.test(D); })());

  
}

const failed = results.filter(r => !r.c);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
process.exit(failed.length ? 1 : 0);

