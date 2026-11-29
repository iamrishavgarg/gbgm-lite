import fs from 'node:fs';
const ROOT = 'C:/Users/RISHAV GARG/Projects/_hacks/gbgm-lite';
const code = fs.readFileSync(ROOT + '/dist/gbgm-lite.js', 'utf8');
const { JSDOM } = await import('file:///C:/Users/RISHAV%20GARG/Projects/_hacks/gbgm-wingo-hack/test/node_modules/jsdom/lib/api.js');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
function check(n, c, d) { results.push({ n, c: !!c }); console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' [' + d + ']' : '')); }

function make(url, html, engineList) {
  const dom = new JSDOM(html || '<!doctype html><html><body></body></html>', {
    runScripts: 'outside-only', pretendToBeVisual: true, url
  });
  const w = dom.window;
  w.speechSynthesis = { cancel() {}, speak() {} };
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  w.__audios = [];
  w.Audio = function (src) {
    const a = { src, volume: 1, onended: null, onerror: null, pause() {}, play() { w.__audios.push(src); return Promise.resolve(); } };
    Object.defineProperty(a, 'src', { set() {}, get() { return src; } });
    setTimeout(() => { if (a.onended) a.onended(); }, 50);
    return a;
  };
  w.fetch = (u) => {
    const us = String(u);
    if (us.indexOf('/ctl/predict') >= 0 && engineList) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, engine: 'gbgm-local-v1', source: 'local', list: engineList, seed_hash: 'testseed' }) });
    }
    if (us.indexOf('/ctl/config') >= 0) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ min: 300, pro: 2000, source: 'local', ok: true }) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  };
  w.eval(code);
  return w;
}

// 1. LOGIN: NO popup restriction (free login for everyone)
let w = make('https://gbgm.live/login', '<!doctype html><html><body><input type="tel" id="ph"></body></html>');
await wait(100);
check('login: no popup at start', !w.document.getElementById('gl_popup'));
w.document.getElementById('ph').value = '03001234567';
w.document.getElementById('ph').dispatchEvent(new w.Event('input', { bubbles: true }));
await wait(900);
check('login: still no popup (restrictions removed)', !w.document.getElementById('gl_popup'));

// 2. register saves number
w = make('https://gbgm.live/login#register', '<!doctype html><html><body><input type="tel" id="ph"><button>REGISTER</button></body></html>');
await wait(100);
w.document.getElementById('ph').value = '03009988776';
w.document.querySelector('button').click();
await wait(600);
const nums = JSON.parse(w.localStorage.getItem('gl_numbers') || '[]');
check('register: number saved E.164', nums.some(n => n === '+923009988776'), JSON.stringify(nums));

// 3. animated icon on register page
check('register: animated icon injected', !!w.document.getElementById('gl_icon'));

// 4. home voice: audio plays (not speechSynthesis)
w = make('https://gbgm.live/home');
await wait(900);
check('home: MP3 audio triggered', w.__audios.some(s => /ctl\/audio/.test(s)), JSON.stringify(w.__audios));

// 5a. wingo with low balance -> lock overlay
w = make('https://gbgm.live/home#g=wingo',
  '<!doctype html><html><body><div class="balc"><span class="balv">150</span></div></body></html>');
await wait(1200);
let bar = w.document.getElementById('gl_bar');
check('wingo low balance: overlay shown', !!bar);
check('wingo low balance: audio fired', w.__audios.some(s => /unlock/i.test(s)), JSON.stringify(w.__audios));

// 5b. wingo with enough balance -> open overlay, DEMO mode
w = make('https://gbgm.live/home#g=wingo',
  '<!doctype html><html><body><div class="balc"><span class="balv">500</span></div></body></html>');
await wait(1200);
bar = w.document.getElementById('gl_bar');
check('wingo balance>=300: overlay shown', !!bar);
check('wingo: demo audio fired', w.__audios.some(s => /demo_start/i.test(s)), JSON.stringify(w.__audios));
const pred = w.__GBGM_LITE_PREDICTION;
check('wingo: prediction exposed', !!pred && typeof pred.n === 'number', JSON.stringify(pred));
check('wingo: demo count tracked', pred && pred.demoCount > 0, pred?.demoCount);

// 5c. animated icon on wingo page
check('wingo: animated icon injected', !!w.document.getElementById('gl_icon'));

// 6. deposit page voice
w = make('https://gbgm.live/deposit');
await wait(500);
check('deposit: audio triggered', w.__audios.some(s => /deposit/i.test(s)), JSON.stringify(w.__audios));

// 7. real VPS local-engine bridge -> exact number from /ctl/predict
const eng = [
  { mode: 0, dur: 30, issue: '59864900', n: 7, bigSmall: 'BIG', color: 'RED', source: 'local', controlled: false },
  { mode: 1, dur: 60, issue: '29932450', n: 2, bigSmall: 'SMALL', color: 'RED', source: 'ctrl', controlled: true },
  { mode: 2, dur: 180, issue: '9977470', n: 0, bigSmall: 'SMALL', color: 'RED + VIOLET', source: 'local', controlled: false },
  { mode: 3, dur: 300, issue: '5986495', n: 9, bigSmall: 'BIG', color: 'GREEN', source: 'local', controlled: false }
];
w = make('https://gbgm.live/home#g=wingo',
  '<!doctype html><html><body><div class="balc"><span class="balv">2500</span></div></body></html>', eng);
await wait(1400);
const ep = w.__GBGM_LITE_PREDICTION;
check('engine: number exposed', !!ep && ep.engine === true && ep.n === 7 && ep.source === 'local', JSON.stringify(ep));
check('engine: deposit done flag', ep && ep.depositDone === true, ep?.depositDone);

const failed = results.filter(r => !r.c);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
process.exit(failed.length ? 1 : 0);
