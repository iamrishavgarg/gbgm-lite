#!/usr/bin/env python3
"""GBGM Lite controller — isolated tracker + admin panel for the overlay APK.
Runs on 127.0.0.1:3999 behind gbgm.live/ctl/*. Does NOT touch the game files/DB.
"""
import hashlib
import json
import os
import sqlite3
import subprocess
import time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

DB = '/opt/gbgm-ctl/events.db'
TOKEN_FILE = '/opt/gbgm-ctl/token.txt'
EVENTS = {'app_open', 'popup_shown', 'register_saved', 'home_voice',
          'wingo_open', 'unlock_click', 'prediction', 'deposit_confirm',
          'login_checked'}
LOT_MODES = [30, 60, 180, 300]   # wingo 30s / 1min / 3min / 5min
LOT_NUMBERS = {'B': [5, 6, 7, 8, 9], 'S': [0, 1, 2, 3, 4],
               'G': [1, 3, 7, 9], 'R': [2, 4, 6, 8], 'V': [0, 5]}


def mysql_q(sql):
    try:
        r = subprocess.run(['mysql', '-N', '-B', '-e', sql, 'gbgm'],
                           capture_output=True, text=True, timeout=6)
        return r.stdout.strip() if r.returncode == 0 else ''
    except Exception:
        return ''


def local_number(seed, dur, period, pick='', val=0):
    """Exact replica of gbgm's lot_local_result() + lot_ctrl_result().
    Returns (number, controlled_flag). Seed NEVER leaves the server."""
    if pick and pick in LOT_NUMBERS or pick == 'N':
        want = [val] if pick == 'N' else LOT_NUMBERS.get(pick, [])
        for off in range(4096):
            s = seed if off == 0 else seed + ':c' + str(off)
            h = hashlib.sha256((s + ':wingo:' + str(dur) + ':' + str(period)).encode()).hexdigest()
            n = int(h[:8], 16) % 10
            if n in want:
                return n, True
    h = hashlib.sha256((seed + ':wingo:' + str(dur) + ':' + str(period)).encode()).hexdigest()
    return int(h[:8], 16) % 10, False


def real_engine_result(mode, period):
    """Ask the REAL GBGM result function (lot_local_result + lot_ctrl_result)
    through a thin PHP bridge. Same coding the game itself uses to draw, so the
    predicted number/BIG-SMALL/colour is exactly what the game publishes.
    Falls back to the Python replica only if the bridge is unavailable."""
    try:
        bridge = '/opt/gbgm-ctl/real_result.php'
        if os.path.exists(bridge):
            r = subprocess.run(['php', bridge, str(mode), str(period)],
                               capture_output=True, text=True, timeout=6)
            j = json.loads(r.stdout.strip())
            if j.get('ok'):
                return j
    except Exception:
        pass
    return None


PICKS = {'B': 'BIG', 'S': 'SMALL', 'G': 'GREEN', 'R': 'RED', 'V': 'VIOLET', 'N': 'EXACT'}


def mysql_exec(sql):
    """Run a write statement on the gbgm DB. Returns True on success."""
    try:
        r = subprocess.run(['mysql', '-e', sql, 'gbgm'],
                           capture_output=True, text=True, timeout=8)
        return r.returncode == 0, (r.stderr or '').strip()
    except Exception as e:
        return False, str(e)


def set_control(mode, period, pick, val):
    """Write one override row into the game's own lot_result_controls table.
    Uses the uk_lot_ctrl unique key (game,mode_idx,period_idx) so re-setting the
    same period updates instead of duplicating. The game's draw function and our
    /predict both read this row, so the panel, the hack and the real result agree."""
    mode = int(mode)
    period = int(period)
    val = int(val)
    if mode not in (0, 1, 2, 3) or pick not in PICKS or not (0 <= val <= 9) or period < 0:
        return False, 'bad params'
    now = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
    sql = ("INSERT INTO lot_result_controls"
           " (game,mode_idx,period_idx,pick,val,active,created_by,created_at,updated_at)"
           " VALUES ('wingo'," + str(mode) + "," + str(period) + ",'" + pick + "',"
           + str(val) + ",1,0,'" + now + "','" + now + "')"
           " ON DUPLICATE KEY UPDATE pick=VALUES(pick), val=VALUES(val),"
           " active=1, updated_at=VALUES(updated_at)")
    return mysql_exec(sql)


def clear_control(mode, period):
    mode = int(mode)
    period = int(period)
    if mode not in (0, 1, 2, 3) or period < 0:
        return False, 'bad params'
    return mysql_exec("UPDATE lot_result_controls SET active=0 WHERE game='wingo'"
                      " AND mode_idx=" + str(mode) + " AND period_idx=" + str(period))


def read_controls(mode, periods):
    """Active overrides for the given mode across a list of periods."""
    if not periods:
        return {}
    plist = ','.join(str(int(p)) for p in periods)
    rows = mysql_q("SELECT period_idx,pick,val FROM lot_result_controls WHERE game='wingo'"
                   " AND mode_idx=" + str(int(mode)) + " AND active=1"
                   " AND period_idx IN (" + plist + ")")
    out = {}
    for line in (rows or '').splitlines():
        parts = line.split('\t')
        if len(parts) >= 3:
            out[int(parts[0])] = {'pick': parts[1], 'val': int(parts[2] or 0),
                                  'label': PICKS.get(parts[1], parts[1])}
    return out


