<?php
/**
 * GBGM WinGo - simple funnel dashboard (GBGM-only).
 *
 * This replaces the thin shim that included the shared multi-hack dashboard.
 * It is fully self-contained and GBGM-scoped: it only reads the existing
 * GBGM-locked API (/gbgm-admin/api), so it never affects any other hack panel.
 *
 * Deployed to: /www/wwwroot/hacks/web/gbgm-admin/dashboard.php
 */
$HACK_SLUG  = 'gbgm-wingo';
$ADMIN_BASE = '/gbgm-admin';
$PANEL_NAME = 'GBGM WinGo';

require_once __DIR__ . '/../../app/admin/auth.php';
$me = require_admin();
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>GBGM WinGo &mdash; Dashboard</title>
<style>
:root{
  --bg:#07090c;--card:#0f1620;--card2:#131d29;--line:#1f2d3b;
  --ink:#e9f1fa;--dim:#7e93a8;--green:#2bff92;--green2:#9effc4;
  --red:#ff5c7a;--gold:#ffd166;--blue:#2aabee;
}
*{box-sizing:border-box;margin:0;padding:0}
body{background:
  radial-gradient(800px 400px at 85% -10%,rgba(43,255,146,.08),transparent 60%),var(--bg);
  color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:16px;max-width:920px;margin:0 auto}
