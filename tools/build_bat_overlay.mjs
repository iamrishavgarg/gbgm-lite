/**
 * Build GBGM's new overlay from the owner's "Bat Popup" design reference.
 *
 *   node tools/build_bat_overlay.mjs "<reference.html>" tools/sky_gbgm/assets/sky/bat-path.html
 *
 * Pipeline
 *   1. recolour the teal/mint palette to red by hue-rotation (saturation + lightness kept,
 *      so every glow/depth relationship survives); greys, golds, the pre-existing reds and
 *      the violet (a real WinGo colour) are left alone
 *   2. hue-rotate the bat/wing raster art, which has teal baked into its pixels
 *   3. retarget the mock's copy at GBGM's numbers ("COINS" -> Rs)
 *   4. inject BAT_SETTINGS / BAT_NO3D / BAT_MUTE *before* the design script
 *   5. append the GBGM adapter: native bridges, /ctl/predict feed, 4 WinGo modes,
 *      hit-rect sync, funnel telemetry
 *
 * The design is driven entirely through its documented public API (window.BatPopup +
 * window.on<Event> hooks), so none of its internals are rewritten.
 */
import fs from 'fs';

const [, , IN, OUT] = process.argv;
if (!IN || !OUT) { console.error('usage: node build_bat_overlay.mjs <in> <out>'); process.exit(1); }
let html = fs.readFileSync(IN, 'utf8');
const report = {};

/* ---------------- 1. colour: teal band -> red ---------------- */
function hexToRgba(h) {
  let s = h.slice(1), a = null;
  if (s.length === 3 || s.length === 4) {
    if (s.length === 4) a = parseInt(s[3] + s[3], 16) / 255;
    s = s.slice(0, 3).split('').map(x => x + x).join('');
  } else if (s.length === 8) { a = parseInt(s.slice(6, 8), 16) / 255; s = s.slice(0, 6); }
  else if (s.length !== 6) return null;
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16), a };
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
    h *= 60;
  }
  return { h, s, l };
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; }
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p; };
  return { r: Math.round(f(h + 1 / 3) * 255), g: Math.round(f(h) * 255), b: Math.round(f(h - 1 / 3) * 255) };
}
const h2 = n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
const TEAL_LO = 120, TEAL_HI = 215, RED_TARGET = 348;
let rot = 0, keptC = 0;
html = html.replace(/#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b/g, (hex) => {
  const c = hexToRgba(hex); if (!c) return hex;
  const { h, s, l } = rgbToHsl(c.r, c.g, c.b);
  if (s < 0.08 || h < TEAL_LO || h > TEAL_HI) { keptC++; return hex; }
  const t = (h - TEAL_LO) / (TEAL_HI - TEAL_LO);
  const { r, g, b } = hslToRgb(RED_TARGET + (t - 0.5) * 18, s, l);
  rot++;
  return '#' + h2(r) + h2(g) + h2(b) + (c.a == null ? '' : h2(Math.round(c.a * 255)));
});
report.coloursRotated = rot; report.coloursKept = keptC;

/* ---------------- 2. raster art + 3. copy ---------------- */
html = html.replace('</style>', `
/* GBGM: the bat, wings and base plate are raster art with teal baked into the pixels,
   so CSS colour changes cannot reach them - rotate those pixels into the red family. */
#stage img.a,#bat img,#stage .base,#stage .wingL,#stage .wingR{filter:hue-rotate(185deg) saturate(1.12)}
/* GBGM: 4-mode selector injected by the adapter (lives outside the scaled artboard so it
   stays crisp and is always tappable). */
#gbMode{position:fixed;left:0;right:0;bottom:16px;z-index:60;display:none;
  justify-content:center;gap:7px;padding:0 14px;pointer-events:auto}
#overlay.open ~ #gbMode.on{display:flex}
#gbMode button{flex:1 1 0;max-width:86px;height:34px;border-radius:9px;cursor:pointer;
  border:1px solid rgba(255,45,85,.42);background:rgba(20,6,10,.88);color:#ff9db0;
  font:800 11px/1 'CinzelX',Georgia,serif;letter-spacing:.08em;backdrop-filter:blur(4px)}
#gbMode button.on{background:linear-gradient(180deg,#ff4d72,#a30021);color:#fff;
  border-color:#ffd1dc;box-shadow:0 0 14px rgba(255,45,85,.55)}
/* GBGM: Telegram + tutorial stay reachable from every screen while the popup is open. */
#gbLinks{position:fixed;right:14px;top:14px;z-index:61;display:none;gap:8px;pointer-events:auto}
#gbLinks.on{display:flex}
#gbLinks button{width:38px;height:38px;border-radius:50%;cursor:pointer;display:flex;
  align-items:center;justify-content:center;background:rgba(20,6,10,.9);
  border:1px solid rgba(255,45,85,.45);backdrop-filter:blur(4px)}
#gbLinks button:active{transform:scale(.94)}
/* GBGM: the main screen's big disc was a generic game "coin" - brand it as rupees so the
   whole deposit screen reads as real money. */
#glass .fb.coin::after{content:'\\20B9';position:absolute;inset:0;display:grid;
  place-items:center;font:900 86px/1 Georgia,serif;color:#7a0b1e;
  text-shadow:0 2px 0 rgba(255,255,255,.4),0 -2px 0 rgba(0,0,0,.25)}
</style>`);