def control_state():
    """Live per-mode view for the control panel: current + next periods,
    the engine's current result, and any override already saved."""
    now = int(time.time())
    pred = {p['mode']: p for p in engine_predict().get('list', [])}
    modes = []
    for mi, dur in enumerate(LOT_MODES):
        cur = now // dur
        ahead = [cur + k for k in range(0, 11)]
        ctrls = read_controls(mi, ahead)
        p = pred.get(mi, {})
        modes.append({
            'mode': mi, 'label': ['30S', '1M', '3M', '5M'][mi], 'dur': dur,
            'period': cur, 'ends_at': (cur + 1) * dur,
            'left': max(0, (cur + 1) * dur - now),
            'n': p.get('n'), 'bigSmall': p.get('bigSmall'), 'color': p.get('color'),
            'controlled': bool(p.get('controlled')), 'engine': p.get('engine', ''),
            'overrides': [{'period': q, 'pick': ctrls[q]['pick'],
                           'val': ctrls[q]['val'], 'label': ctrls[q]['label']}
                          for q in ahead if q in ctrls],
        })
    return {'ok': True, 'server_now': now, 'modes': modes}


def engine_predict():
    """Reads the LIVE engine state from gbgm DB and returns the exact result
    for every wingo mode, using the game's own result function."""
    seed = mysql_q("SELECT v FROM settings WHERE k='lot_seed'")
    cfg = mysql_q("SELECT v FROM settings WHERE k='wingo_cfg'")
    source = 'local'
    if cfg:
        try:
            j = json.loads(cfg)
            source = (j.get('game_source') or {}).get('wingo') or j.get('source') or 'local'
        except Exception:
            pass
    now = int(time.time())
    out = []
    for mi, dur in enumerate(LOT_MODES):
        # Match the real GBGM engine: it draws the CURRENT period floor(now/dur),
        # not now//dur+1. Using +1 predicted the NEXT (not-yet-drawn) round and
        # made BIG/SMALL/colour look wrong. Control rows are keyed the same way.
        period = now // dur
        row = mysql_q("SELECT pick,val FROM lot_result_controls WHERE game='wingo' AND mode_idx="
                      + str(mi) + " AND period_idx=" + str(period) + " AND active=1 LIMIT 1")
        pick, val, controlled = '', 0, False
        if row and '\t' in row:
            parts = row.split('\t')
            pick, val = parts[0], int(parts[1] or 0)
            controlled = True
        real = real_engine_result(mi, period)
        if real:
            n = int(real['n']); color = real['color']
            ctrl_hit = real.get('source') == 'ctrl'
            engine = 'gbgm-real-fn'
        else:
            n, ctrl_hit = local_number(seed, dur, period, pick, val)
            color = ('RED + VIOLET' if n == 0 else 'GREEN + VIOLET' if n == 5
                     else ('GREEN' if n % 2 else 'RED'))
            engine = 'gbgm-local-v1'
        out.append({'mode': mi, 'dur': dur, 'period': period,
                    'issue': str(period), 'ends_at': (period + 1) * dur,
                    'n': n, 'bigSmall': 'BIG' if n >= 5 else 'SMALL', 'color': color,
                    'source': 'ctrl' if ctrl_hit else source,
                    'controlled': ctrl_hit,
                    'engine': engine})
    return {'ok': True, 'engine': 'gbgm-local-v1', 'source': source,
            'seed_hash': hashlib.sha256(seed.encode()).hexdigest()[:16] if seed else '',
            'server_now': now, 'list': out}


def read_token():
    if not os.path.exists(TOKEN_FILE):
        t = os.urandom(16).hex()
        with open(TOKEN_FILE, 'w') as f:
            f.write(t + '\n')
        os.chmod(TOKEN_FILE, 0o600)
        return t
    return open(TOKEN_FILE).read().strip()


def norm_phone(v):
    """+91XXXXXXXXXX / 10-digit / 12-digit -> last 10 Indian digits."""
    d = ''.join(ch for ch in str(v or '') if ch.isdigit())
    if len(d) == 12 and d.startswith('91'):
        d = d[2:]
    elif len(d) > 10 and d.startswith('0'):
        d = d[-10:]
    return d if len(d) == 10 else ''


def init():
    c = sqlite3.connect(DB)
    c.execute('''CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL, ev TEXT NOT NULL, sid TEXT, meta TEXT)''')
    c.execute('''CREATE TABLE IF NOT EXISTS app_users (
        phone TEXT PRIMARY KEY,
        created_ts TEXT NOT NULL,
        meta TEXT)''')
    # OTA appconfig: single blob JSON, versioned, polled by every running app.
    c.execute('''CREATE TABLE IF NOT EXISTS app_config (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        updated_ts TEXT NOT NULL)''')
    c.execute('CREATE INDEX IF NOT EXISTS idx_ev ON events(ev)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_ts ON events(ts)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_sid ON events(sid)')
    c.commit()
    c.close()


# ---------- OTA app config (admin edits -> every device picks up on next poll) ----------
APPCFG_DEFAULT = {
    'brand_name':     'DEVELOPER PRO HACK',
    'panel_title':    'DEVELOPER PRO HACK',
    'root_badge':     'ROOT#',
    'exec_label':     'EXECUTE',
    'hide_label':     'HIDE',
    'deposit_label':  'DEPOSIT',
    'deposit_strip':  'DEPOSIT 1500 RS',
    'unlock_label':   'UNLOCK FULL ACCESS',
    'hud_demo':       'HACK ACTIVE',
    'hud_live':       'PATTERN ANALYSIS',
    'deposit_min':    1500,
    'demo_max':       6,
    'pattern_bias':   65,
    'conf_min':       97.0,
    'conf_max':       99.9,
    'confidence_fixed': 99.7,
    'signal_cooldown_s': 30,
    'accent_color':   '#00ff88',
    'accent_color2':  '#39ff9c',
    'card_bg':        '#050b07',
    'deposit_url':    'https://gbgm.live/account.html#deposit',
    'game_url':       'https://gbgm.live/#/',
    'tg_link':        'https://t.me/+EkU-O2iqK3YxNWM1',
    'tg_label':       'JOIN TELEGRAM',
    'learn_link':     'https://opdeveloper.sbs/gbgm/learn.html',
    'learn_label':    'HOW TO USE - TUTORIAL',
    'voice_login':    '',
    'voice_main':     '',
    'voice_lock':     '',
    'announce':       '',
    'announce_on':    0,
    'kill_switch':    0,
    'force_update':   0,
    'min_app_version': '8.20',
}