a{color:inherit;text-decoration:none}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:6px}
.brand{display:flex;align-items:center;gap:10px}
.brand i{width:11px;height:11px;border-radius:50%;background:var(--green);box-shadow:0 0 14px var(--green)}
.brand b{font-size:17px;letter-spacing:.06em}
.brand span{color:var(--dim);font-size:12px;display:block;letter-spacing:.14em;text-transform:uppercase}
.top-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
select,.btn{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:9px;padding:8px 12px;font-size:13px;cursor:pointer}
.who{color:var(--dim);font-size:12px}
.out{color:var(--red);border:1px solid var(--line);border-radius:9px;padding:8px 12px;font-size:12px}
/* top nav tabs */
.tabs{display:flex;gap:7px;flex-wrap:wrap;margin:14px 0 6px}
.tabs a{font-size:12px;letter-spacing:.06em;color:var(--dim);border:1px solid var(--line);border-radius:999px;padding:7px 14px}
.tabs a.act{color:#06160d;background:var(--green);border-color:var(--green);font-weight:700}
.tabs a:hover{color:var(--ink)}
/* KPI cards */
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:16px}
.kpi{background:linear-gradient(180deg,var(--card),var(--card2));border:1px solid var(--line);border-radius:14px;padding:14px 15px;position:relative;overflow:hidden}
.kpi .lbl{color:var(--dim);font-size:11px;text-transform:uppercase;letter-spacing:.1em;display:flex;align-items:center;gap:7px}
.kpi .lbl .dot{width:8px;height:8px;border-radius:50%}
.kpi .val{font-size:30px;font-weight:800;margin-top:7px;line-height:1}
.kpi .sub{color:var(--dim);font-size:11.5px;margin-top:5px}
.kpi.green .val{color:var(--green2)} .kpi.gold .val{color:var(--gold)}
.kpi.blue .val{color:#8fd4ff} .kpi.red .val{color:var(--red)}
/* funnel */
.panel{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-top:18px}
.panel h2{font-size:14px;letter-spacing:.08em;color:var(--green2);margin-bottom:14px;text-transform:uppercase}
.frow{display:grid;grid-template-columns:150px 1fr 60px;align-items:center;gap:12px;margin-bottom:10px}
.frow .fl{font-size:13px;color:var(--ink)}
.frow .fbar{height:16px;background:#0a121a;border-radius:8px;overflow:hidden;border:1px solid var(--line)}
.frow .fbar i{display:block;height:100%;background:linear-gradient(90deg,var(--green),#15c268);border-radius:8px;transition:width .5s}
.frow .fv{text-align:right;font-weight:800;font-size:14px}
.frow .fp{color:var(--dim);font-size:10.5px;font-weight:400}
/* activity feed */
.feed{margin-top:10px;max-height:460px;overflow:auto}
.ev{display:flex;align-items:center;gap:11px;padding:10px 4px;border-bottom:1px solid #152130}
.ev:last-child{border-bottom:0}
.ev .tag{font-size:10px;font-weight:700;letter-spacing:.05em;padding:3px 9px;border-radius:7px;white-space:nowrap;min-width:92px;text-align:center}
.ev .mid{flex:1;min-width:0}
.ev .mid .t{font-size:13px}
.ev .mid .m{font-size:11px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ev .when{color:var(--dim);font-size:11px;white-space:nowrap}
.muted{color:var(--dim);font-size:13px;padding:14px 4px}
.foot{margin-top:18px;color:var(--dim);font-size:11px;text-align:center;line-height:1.7}
.loading{color:var(--dim);font-size:13px;padding:10px 0}
</style>
</head>
<body data-base="<?= htmlspecialchars($ADMIN_BASE) ?>">

<header>
  <div class="brand"><i></i><div><b>DEVELOPER PRO HACK</b><span>GBGM WinGo &middot; Live Tracking</span></div></div>
  <div class="top-r">
    <select id="days">
      <option value="1">Today</option>
      <option value="7" selected>Last 7 days</option>
      <option value="30">Last 30 days</option>
      <option value="90">Last 90 days</option>
    </select>
    <a class="btn" id="refresh">&#8635; Refresh</a>
    <span class="who"><?= htmlspecialchars($me['username']) ?></span>
    <a class="out" href="<?= htmlspecialchars($ADMIN_BASE) ?>/logout">Sign out</a>
  </div>
</header>

<nav class="tabs">
  <a class="act" href="<?= $ADMIN_BASE ?>/dashboard">Analytics</a>
  <a href="<?= $ADMIN_BASE ?>/pixels">Meta Pixel</a>
  <a href="<?= $ADMIN_BASE ?>/health">Hack Check</a>
  <a href="<?= $ADMIN_BASE ?>/payments">Payments</a>
  <a href="<?= $ADMIN_BASE ?>/telegram">Telegram</a>
  <a href="<?= $ADMIN_BASE ?>/settings">Settings</a>
  <a href="/gbgm" target="_blank">Landing &#8599;</a>
</nav>

<!-- headline KPIs: exactly the funnel the owner asked to track -->
<section class="kpis" id="kpis"><div class="loading">Loading live numbers&hellip;</div></section>

<!-- visual conversion funnel -->
<div class="panel">
  <h2>Conversion Funnel</h2>
  <div id="funnel"><div class="loading">Loading&hellip;</div></div>
</div>

<!-- live activity feed -->
<div class="panel">
  <h2>Live Activity Feed</h2>
  <div class="feed" id="feed"><div class="loading">Loading recent events&hellip;</div></div>
</div>

<div class="foot">GBGM WinGo tracker &middot; data is live from the app &amp; landing funnel.<br>This panel only shows GBGM; other hacks are separate.</div>

<script>
var BASE = document.body.getAttribute('data-base');
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
function nf(n){return (n==null?0:n).toLocaleString('en-IN');}

// human-friendly labels + colour per event
var EVMAP = {
  visit:            ['Landing visit','#394b5e'],
  download_click:   ['Download tapped','#394b5e'],
  download_start:   ['APK download','#2aabee'],
  app_open:         ['App opened','#2aabee'],
  register_click:   ['Register / panel','#ffd166'],
  register_done:    ['Registered','#2bff92'],
  gate_blocked:     ['6 demos used (locked)','#ff9f43'],
  gate_passed:      ['Entered live game','#2bff92'],
  predict_used:     ['Signal used','#9effc4'],
  deposit_view:     ['Deposit viewed','#ffd166'],
  deposit_done:     ['DEPOSIT DONE','#2bff92'],
  telegram_view:    ['Telegram popup seen','#2aabee'],
  telegram_click:   ['Telegram tapped','#2aabee'],
  telegram_join:    ['Telegram joined','#2aabee'],
  learn_click:      ['Tutorial opened','#8fd4ff'],
  app_error:        ['APP JS ERROR','#ff5c7a'],
  apk_update_click: ['Update tapped','#394b5e']
};
function evLabel(e){return (EVMAP[e]||[e,'#394b5e'])[0];}
function evColor(e){return (EVMAP[e]||[e,'#394b5e'])[1];}

function ago(ts){
  if(!ts) return '';
  var t = new Date(ts.replace(' ','T')).getTime();
  if(isNaN(t)) return esc(ts);
  var s = Math.max(0,(Date.now()-t)/1000);
  if(s<60) return Math.round(s)+'s ago';
  if(s<3600) return Math.round(s/60)+'m ago';
  if(s<86400) return Math.round(s/3600)+'h ago';
  return Math.round(s/86400)+'d ago';
}

function card(lbl,val,sub,cls,dot){
  return '<div class="kpi '+cls+'"><div class="lbl">'+(dot?'<span class="dot" style="background:'+dot+'"></span>':'')+esc(lbl)+'</div>'+
         '<div class="val">'+nf(val)+'</div>'+(sub?'<div class="sub">'+esc(sub)+'</div>':'')+'</div>';
}

async function getJSON(a,days){
  var r = await fetch(BASE+'/api?a='+a+'&days='+days,{cache:'no-store',credentials:'same-origin'});
  if(!r.ok) throw new Error(a+' '+r.status);
  return r.json();
}

async function load(){
  var days = document.getElementById('days').value;
  document.getElementById('kpis').innerHTML = '<div class="loading">Loading live numbers&hellip;</div>';
  try{
    var s = await getJSON('summary',days);
    var k = s.kpi||{}, rt = s.rates||{};
    var html = '';
    html += card('Downloads', k.downloads, nf(k.download_clicks)+' clicked', 'blue', '#2aabee');
    html += card('App Opens', k.app_opens, (rt.open||0)+'% of downloads', 'blue', '#2aabee');
    html += card('Registers', k.registers, (rt.register||0)+'% of opens', 'green', '#2bff92');
    html += card('Entered Game', k.gate_passed, nf(k.gate_blocked)+' hit demo lock', 'green', '#2bff92');
    html += card('Deposits', k.deposits_done, (k.deposits_amount?('₹'+nf(k.deposits_amount)+' total'):(nf(k.deposits)+' viewed')), 'gold', '#ffd166');
    html += card('Telegram', k.telegram, nf(k.telegram_joins)+' joined', 'blue', '#2aabee');
    html += card('Signals Used', k.predicts, 'live predictions', 'green', '#9effc4');
    html += card('Reg. Devices', k.reg_devices, 'saved phone IDs', 'green', '#2bff92');
    document.getElementById('kpis').innerHTML = html;

    // funnel
    var f = s.funnel||[];
    var mx = Math.max.apply(null, f.map(function(x){return x.value||0}).concat([1]));
    var top = f.length?(f[0].value||0):0;
    document.getElementById('funnel').innerHTML = f.map(function(x){
      var pct = top>0 ? Math.round((x.value||0)/top*100) : 0;
      var w   = Math.max(2, Math.round((x.value||0)/mx*100));
      return '<div class="frow"><div class="fl">'+esc(x.label)+'</div>'+
             '<div class="fbar"><i style="width:'+w+'%"></i></div>'+
             '<div class="fv">'+nf(x.value)+'<div class="fp">'+pct+'%</div></div></div>';
    }).join('') || '<div class="muted">No data yet.</div>';
  }catch(e){
    document.getElementById('kpis').innerHTML = '<div class="muted">Could not load summary ('+esc(e.message)+').</div>';
  }

  // activity feed
  try{
    var rec = await getJSON('recent',days);
    document.getElementById('feed').innerHTML = (rec&&rec.length?rec:[]).map(function(r){
      var meta = '';
      if(r.app_hack) meta += r.app_hack;
      if(r.country) meta += (meta?' · ':'')+r.country;
      if(r.device) meta += (meta?' · ':'')+r.device;
      if(r.os) meta += (meta?' ':'')+(r.os||'');
      if(r.ip) meta += (meta?' · ':'')+r.ip;
      return '<div class="ev">'+
        '<span class="tag" style="background:'+evColor(r.event)+';color:#06120a">'+esc(evLabel(r.event))+'</span>'+
        '<div class="mid"><div class="t">'+esc((r.vid||'').slice(0,10)||'visitor')+'</div><div class="m">'+esc(meta)+'</div></div>'+
        '<div class="when">'+ago(r.ts)+'</div></div>';
    }).join('') || '<div class="muted">No events in this range yet.</div>';
  }catch(e){
    document.getElementById('feed').innerHTML = '<div class="muted">Could not load activity ('+esc(e.message)+').</div>';
  }
}

document.getElementById('days').onchange = load;
document.getElementById('refresh').onclick = function(e){ e.preventDefault(); load(); };
load();
setInterval(load, 30000); // auto-refresh every 30s
</script>
</body>
</html>