/* The mock auto-picks every ROUND_SEC for demo flair. In GBGM a pick CONSUMES one of the
   six free signals, so left alone it silently burns a user's whole free trial in ~3
   minutes while they just watch. Keep the countdown and the rolling period (they make the
   panel feel live) but only pick when the user actually asks. */
const AUTOPICK_FROM = 'if(wLeft<=0){wLeft=SET.ROUND_SEC;wingoPick()}';
const AUTOPICK_TO   = 'if(wLeft<=0){wLeft=SET.ROUND_SEC;if(window.BAT_AUTOPICK){wingoPick()}else{period++;setPeriod()}}';
if (!html.includes(AUTOPICK_FROM)) {
  console.error('FATAL: auto-pick hook not found - the reference changed, refusing to build');
  process.exit(2);
}
html = html.split(AUTOPICK_FROM).join(AUTOPICK_TO);
report.autoPickDisabled = true;

/* The mock is written around "virtual game coins". GBGM takes REAL money, so every
   coin/virtual reference becomes rupees. Ordered longest-first so the specific phrases are
   consumed before the generic ' coins' rule can touch them. */
const RS = '₹';
const copyRules = [
  // --- explicit coin phrases ---
  [/\(virtual game coins\)\s*/g, ''],
  [/\(virtual coins\)\s*/g, ''],
  [/deposit coins \(virtual\)/g, 'deposit (real money)'],
  [/data-t="DEPOSIT 300 COINS"/g, 'data-t="DEPOSIT ' + RS + '1500"'],
  [/DEPOSIT\s*'\s*\+\s*n\s*\+\s*'\s*COINS/g, "DEPOSIT " + RS + "'+n+'"],   // setDeposit title
  [/>300 coins</g, '>' + RS + '1500<'],                                     // wLockAmt default
  [/'\s*\+\s*DEP\s*\+\s*'\s*coins<\/b>/g, "'+DEP+'</b>"],                   // mainLines add-amount
  [/'\s*\+\s*DEP\s*\+\s*'\s*coins added/g, "'+DEP+' added"],                // main terminal line
  [/DEP\s*\+\s*'\s*coins'/g, "'" + RS + "'+DEP"],                           // lock amount
  [/add <b>/g, 'add <b>' + RS],                                             // "> add <b>1500</b>"
  // --- the scrolling bit-tokens on the main screen ---
  [/'0xC01N'/g, "'0xINR'"],
  [/'300c'/g, "'" + RS + "1500'"],
  [/'coins'/g, "'INR'"],
  // --- wording ---
  [/>FREE 5\/5</g, '>FREE 6/6<'],                    // static default before updFree() runs
  [/>5 \/ 5 FREE/g, '>6 / 6 FREE'],                  // static wLockT default before lockUI()
  [/MAIN v2: deposit coins \(virtual\)/g, 'MAIN v2: real-money deposit'],
  [/MAIN \(deposit virtual coins\)/g, 'MAIN (real-money deposit)'],
  [/FREE PICKS USED/g, 'FREE SIGNALS USED'],
  [/FREE PICKS FINISHED/g, 'FREE SIGNALS FINISHED'],
  [/unlimited WinGo picks/g, 'unlimited live WinGo signals'],
  [/NOT A PREDICTION/g, 'PATTERN ANALYSIS'],
];
let copyHits = 0;
for (const [re, to] of copyRules) html = html.replace(re, () => { copyHits++; return to; });
report.copyPatches = copyHits;

/* ---------------- 4. settings, injected BEFORE the design script ---------------- */
const HEAD = `<script>
/* GBGM pre-config for the Bat design (read by its SETTINGS block). */
window.BAT_SETTINGS = {
  FLOAT: false, AUTO_OPEN: false, START_MODE: 'login',
  FREE_PICKS: 6,        /* GBGM gives 6 free demo signals, not the mock's 5 */
  DEPOSIT: 1500,        /* Rs 1500 */
  DEMO_PICKS: 0,
  ROUND_SEC: 30         /* adapter re-points this per WinGo mode */
};
/* No WebGL in the overlay WebView: the 3D key is lazily mounted and this skips it, so a
   transparent always-on overlay never has to carry a GL context on low-end phones. */
window.BAT_NO3D = true;
/* The design ships its own embedded BIG/SMALL voice clips. GBGM's rule is that the native
   MediaPlayer is the ONLY audio source (three authentic Hindi voices), and the owner asked
   for no foreign-sounding audio at all - so the design's audio stays muted. Its jaw still
   animates, it just does not speak. */
window.BAT_MUTE = true;
</script>`;
html = html.replace(/<script(?![^>]*src)([^>]*)>(?![\s\S]{0,40}GBGM pre-config)/, (m) => HEAD + '\n' + m);

/* ---------------- 5. the GBGM adapter ---------------- */
const ADAPTER = fs.readFileSync(new URL('./bat_gbgm_adapter.js', import.meta.url), 'utf8');
html = html.replace('</body>',
  '<div id="gbMode"></div>\n<div id="gbLinks"></div>\n<script>\n' + ADAPTER + '\n</script>\n</body>');

fs.writeFileSync(OUT, html);
report.bytes = fs.statSync(OUT).size;
console.log(JSON.stringify(report, null, 2));
console.log('written:', OUT);