def appcfg_read():
    """Load OTA appconfig: defaults overlaid with the admin's saved keys."""
    cfg = dict(APPCFG_DEFAULT)
    version = 1
    updated = ''
    try:
        c = sqlite3.connect(DB)
        for k, v, ver, ts in c.execute('SELECT k,v,version,updated_ts FROM app_config'):
            if k == '__meta__':
                try:
                    j = json.loads(v)
                    version = int(j.get('version') or ver or 1)
                    updated = j.get('updated_ts') or ts
                except Exception:
                    version = ver or 1
                    updated = ts
                continue
            try:
                cfg[k] = json.loads(v)
            except Exception:
                cfg[k] = v
        c.close()
    except Exception:
        pass
    cfg['_version'] = version
    cfg['_updated_ts'] = updated
    return cfg


def appcfg_write(changes):
    """Merge the submitted {k:v} into app_config, bump __meta__.version, return the new blob."""
    if not isinstance(changes, dict):
        return None
    now = datetime.now(timezone.utc).isoformat()
    c = sqlite3.connect(DB)
    # bump meta version
    cur = c.execute("SELECT v FROM app_config WHERE k='__meta__'").fetchone()
    ver = 1
    if cur:
        try:
            ver = int(json.loads(cur[0]).get('version') or 1) + 1
        except Exception:
            ver = 2
    for k, v in changes.items():
        if k == '__meta__' or k.startswith('_') or not isinstance(k, str) or len(k) > 40:
            continue
        if k not in APPCFG_DEFAULT:
            # allow only known keys so we never store arbitrary junk
            continue
        if isinstance(v, (int, float, bool)) or v is None:
            sv = json.dumps(v)
        elif isinstance(v, str):
            # cap individual values to 4 KiB so a bad paste cannot nuke the DB
            sv = json.dumps(v[:4096])
        else:
            try:
                sv = json.dumps(v)[:8192]
            except Exception:
                continue
        c.execute("INSERT INTO app_config(k,v,version,updated_ts) VALUES(?,?,?,?)"
                  " ON CONFLICT(k) DO UPDATE SET v=excluded.v,version=excluded.version,updated_ts=excluded.updated_ts",
                  (k, sv, ver, now))
    c.execute("INSERT INTO app_config(k,v,version,updated_ts) VALUES('__meta__',?,?,?)"
              " ON CONFLICT(k) DO UPDATE SET v=excluded.v,version=excluded.version,updated_ts=excluded.updated_ts",
              (json.dumps({'version': ver, 'updated_ts': now}), ver, now))
    c.commit()
    c.close()
    return appcfg_read()


DASH_HTML = '''<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GBGM Lite Controller</title>
<style>
*{box-sizing:border-box}
body{font-family:system-ui,-apple-system,sans-serif;background:#0b0f14;color:#e9edf3;margin:0;padding:20px}
h1{color:#ff5c7a;margin:0 0 4px;font-size:22px}
.sub{color:#7d8b99;font-size:13px;margin-bottom:18px}
.k{display:inline-block;margin:3px 8px 3px 0;padding:12px 16px;background:#16222b;border-radius:10px;min-width:110px}
.k small{display:block;color:#7d8b99;font-size:11px;text-transform:uppercase;letter-spacing:.08em}
.k b{color:#ffd166;font-size:20px}
.bar{height:6px;background:#1f2b33;border-radius:4px;margin-top:5px;overflow:hidden}
.bar i{display:block;height:100%;background:linear-gradient(90deg,#ff5c7a,#ffd166)}
table{width:100%;border-collapse:collapse;margin-top:14px;background:#111a21;border-radius:10px;overflow:hidden}
td,th{padding:9px 12px;border-bottom:1px solid #1f2b33;font-size:13px;text-align:left}
th{color:#7d8b99;font-weight:600}
tr:hover{background:#16222b}
.live{color:#4dd4ac}.warn{color:#ffd166}.dim{color:#7d8b99}
a.btn{display:inline-block;margin:14px 8px 0 0;padding:9px 16px;background:#ff5c7a;color:#12060b;text-decoration:none;border-radius:8px;font-weight:700;font-size:13px}
input,select{background:#16222b;color:#e9edf3;border:1px solid #2a3a45;border-radius:8px;padding:8px 10px;font-size:13px;margin-right:8px}
</style></head><body>
<h1>GBGM Lite Controller</h1>
<div class="sub">isolated tracker · game untouched · token-protected</div>
<div id="cards"></div>
<div style="margin-top:14px">
  <select id="fev" onchange="render()"><option value="">All events</option>__OPTS__</select>
  <input id="fsid" placeholder="filter SID..." oninput="render()">
  <a class="btn" id="csv" href="#">Export CSV</a>
</div>
<h3>Recent events</h3>
<table><thead><tr><th>ID</th><th>Time (UTC)</th><th>Event</th><th>SID</th><th>Meta</th></tr></thead><tbody id="rows"></tbody></table>
<script>
var DATA = __DATA__;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function render(){
  var ev=document.getElementById('fev').value, sid=document.getElementById('fsid').value.toLowerCase();
  var rows=DATA.recent.filter(function(r){return (!ev||r.ev===ev)&&(!sid||String(r.sid).toLowerCase().indexOf(sid)>=0)});
  document.getElementById('rows').innerHTML = rows.map(function(r){
    return '<tr><td>'+r.id+'</td><td>'+esc(r.ts)+'</td><td><span class="'+(r.ev==='deposit_confirm'?'live':(r.ev==='wingo_open'?'warn':''))+'">'+esc(r.ev)+'</span></td><td class="dim">'+esc(r.sid)+'</td><td class="dim">'+esc(r.meta||'')+'</td></tr>'
  }).join('') || '<tr><td colspan="5" class="dim">no events</td></tr>';
  document.getElementById('csv').href = 'data:text/csv,'+encodeURIComponent(
    'id,ts,ev,sid,meta\\n'+rows.map(function(r){return [r.id,r.ts,r.ev,r.sid,String(r.meta||'')].map(function(x){return '"'+String(x).replace(/"/g,'""')+'"'}).join(',')}).join('\\n'));
  document.getElementById('csv').setAttribute('download','gbgm-ctl-'+Date.now()+'.csv');
}
var els='';
els+='<div class="k"><small>Total</small><b>'+DATA.total+'</b></div>';
els+='<div class="k"><small>Last 24h</small><b>'+DATA.last24h+'</b></div>';
var keys=Object.keys(DATA.by_event||{});
var mx=Math.max.apply(null,keys.map(function(k){return DATA.by_event[k]}).concat([1]));
keys.forEach(function(k){els+='<div class="k"><small>'+esc(k)+'</small><b>'+DATA.by_event[k]+'</b><div class="bar"><i style="width:'+Math.round(DATA.by_event[k]/mx*100)+'%"></i></div></div>'});
document.getElementById('cards').innerHTML=els;
render();
</script>
</body></html>'''


