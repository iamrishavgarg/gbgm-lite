<?php
/**
 * GBGM WinGo - admin dashboard (GBGM-only).
 *
 * Self-contained and GBGM-scoped. Reads:
 *   - the GBGM-locked funnel API (/gbgm-admin/api) for app/landing telemetry
 *   - the GBGM game DB (pay_orders / users) for REAL money, via the server-only
 *     include lib/gbgm_game.php (keeps DB credentials out of the git repo).
 * It never touches the shared multi-hack dashboard or any other hack.
 *
 * Deployed to: /www/wwwroot/hacks/web/gbgm-admin/dashboard.php
 */
$HACK_SLUG  = 'gbgm-wingo';
$ADMIN_BASE = '/gbgm-admin';
$PANEL_NAME = 'GBGM WinGo';

require_once __DIR__ . '/../../app/admin/auth.php';
$me = require_admin();

// ---- REAL money from the game DB (optional include; degrades gracefully) ----
$money = null;
$depRows = [];
@include_once __DIR__ . '/../../lib/gbgm_game.php';
if (function_exists('gbgm_game_pdo')) {
    try {
        $g = gbgm_game_pdo();
        $money = $g->query("SELECT
            COUNT(CASE WHEN kind='payin' AND status='paid' THEN 1 END)                      dep_paid_n,
            COALESCE(SUM(CASE WHEN kind='payin' AND status='paid' THEN paid_amount END),0)  dep_paid_amt,
            COUNT(CASE WHEN kind='payin' AND status='pending' THEN 1 END)                   dep_pend_n,
            COALESCE(SUM(CASE WHEN kind='payin' AND status='pending' THEN amount END),0)    dep_pend_amt,
            COUNT(CASE WHEN kind='payin' AND status='failed' THEN 1 END)                    dep_fail_n,
            COUNT(CASE WHEN kind='payin' AND status='paid' AND DATE(paid_at)=CURDATE() THEN 1 END) today_n,
            COALESCE(SUM(CASE WHEN kind='payin' AND status='paid' AND DATE(paid_at)=CURDATE() THEN paid_amount END),0) today_amt,
            COUNT(CASE WHEN kind='payout' AND status='paid' THEN 1 END)                     wd_paid_n,
            COALESCE(SUM(CASE WHEN kind='payout' AND status='paid' THEN amount END),0)      wd_paid_amt
          FROM pay_orders")->fetch();
        $money['users'] = (int) $g->query("SELECT COUNT(*) FROM users")->fetchColumn();
        $money['users_today'] = (int) $g->query("SELECT COUNT(*) FROM users WHERE DATE(created_at)=CURDATE()")->fetchColumn();
        $depRows = $g->query("SELECT o.id, o.amount, o.paid_amount, o.status, o.method, o.utr,
                                     o.created_at, o.paid_at, u.phone, u.uid
                              FROM pay_orders o LEFT JOIN users u ON u.id=o.user_id
                              WHERE o.kind='payin' ORDER BY o.id DESC LIMIT 40")->fetchAll();
    } catch (Throwable $e) {
        $money = null;
    }
}
$inr = static fn($n) => '&#8377;' . number_format((float) $n, 0);
$depTotal = $money ? ((int)$money['dep_paid_n'] + (int)$money['dep_pend_n'] + (int)$money['dep_fail_n']) : 0;
$failPct  = $depTotal > 0 ? round($money['dep_fail_n'] / $depTotal * 100) : 0;
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>GBGM WinGo &mdash; Dashboard</title>
<style>
:root{--bg:#07090c;--card:#0f1620;--card2:#131d29;--line:#1f2d3b;--ink:#e9f1fa;--dim:#7e93a8;
      --green:#2bff92;--green2:#9effc4;--red:#ff5c7a;--gold:#ffd166;--blue:#2aabee}
*{box-sizing:border-box;margin:0;padding:0}
body{background:radial-gradient(900px 420px at 85% -10%,rgba(43,255,146,.08),transparent 60%),var(--bg);
  color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:16px;max-width:1040px;margin:0 auto}
a{color:inherit;text-decoration:none}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
.brand{display:flex;align-items:center;gap:10px}
.brand i{width:11px;height:11px;border-radius:50%;background:var(--green);box-shadow:0 0 14px var(--green)}
.brand b{font-size:17px;letter-spacing:.06em}
.brand span{color:var(--dim);font-size:11.5px;display:block;letter-spacing:.14em;text-transform:uppercase}
.top-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
select,.btn{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:9px;padding:8px 12px;font-size:13px;cursor:pointer}
.who{color:var(--dim);font-size:12px}
.out{color:var(--red);border:1px solid var(--line);border-radius:9px;padding:8px 12px;font-size:12px}
.tabs{display:flex;gap:7px;flex-wrap:wrap;margin:14px 0 4px}
.tabs a{font-size:12px;letter-spacing:.06em;color:var(--dim);border:1px solid var(--line);border-radius:999px;padding:7px 14px}
.tabs a.act{color:#06160d;background:var(--green);border-color:var(--green);font-weight:700}
.sec{font-size:12px;letter-spacing:.14em;color:var(--dim);text-transform:uppercase;margin:20px 0 9px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(152px,1fr));gap:11px}
.kpi{background:linear-gradient(180deg,var(--card),var(--card2));border:1px solid var(--line);border-radius:14px;padding:13px 14px}
.kpi .lbl{color:var(--dim);font-size:10.5px;text-transform:uppercase;letter-spacing:.1em}
.kpi .val{font-size:27px;font-weight:800;margin-top:6px;line-height:1}
.kpi .sub{color:var(--dim);font-size:11px;margin-top:5px}
.kpi.green .val{color:var(--green2)}.kpi.gold .val{color:var(--gold)}
.kpi.blue .val{color:#8fd4ff}.kpi.red .val{color:var(--red)}
.warn{margin-top:12px;border:1px solid rgba(255,92,122,.45);background:rgba(255,92,122,.1);
  border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.6}
.warn b{color:var(--red)}
.panel{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px;margin-top:12px}
.panel h2{font-size:13px;letter-spacing:.08em;color:var(--green2);margin-bottom:13px;text-transform:uppercase}
.frow{display:grid;grid-template-columns:150px 1fr 66px;align-items:center;gap:11px;margin-bottom:9px}
.frow .fl{font-size:13px}
.frow .fbar{height:15px;background:#0a121a;border-radius:8px;overflow:hidden;border:1px solid var(--line)}
.frow .fbar i{display:block;height:100%;background:linear-gradient(90deg,var(--green),#15c268)}
.frow .fv{text-align:right;font-weight:800;font-size:13.5px}
.frow .fp{color:var(--dim);font-size:10px;font-weight:400}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th{text-align:left;color:var(--dim);font-weight:600;font-size:10.5px;letter-spacing:.08em;
   text-transform:uppercase;padding:7px 8px;border-bottom:1px solid var(--line)}
td{padding:8px;border-bottom:1px solid #152130}
tr:last-child td{border-bottom:0}
.pill{font-size:10px;font-weight:700;padding:2px 8px;border-radius:6px;white-space:nowrap}
.p-paid{background:var(--green);color:#06160d}
.p-pend{background:var(--gold);color:#241b00}
.p-fail{background:var(--red);color:#fff}
.feed{max-height:430px;overflow:auto}
.ev{display:flex;align-items:center;gap:11px;padding:9px 4px;border-bottom:1px solid #152130}
.ev:last-child{border-bottom:0}
.ev .tag{font-size:10px;font-weight:700;padding:3px 9px;border-radius:7px;min-width:96px;text-align:center;white-space:nowrap}
.ev .mid{flex:1;min-width:0}.ev .mid .t{font-size:12.5px}
.ev .mid .m{font-size:11px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ev .when{color:var(--dim);font-size:11px;white-space:nowrap}
.muted{color:var(--dim);font-size:13px;padding:13px 4px}
.hide{display:none}
.foot{margin-top:20px;color:var(--dim);font-size:11px;text-align:center;line-height:1.7}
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
  <a href="<?= $ADMIN_BASE ?>/payments">Payments</a>
  <a href="<?= $ADMIN_BASE ?>/pixels">Meta Pixel</a>
  <a href="<?= $ADMIN_BASE ?>/health">Hack Check</a>
  <a href="<?= $ADMIN_BASE ?>/telegram">Telegram</a>
  <a href="<?= $ADMIN_BASE ?>/settings">Settings</a>
  <a href="/gbgm" target="_blank">Landing &#8599;</a>
</nav>

<?php if ($money): ?>
<!-- ===== REAL MONEY (game DB, all-time) ===== -->
<div class="sec">Real money &middot; GBGM game wallet (all time)</div>
<section class="kpis">
  <div class="kpi green"><div class="lbl">Deposits received</div>
    <div class="val"><?= $inr($money['dep_paid_amt']) ?></div>
    <div class="sub"><?= (int)$money['dep_paid_n'] ?> paid orders</div></div>
  <div class="kpi green"><div class="lbl">Today</div>
    <div class="val"><?= $inr($money['today_amt']) ?></div>
    <div class="sub"><?= (int)$money['today_n'] ?> paid today</div></div>
  <div class="kpi gold"><div class="lbl">Pending</div>
    <div class="val"><?= $inr($money['dep_pend_amt']) ?></div>
    <div class="sub"><?= (int)$money['dep_pend_n'] ?> awaiting</div></div>
  <div class="kpi red"><div class="lbl">Failed orders</div>
    <div class="val"><?= (int)$money['dep_fail_n'] ?></div>
    <div class="sub"><?= $failPct ?>% of all attempts</div></div>
  <div class="kpi blue"><div class="lbl">Game users</div>
    <div class="val"><?= number_format($money['users']) ?></div>
    <div class="sub">+<?= (int)$money['users_today'] ?> today</div></div>
  <div class="kpi"><div class="lbl">Withdrawals paid</div>
    <div class="val" style="color:#cbd8e6"><?= $inr($money['wd_paid_amt']) ?></div>
    <div class="sub"><?= (int)$money['wd_paid_n'] ?> payouts</div></div>
</section>
<?php if ($failPct >= 50 && $depTotal >= 10): ?>
<div class="warn"><b>&#9888; Payment gateway is failing most deposits.</b>
  <?= (int)$money['dep_fail_n'] ?> of <?= $depTotal ?> deposit attempts failed (<?= $failPct ?>%),
  while only <?= (int)$money['dep_paid_n'] ?> went through. Users are trying to pay and cannot.
  Check the UPI/payment provider before spending anything more on traffic &mdash;
  see <a href="<?= $ADMIN_BASE ?>/payments" style="color:var(--gold);text-decoration:underline">Payments</a>.</div>
<?php endif; ?>
<?php else: ?>
<div class="warn">Game DB not connected, so real deposit figures are unavailable.
  The app/landing funnel below still works. (Expected include: <code>lib/gbgm_game.php</code>.)</div>
<?php endif; ?>

<!-- ===== APP / LANDING FUNNEL ===== -->
<div class="sec">App &amp; landing funnel <span id="rangeLbl"></span></div>
<section class="kpis" id="kpis"><div class="muted">Loading&hellip;</div></section>

<div class="panel">
  <h2>Conversion funnel</h2>
  <div id="funnel"><div class="muted">Loading&hellip;</div></div>
</div>

<!-- ===== DETAIL TABS ===== -->
<nav class="tabs" style="margin-top:18px">
  <a href="#" class="act" data-tab="feed">Live activity</a>
  <a href="#" data-tab="deps">Deposit orders</a>
  <a href="#" data-tab="tg">Telegram funnel</a>
  <a href="#" data-tab="err">App errors</a>
</nav>

<div class="panel tabp" id="tab-feed">
  <h2>Live activity feed</h2>
  <div class="feed" id="feed"><div class="muted">Loading&hellip;</div></div>
</div>

<div class="panel tabp hide" id="tab-deps">
  <h2>Deposit orders (real money)</h2>
  <?php if ($depRows): ?>
  <div style="overflow:auto"><table>
    <thead><tr><th>#</th><th>Phone</th><th>Amount</th><th>Paid</th><th>Status</th><th>Method</th><th>Created</th></tr></thead>
    <tbody>
    <?php foreach ($depRows as $d):
      $cls = $d['status']==='paid' ? 'p-paid' : ($d['status']==='pending' ? 'p-pend' : 'p-fail'); ?>
      <tr>
        <td style="color:var(--dim)"><?= (int)$d['id'] ?></td>
        <td><?= htmlspecialchars($d['phone'] ?: ($d['uid'] ?: '-')) ?></td>
        <td><b><?= $inr($d['amount']) ?></b></td>
        <td><?= $inr($d['paid_amount']) ?></td>
        <td><span class="pill <?= $cls ?>"><?= htmlspecialchars(strtoupper($d['status'])) ?></span></td>
        <td style="color:var(--dim)"><?= htmlspecialchars($d['method'] ?: '-') ?></td>
        <td style="color:var(--dim)"><?= htmlspecialchars($d['created_at']) ?></td>
      </tr>
    <?php endforeach; ?>
    </tbody></table></div>
  <?php else: ?><div class="muted">No deposit orders available.</div><?php endif; ?>
</div>

<div class="panel tabp hide" id="tab-tg">
  <h2>Telegram funnel</h2>
  <div id="tgFunnel"><div class="muted">Loading&hellip;</div></div>
</div>

<div class="panel tabp hide" id="tab-err">
  <h2>App JS errors (self-reported by the app)</h2>
  <div class="feed" id="errFeed"><div class="muted">Loading&hellip;</div></div>
</div>

<div class="foot">GBGM WinGo only &middot; other hacks are tracked separately.<br>
Money figures come from the GBGM game wallet; funnel figures from the app &amp; landing beacons.</div>

<script>
var BASE = document.body.getAttribute('data-base');
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
function nf(n){return (n==null?0:n).toLocaleString('en-IN');}

var EVMAP = {
  visit:['Landing visit','#394b5e'], download_click:['Download tapped','#394b5e'],
  download_start:['APK download','#2aabee'], app_open:['App opened','#2aabee'],
  register_click:['Register / panel','#ffd166'], register_done:['Registered','#2bff92'],
  gate_blocked:['6 demos used (lock)','#ff9f43'], gate_passed:['Entered live game','#2bff92'],
  predict_used:['Signal used','#9effc4'], deposit_view:['Deposit viewed','#ffd166'],
  deposit_done:['DEPOSIT DONE','#2bff92'], telegram_view:['Telegram popup seen','#2aabee'],
  telegram_click:['Telegram tapped','#2aabee'], telegram_join:['Telegram joined','#2aabee'],
  learn_click:['Tutorial opened','#8fd4ff'], app_error:['APP JS ERROR','#ff5c7a'],
  apk_update_click:['Update tapped','#394b5e']
};
function evL(e){return (EVMAP[e]||[e,'#394b5e'])[0];}
function evC(e){return (EVMAP[e]||[e,'#394b5e'])[1];}
function ago(ts){ if(!ts) return '';
  var t=new Date(String(ts).replace(' ','T')).getTime(); if(isNaN(t)) return esc(ts);
  var s=Math.max(0,(Date.now()-t)/1000);
  if(s<60)return Math.round(s)+'s ago'; if(s<3600)return Math.round(s/60)+'m ago';
  if(s<86400)return Math.round(s/3600)+'h ago'; return Math.round(s/86400)+'d ago'; }
function card(l,v,s,cls){return '<div class="kpi '+cls+'"><div class="lbl">'+esc(l)+'</div><div class="val">'+nf(v)+
  '</div>'+(s?'<div class="sub">'+esc(s)+'</div>':'')+'</div>';}
async function getJSON(a,days){
  var r=await fetch(BASE+'/api?a='+a+'&days='+days,{cache:'no-store',credentials:'same-origin'});
  if(!r.ok) throw new Error(a+' '+r.status); return r.json(); }

function row(label,val,top,max){
  var pct = top>0?Math.round(val/top*100):0, w=Math.max(2,Math.round(val/Math.max(1,max)*100));
  return '<div class="frow"><div class="fl">'+esc(label)+'</div><div class="fbar"><i style="width:'+w+'%"></i></div>'+
         '<div class="fv">'+nf(val)+'<div class="fp">'+pct+'%</div></div></div>';
}

async function load(){
  var days=document.getElementById('days').value;
  document.getElementById('rangeLbl').textContent = '(' + (days==='1'?'today':'last '+days+' days') + ')';
  try{
    var s=await getJSON('summary',days), k=s.kpi||{}, rt=s.rates||{}, h='';
    h+=card('Downloads',k.downloads,nf(k.download_clicks)+' clicked','blue');
    h+=card('App opens',k.app_opens,(rt.open||0)+'% of downloads','blue');
    h+=card('Registers',k.registers,(rt.register||0)+'% of opens','green');
    h+=card('Entered game',k.gate_passed,nf(k.gate_blocked)+' hit demo lock','green');
    h+=card('Deposit screen',k.deposits,'viewed the 1500 screen','gold');
    h+=card('Telegram',k.telegram,nf(k.telegram_joins)+' joined','blue');
    h+=card('Signals used',k.predicts,'live predictions','green');
    h+=card('Reg. devices',k.reg_devices,'saved phone IDs','green');
    document.getElementById('kpis').innerHTML=h;

    var f=s.funnel||[], mx=Math.max.apply(null,f.map(function(x){return x.value||0}).concat([1]));
    var top=f.length?(f[0].value||0):0;
    document.getElementById('funnel').innerHTML =
      f.map(function(x){return row(x.label,x.value||0,top,mx)}).join('') || '<div class="muted">No data yet.</div>';
  }catch(e){ document.getElementById('kpis').innerHTML='<div class="muted">Summary failed: '+esc(e.message)+'</div>'; }

  try{
    var rec=await getJSON('recent',days), all=rec||[];
    document.getElementById('feed').innerHTML = all.map(function(r){
      var m=[r.app_hack,r.country,r.device,r.os,r.ip].filter(Boolean).join(' · ');
      return '<div class="ev"><span class="tag" style="background:'+evC(r.event)+';color:#06120a">'+esc(evL(r.event))+
        '</span><div class="mid"><div class="t">'+esc(String(r.vid||'').slice(0,10)||'visitor')+
        '</div><div class="m">'+esc(m)+'</div></div><div class="when">'+ago(r.ts)+'</div></div>';
    }).join('') || '<div class="muted">No events in this range.</div>';

    var errs = all.filter(function(r){return r.event==='app_error'});
    document.getElementById('errFeed').innerHTML = errs.map(function(r){
      return '<div class="ev"><span class="tag" style="background:#ff5c7a;color:#fff">JS ERROR</span>'+
        '<div class="mid"><div class="t">'+esc(r.meta||'')+'</div><div class="m">'+esc(String(r.vid||'').slice(0,10))+
        ' · '+esc(r.os||'')+' '+esc(r.device||'')+'</div></div><div class="when">'+ago(r.ts)+'</div></div>';
    }).join('') || '<div class="muted">No app errors reported &mdash; good.</div>';

    var seen=all.filter(function(r){return r.event==='telegram_view'}).length;
    var tapd=all.filter(function(r){return r.event==='telegram_click'}).length;
    var join=all.filter(function(r){return r.event==='telegram_join'}).length;
    var tmx=Math.max(seen,tapd,join,1);
    document.getElementById('tgFunnel').innerHTML =
      row('Popup seen',seen,seen,tmx)+row('Join tapped',tapd,seen,tmx)+row('Joined channel',join,seen,tmx)+
      '<div class="muted" style="padding-top:6px">How many people saw the Telegram pitch versus actually joined.</div>';
  }catch(e){ document.getElementById('feed').innerHTML='<div class="muted">Activity failed: '+esc(e.message)+'</div>'; }
}

document.querySelectorAll('.tabs a[data-tab]').forEach(function(a){
  a.addEventListener('click', function(e){
    e.preventDefault();
    document.querySelectorAll('.tabs a[data-tab]').forEach(function(x){x.classList.remove('act')});
    a.classList.add('act');
    document.querySelectorAll('.tabp').forEach(function(p){p.classList.add('hide')});
    document.getElementById('tab-'+a.getAttribute('data-tab')).classList.remove('hide');
  });
});
document.getElementById('days').onchange = load;
document.getElementById('refresh').onclick = function(e){ e.preventDefault(); load(); };
load();
setInterval(load, 30000);
</script>
</body>
</html>