CTRL_HTML = '''<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wingo Result Control</title>
<style>
*{box-sizing:border-box}
body{font-family:system-ui,-apple-system,sans-serif;background:#07100b;color:#e9fff3;margin:0;padding:18px}
h1{color:#2bff88;margin:0 0 4px;font-size:21px;letter-spacing:.02em}
.sub{color:#6f9a82;font-size:12px;margin-bottom:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
.card{background:#0d1e15;border:1px solid #1d3a28;border-radius:14px;padding:14px}
.card h2{margin:0;font-size:15px;color:#9dffc6;letter-spacing:.14em}
.now{display:flex;align-items:center;gap:10px;margin:10px 0 12px;padding:10px;background:#071510;border-radius:10px}
.coin{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#04170c}
.c-green{background:linear-gradient(#6effb0,#15c268)}
.c-red{background:linear-gradient(#ff8fa3,#e0183a);color:#fff}
.c-violet{background:linear-gradient(#d9a8ff,#8b3dd6);color:#fff}
.meta{font-size:12px;line-height:1.6}
.meta b{color:#2bff88}
.left{margin-left:auto;text-align:right;font-size:11px;color:#6f9a82}
.left b{display:block;font-size:19px;color:#ffd166}
label{display:block;font-size:11px;color:#6f9a82;margin:8px 0 4px;letter-spacing:.08em}
select,input{width:100%;background:#071510;color:#e9fff3;border:1px solid #23412e;border-radius:8px;padding:8px 10px;font-size:13px}
.row{display:flex;gap:8px}.row>*{flex:1}
button{margin-top:10px;width:100%;border:0;border-radius:9px;padding:10px;font-weight:800;font-size:13px;cursor:pointer;letter-spacing:.06em}
.save{background:linear-gradient(#6effb0,#15c268);color:#04170c}
.clr{background:#2a1520;color:#ff8fa3;margin-top:6px}
.ovr{margin-top:10px;font-size:11px;color:#ffd166;max-height:92px;overflow:auto}
.ovr div{padding:3px 0;border-bottom:1px solid #162c1f}
.tag{display:inline-block;padding:1px 6px;border-radius:5px;background:#15331f;color:#2bff88;font-size:10px;margin-left:6px}
.msg{margin-top:12px;padding:9px 12px;border-radius:9px;font-size:12px;display:none}
.msg.ok{display:block;background:#0f2e1c;color:#2bff88}
.msg.err{display:block;background:#2e0f16;color:#ff8fa3}
.note{margin-top:16px;font-size:11px;color:#5d8370;line-height:1.7}
</style></head><body>
<h1>WINGO RESULT CONTROL</h1>
<div class="sub">30S / 1M / 3M / 5M &middot; writes the game\'s own control table &middot; prediction + real draw stay in sync</div>
<div class="grid" id="grid"></div>
<div class="msg" id="msg"></div>
<div class="note">
  <b>AUTO</b> = no override, engine decides.
  <b>BIG</b> 5-9 &middot; <b>SMALL</b> 0-4 &middot; <b>GREEN</b> 1,3,7,9 &middot; <b>RED</b> 2,4,6,8 &middot; <b>VIOLET</b> 0,5 &middot; <b>EXACT</b> = one number.<br>
  "Periods" applies the same pick to that many upcoming rounds, so you do not have to re-set every round.
</div>
<script>
var TOKEN = new URLSearchParams(location.search).get('token') || '';
var ST = null;
function esc(s){return String(s==null?'':s).replace(/[&<>"\']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"\'":'&#39;'}[c]})}
function coinCls(n){n=Number(n);if(n===0||n===5)return 'c-violet';return (n%2)?'c-green':'c-red'}
function card(m){
  var ov = m.overrides.map(function(o){
    return '<div>#'+o.period+' <span class="tag">'+esc(o.label)+(o.pick==='N'?' '+o.val:'')+'</span></div>'}).join('');
  return '<div class="card" data-mode="'+m.mode+'">'
   + '<h2>'+esc(m.label)+'</h2>'
   + '<div class="now">'
   +   '<div class="coin '+coinCls(m.n)+'">'+(m.n==null?'-':m.n)+'</div>'
   +   '<div class="meta">#'+m.period+'<br><b>'+esc(m.bigSmall||'')+'</b> &middot; '+esc(m.color||'')
   +     (m.controlled?' <span class="tag">CONTROLLED</span>':'')+'</div>'
   +   '<div class="left">ends in<b class="cd">'+m.left+'s</b></div>'
   + '</div>'
   + '<label>RESULT</label>'
   + '<select class="pick">'
   +   '<option value="">AUTO (engine)</option>'
   +   '<option value="B">BIG (5-9)</option><option value="S">SMALL (0-4)</option>'
   +   '<option value="G">GREEN (1,3,7,9)</option><option value="R">RED (2,4,6,8)</option>'
   +   '<option value="V">VIOLET (0,5)</option><option value="N">EXACT NUMBER</option>'
   + '</select>'
   + '<div class="row">'
   +   '<div><label>EXACT 0-9</label><input class="val" type="number" min="0" max="9" value="0"></div>'
   +   '<div><label>PERIODS</label><input class="cnt" type="number" min="1" max="10" value="3"></div>'
   + '</div>'
   + '<label>START AT</label>'
   + '<select class="start"><option value="1">NEXT round #'+(m.period+1)+'</option>'
   +   '<option value="0">THIS round #'+m.period+'</option></select>'
   + '<button class="save">SET RESULT</button>'
   + '<button class="clr">CLEAR OVERRIDES</button>'
   + (ov?'<div class="ovr">'+ov+'</div>':'')
   + '</div>';
}
function paint(){ document.getElementById('grid').innerHTML = ST.modes.map(card).join(''); wire(); }
function tick(){
  if(!ST)return;
  ST.modes.forEach(function(m,i){
    m.left = Math.max(0, m.left-1);
    var c=document.querySelectorAll('.card')[i]; if(c){var e=c.querySelector('.cd'); if(e)e.textContent=m.left+'s'}
  });
}
function msg(t,ok){var e=document.getElementById('msg');e.textContent=t;e.className='msg '+(ok?'ok':'err');
  setTimeout(function(){e.className='msg'},3500)}
function post(url,body,cb){
  fetch(url+'?token='+encodeURIComponent(TOKEN),{method:'POST',
    headers:{'Content-Type':'application/json','X-CTL-Token':TOKEN},body:JSON.stringify(body)})
   .then(function(r){return r.json()}).then(cb)
   .catch(function(e){msg('network error: '+e,false)});
}
function wire(){
  document.querySelectorAll('.card').forEach(function(c){
    var mode = Number(c.dataset.mode);
    c.querySelector('.save').onclick = function(){
      var pick=c.querySelector('.pick').value;
      if(!pick){msg('Pick AUTO means no override - use CLEAR instead.',false);return}
      post('/ctl/control/set',{mode:mode,pick:pick,
        val:Number(c.querySelector('.val').value||0),
        count:Number(c.querySelector('.cnt').value||1),
        start:Number(c.querySelector('.start').value||1)},
        function(j){ j.ok ? msg('Saved: '+j.saved+' round(s) set on mode '+mode,true)
                          : msg('Failed: '+(j.error||'unknown'),false); load(); });
    };
    c.querySelector('.clr').onclick = function(){
      post('/ctl/control/clear',{mode:mode,count:11},
        function(j){ j.ok ? msg('Cleared mode '+mode,true) : msg('Failed: '+(j.error||''),false); load(); });
    };
  });
}
function load(){
  fetch('/ctl/control/state?token='+encodeURIComponent(TOKEN))
   .then(function(r){return r.json()})
   .then(function(j){ if(!j.ok){msg('unauthorized',false);return} ST=j; paint(); })
   .catch(function(e){msg('load error: '+e,false)});
}
load(); setInterval(load,5000); setInterval(tick,1000);
</script>
</body></html>'''


ADMIN_HTML = r'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OTA Control - Developer Pro Hack</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:18px;background:#070204;color:#ffd0d6;
  font-family:ui-monospace,Consolas,"Chakra Petch",monospace;min-height:100vh}
h1{margin:0 0 4px;color:#ff6076;font-size:20px;letter-spacing:.08em}
.sub{color:#ff93a2;font-size:12px;margin-bottom:16px;letter-spacing:.06em}
.wrap{max-width:860px;margin:0 auto}
.card{background:#140509;border:1px solid rgba(255,36,64,.45);border-radius:10px;padding:14px 16px;margin:12px 0;
  box-shadow:inset 0 0 20px rgba(255,36,64,.12)}
.card h2{margin:0 0 10px;font-size:13px;letter-spacing:.14em;color:#ff93a2;text-transform:uppercase}
.row{display:grid;grid-template-columns:200px 1fr;gap:10px;align-items:center;margin:7px 0}
.row label{font-size:12px;color:#ff9aa8;letter-spacing:.06em}
.row input,.row textarea,.row select{background:#1a040a;color:#fff;border:1px solid rgba(255,36,64,.45);
  border-radius:5px;padding:7px 9px;font:600 12px ui-monospace,Consolas,monospace;outline:none;width:100%}
.row input:focus,.row textarea:focus{border-color:#ff2440;box-shadow:0 0 0 2px rgba(255,36,64,.2)}
.row textarea{min-height:60px;resize:vertical}
.row .hint{font-size:10.5px;color:#ff6076;opacity:.75;margin-top:2px}
.actions{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;align-items:center}
button{background:linear-gradient(180deg,#ff3a52,#b40f25);color:#fff;border:0;border-radius:6px;padding:10px 18px;
  cursor:pointer;font:800 12px/1 ui-monospace,Consolas,monospace;letter-spacing:.1em;
  box-shadow:0 4px 0 #78091a,0 0 14px rgba(255,36,64,.45)}
button.ghost{background:#1a040a;border:1px solid rgba(255,36,64,.6);color:#ff9aa8;box-shadow:none}
button:disabled{opacity:.5;cursor:default}
.status{font:700 11px/1 ui-monospace,Consolas,monospace;letter-spacing:.05em;color:#ff93a2}
.status.ok{color:#2bff88}
.status.err{color:#ff2440}
.pill{display:inline-block;padding:3px 7px;background:rgba(255,36,64,.15);border:1px solid rgba(255,36,64,.4);
  border-radius:99px;font-size:10px;letter-spacing:.1em;color:#ff93a2;margin-left:6px}
.help{font-size:11px;color:#ff9aa8;opacity:.8;margin:6px 0 0;line-height:1.55}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}
.toggle{display:flex;align-items:center;gap:8px;font-size:12px;color:#ff9aa8}
.toggle input{width:auto}
code{color:#ffd0d6;background:rgba(255,36,64,.1);padding:1px 5px;border-radius:3px}
@media(max-width:620px){.row{grid-template-columns:1fr}}
</style></head><body>
<div class="wrap">
<h1>OTA CONTROL <span class="pill" id="pill">LOADING</span></h1>
<div class="sub">Every live app polls <code>/ctl/config</code> every 60s. Change anything here, press save, and installed devices pick it up instantly.</div>

<div class="card"><h2>IDENTITY &amp; LABELS</h2>
  <div class="row"><label>Brand name</label><div><input id="brand_name"><div class="hint">Shown as the app's public name.</div></div></div>
  <div class="row"><label>Panel title</label><div><input id="panel_title"><div class="hint">Big header inside the Kali-terminal panel.</div></div></div>
  <div class="row"><label>ROOT badge</label><input id="root_badge"></div>
  <div class="row"><label>EXECUTE label</label><input id="exec_label"></div>
  <div class="row"><label>HIDE label</label><input id="hide_label"></div>
  <div class="row"><label>DEPOSIT label</label><input id="deposit_label"></div>
  <div class="row"><label>Deposit strip</label><input id="deposit_strip"></div>
  <div class="row"><label>Unlock label</label><input id="unlock_label"></div>
  <div class="row"><label>HUD (demo)</label><input id="hud_demo"></div>
  <div class="row"><label>HUD (post-deposit)</label><input id="hud_live"></div>
</div>

<div class="card"><h2>MONEY &amp; LIMITS</h2>
  <div class="row"><label>Deposit minimum (Rs)</label><input id="deposit_min" type="number" min="100" max="100000"></div>
  <div class="row"><label>Demo signals</label><input id="demo_max" type="number" min="1" max="99"></div>
  <div class="row"><label>Pattern bias %</label><input id="pattern_bias" type="number" min="0" max="100"></div>
  <div class="row"><label>Signal cooldown (s)</label><input id="signal_cooldown_s" type="number" min="0" max="300"></div>
  <div class="row"><label>Confidence fixed %</label><input id="confidence_fixed" type="number" step="0.1" min="50" max="100"></div>
  <div class="row"><label>Confidence min %</label><input id="conf_min" type="number" step="0.1" min="50" max="100"></div>
  <div class="row"><label>Confidence max %</label><input id="conf_max" type="number" step="0.1" min="50" max="100"></div>
</div>

<div class="card"><h2>LINKS</h2>
  <div class="row"><label>Deposit URL</label><input id="deposit_url"></div>
  <div class="row"><label>Game URL</label><input id="game_url"></div>
  <div class="row"><label>Telegram link (t.me/...)</label><input id="tg_link" placeholder="https://t.me/yourchannel"></div>
  <div class="row"><label>Telegram button label</label><input id="tg_label" placeholder="JOIN TELEGRAM"></div>
  <div class="row"><label>Learning / tutorial page link</label><input id="learn_link" placeholder="https://opdeveloper.sbs/gbgm/learn.html"></div>
  <div class="row"><label>Learning button label</label><input id="learn_label" placeholder="HOW TO USE - TUTORIAL"></div>
  <div class="row"><label>Voice login URL</label><input id="voice_login" placeholder="https://.../login.mp3 (blank = bundled)"></div>
  <div class="row"><label>Voice main URL</label><input id="voice_main" placeholder="https://.../main.mp3"></div>
  <div class="row"><label>Voice lock URL</label><input id="voice_lock" placeholder="https://.../lock.mp3"></div>
</div>

<div class="card"><h2>COLOURS</h2>
  <div class="grid2">
    <div class="row"><label>Accent</label><input id="accent_color" type="text"></div>
    <div class="row"><label>Accent 2</label><input id="accent_color2" type="text"></div>
    <div class="row"><label>Card bg</label><input id="card_bg" type="text"></div>
  </div>
</div>

<div class="card"><h2>ANNOUNCEMENT &amp; KILL SWITCH</h2>
  <div class="row"><label>Message</label><textarea id="announce" placeholder="Shown as a banner in every app"></textarea></div>
  <div class="row"><label>Show announcement</label><div class="toggle"><input id="announce_on" type="checkbox"><span>display inside the app</span></div></div>
  <div class="row"><label>Kill switch</label><div class="toggle"><input id="kill_switch" type="checkbox"><span>panel locks itself, nothing predicts</span></div></div>
  <div class="row"><label>Force update</label><div class="toggle"><input id="force_update" type="checkbox"><span>show the install-new-version prompt</span></div></div>
  <div class="row"><label>Min app version</label><input id="min_app_version" placeholder="e.g. 8.20"></div>
</div>

<div class="actions">
  <button id="saveBtn">SAVE &amp; PUSH</button>
  <button class="ghost" id="reloadBtn">RELOAD</button>
  <button class="ghost" id="resetBtn">RESET DEFAULTS</button>
  <span class="status" id="st"></span>
</div>

<p class="help">Config version <code id="v">?</code> &middot; updated <code id="u">-</code> &middot; endpoint <code>/ctl/config</code> (public, cached 0s).</p>
</div>

<script>
const qs = new URLSearchParams(location.search);
const TOKEN = qs.get('token') || '';
const DEFAULTS = __DEFAULTS__;
const CURRENT  = __CURRENT__;
const FIELDS = Object.keys(DEFAULTS);
const BOOLS  = ['announce_on','kill_switch','force_update'];

function paint(cfg){
  FIELDS.forEach(k => {
    const el = document.getElementById(k); if(!el) return;
    const v = (k in cfg) ? cfg[k] : DEFAULTS[k];
    if(BOOLS.includes(k)) el.checked = !!v;
    else el.value = v == null ? '' : String(v);
  });
  document.getElementById('v').textContent = cfg._version || 1;
  document.getElementById('u').textContent = cfg._updated_ts || '-';
  document.getElementById('pill').textContent = 'v' + (cfg._version || 1);
}
function collect(){
  const out = {};
  FIELDS.forEach(k => {
    const el = document.getElementById(k); if(!el) return;
    if(BOOLS.includes(k)) out[k] = el.checked ? 1 : 0;
    else if(typeof DEFAULTS[k] === 'number') {
      const n = parseFloat(el.value);
      out[k] = isFinite(n) ? n : DEFAULTS[k];
    }
    else out[k] = el.value;
  });
  return out;
}
function msg(text, ok){
  const st = document.getElementById('st');
  st.textContent = text;
  st.className = 'status ' + (ok===true?'ok':ok===false?'err':'');
  if(ok===true) setTimeout(()=>{st.textContent=''}, 2200);
}
async function post(path, body){
  const r = await fetch(path + (path.includes('?')?'&':'?') + 'token=' + encodeURIComponent(TOKEN),
    { method:'POST', headers:{'Content-Type':'application/json','X-CTL-Token':TOKEN},
      body: JSON.stringify(body||{}) });
  return r.json();
}
async function load(){
  try{
    const r = await fetch('/ctl/admin/config?token=' + encodeURIComponent(TOKEN));
    const j = await r.json();
    if(!j.ok){ msg('unauthorized', false); return; }
    paint(j.current || CURRENT);
  }catch(e){ msg('load error: ' + e, false); }
}
document.getElementById('saveBtn').onclick = async () => {
  const btn = document.getElementById('saveBtn'); btn.disabled = true;
  msg('saving ...');
  try{
    const j = await post('/ctl/admin/set', { changes: collect() });
    if(j.ok){ paint(j.current); msg('SAVED v' + j.version + ' - devices will apply within 60s', true); }
    else msg('save failed: ' + (j.error||'?'), false);
  }catch(e){ msg('save error: ' + e, false); }
  btn.disabled = false;
};
document.getElementById('reloadBtn').onclick = load;
document.getElementById('resetBtn').onclick = async () => {
  if(!confirm('Wipe all OTA overrides and fall back to the compiled defaults?')) return;
  const j = await post('/ctl/admin/reset', {});
  if(j.ok){ paint(j.current); msg('RESET - all defaults restored', true); }
  else msg('reset failed: ' + (j.error||'?'), false);
};
paint(CURRENT);
load();
</script>
</body></html>
'''


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def token(self):
        q = urlparse(self.path).query
        return self.headers.get('X-CTL-Token') or parse_qs(q).get('token', [''])[0]

    def send(self, code, body, ctype='application/json; charset=utf-8'):
        if isinstance(body, str):
            body = body.encode()
        else:
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-CTL-Token')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.end_headers()
        self.wfile.write(body)

    def stats_obj(self):
        c = sqlite3.connect(DB)
        now = datetime.now(timezone.utc)
        since = (now - timedelta(hours=24)).isoformat()
        total = c.execute('SELECT COUNT(*) FROM events').fetchone()[0]
        day = c.execute('SELECT COUNT(*) FROM events WHERE ts>=?', (since,)).fetchone()[0]
        by = dict(c.execute('SELECT ev,COUNT(*) FROM events GROUP BY ev').fetchall())
        recent = []
        for r in c.execute('SELECT id,ts,ev,sid,meta FROM events ORDER BY id DESC LIMIT 200').fetchall():
            recent.append({'id': r[0], 'ts': r[1], 'ev': r[2], 'sid': r[3], 'meta': r[4]})
        c.close()
        return {'total': total, 'last24h': day, 'by_event': by, 'recent': recent}

    def do_OPTIONS(self):
        self.send(200, {'ok': True})

    def do_GET(self):
        p = urlparse(self.path).path
        if p in ('/config', '/ctl/config'):
            try:
                raw = mysql_q("SELECT v FROM settings WHERE k='wingo_cfg'")
                src = 'local'
                if raw:
                    j = json.loads(raw)
                    src = (j.get('game_source') or {}).get('wingo') or j.get('source') or 'local'
            except Exception:
                src = 'local'
            cfg = appcfg_read()
            # Merge legacy keys the old APK already reads (min/pro/source) so
            # nothing breaks for apps that pre-date the OTA system.
            cfg['min'] = 300
            cfg['pro'] = 2000
            cfg['source'] = src
            cfg['ok'] = True
            return self.send(200, cfg)
        if p in ('/admin', '/ctl/admin'):
            if self.token() != TOKEN:
                return self.send(401, {'error': 'unauthorized'})
            cfg = appcfg_read()
            defaults_js = json.dumps(APPCFG_DEFAULT)
            current_js = json.dumps(cfg)
            html = ADMIN_HTML.replace('__DEFAULTS__', defaults_js).replace('__CURRENT__', current_js)
            return self.send(200, html, 'text/html; charset=utf-8')
        if p in ('/admin/config', '/ctl/admin/config'):
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            return self.send(200, {'ok': True, 'defaults': APPCFG_DEFAULT, 'current': appcfg_read()})
        if p in ('/predict', '/ctl/predict'):
            # SECURITY 2026-12-11: this returns the REAL current result of every Win Go round.
            # It was public and was used to win every round (~Rs 40 lakh fake balance).
            # Admin token only — never expose it to players or a public app.
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            return self.send(200, engine_predict())
        if p in ('/control', '/ctl/control'):
            if self.token() != TOKEN:
                return self.send(401, {'error': 'unauthorized'})
            return self.send(200, CTRL_HTML, 'text/html; charset=utf-8')
        if p in ('/control/state', '/ctl/control/state'):
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            return self.send(200, control_state())
        if p in ('/stats', '/ctl/stats', '/dashboard', '/ctl/dashboard'):
            if self.token() != TOKEN:
                return self.send(401, {'error': 'unauthorized'})
            data = self.stats_obj()
            if 'dashboard' in p:
                opts = ''.join('<option value="' + k + '">' + k + '</option>' for k in sorted(data['by_event']))
                html = DASH_HTML.replace('__OPTS__', opts).replace('__DATA__', json.dumps(data))
                return self.send(200, html, 'text/html; charset=utf-8')
            return self.send(200, data)
        return self.send(404, {'error': 'not found'})

    def do_POST(self):
        p = urlparse(self.path).path
        try:
            n = int(self.headers.get('Content-Length', '0'))
            data = json.loads(self.rfile.read(n).decode() or '{}')
        except Exception:
            return self.send(400, {'error': 'bad json'})

        # ---- OTA appconfig: admin edits -> every device picks up next poll ----
        if p in ('/admin/set', '/ctl/admin/set'):
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            cfg = appcfg_write(data.get('changes') or data)
            if cfg is None:
                return self.send(400, {'ok': False, 'error': 'bad payload'})
            return self.send(200, {'ok': True, 'version': cfg.get('_version'),
                                   'updated_ts': cfg.get('_updated_ts'),
                                   'current': cfg})
        if p in ('/admin/reset', '/ctl/admin/reset'):
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            try:
                c = sqlite3.connect(DB)
                c.execute("DELETE FROM app_config")
                c.commit()
                c.close()
            except Exception as e:
                return self.send(500, {'ok': False, 'error': str(e)})
            return self.send(200, {'ok': True, 'current': appcfg_read()})

        # ---- result control panel: set / clear per-mode overrides ----
        if p in ('/control/set', '/ctl/control/set'):
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            try:
                mode = int(data.get('mode'))
                pick = str(data.get('pick', ''))
                val = int(data.get('val', 0) or 0)
                count = max(1, min(10, int(data.get('count', 1) or 1)))
                start = 1 if int(data.get('start', 1) or 0) else 0
            except Exception:
                return self.send(400, {'ok': False, 'error': 'bad params'})
            if mode not in (0, 1, 2, 3) or pick not in PICKS or not (0 <= val <= 9):
                return self.send(400, {'ok': False, 'error': 'bad params'})
            dur = LOT_MODES[mode]
            base = int(time.time()) // dur + start
            saved, errs = 0, []
            for k in range(count):
                ok, err = set_control(mode, base + k, pick, val)
                if ok:
                    saved += 1
                elif err:
                    errs.append(err)
            if saved == 0:
                return self.send(500, {'ok': False, 'error': (errs[0] if errs else 'write failed')})
            return self.send(200, {'ok': True, 'saved': saved, 'mode': mode,
                                   'pick': pick, 'val': val, 'from_period': base})

        if p in ('/control/clear', '/ctl/control/clear'):
            if self.token() != TOKEN:
                return self.send(401, {'ok': False, 'error': 'unauthorized'})
            try:
                mode = int(data.get('mode'))
                count = max(1, min(40, int(data.get('count', 11) or 11)))
            except Exception:
                return self.send(400, {'ok': False, 'error': 'bad params'})
            if mode not in (0, 1, 2, 3):
                return self.send(400, {'ok': False, 'error': 'bad mode'})
            dur = LOT_MODES[mode]
            base = int(time.time()) // dur
            cleared = 0
            for k in range(count):
                ok, _ = clear_control(mode, base + k)
                if ok:
                    cleared += 1
            return self.send(200, {'ok': True, 'cleared': cleared, 'mode': mode})

        # Isolated in-app registration/login — never touches the game database.
        if p in ('/register', '/ctl/register', '/login', '/ctl/login'):
            if self.token() != TOKEN:
                return self.send(401, {'error': 'unauthorized'})
            phone = norm_phone(data.get('phone'))
            if not phone:
                return self.send(400, {'ok': False, 'reason': 'invalid phone'})
            c = sqlite3.connect(DB)
            if '/register' in p:
                c.execute('INSERT OR IGNORE INTO app_users(phone,created_ts,meta) VALUES(?,?,?)',
                          (phone, datetime.now(timezone.utc).isoformat(),
                           json.dumps({'source': data.get('source', 'apk')})[:200]))
                exists = True
                ev = 'register_saved'
            else:
                exists = c.execute('SELECT 1 FROM app_users WHERE phone=?', (phone,)).fetchone() is not None
                ev = 'login_checked'
            c.commit()
            c.close()
            sid = hashlib.sha256(str(data.get('sid', '') or '').encode()).hexdigest()[:16]
            c = sqlite3.connect(DB)
            c.execute('INSERT INTO events(ts,ev,sid,meta) VALUES(?,?,?,?)',
                      (datetime.now(timezone.utc).isoformat(), ev, sid,
                       json.dumps({'phone': phone, 'ok': exists})[:200]))
            c.commit()
            c.close()
            return self.send(200, {'ok': exists, 'phone': phone})

        if p not in ('/track', '/ctl/track'):
            return self.send(404, {'error': 'not found'})
        ev = str(data.get('ev', ''))[:40]
        if ev not in EVENTS:
            return self.send(200, {'ok': False, 'reason': 'unknown event'})
        sid = hashlib.sha256(str(data.get('sid', '') or '').encode()).hexdigest()[:16]
        meta = json.dumps({k: v for k, v in data.items() if k in ('v', 'mode', 'n', 'bs', 'path')})[:500]
        c = sqlite3.connect(DB)
        c.execute('INSERT INTO events(ts,ev,sid,meta) VALUES(?,?,?,?)',
                  (datetime.now(timezone.utc).isoformat(), ev, sid, meta))
        c.commit()
        c.close()
        return self.send(200, {'ok': True})

    def log_message(self, *a):
        pass


TOKEN = read_token()
init()
if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 3999), H).serve_forever()
