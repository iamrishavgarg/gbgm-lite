#!/usr/bin/env python3
"""GBGM Lite controller — isolated tracker + admin panel for the overlay APK.
Runs on 127.0.0.1:3999 behind gbgm.live/ctl/*. Does NOT touch the game files/DB.
"""
import hashlib
import json
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

DB = '/opt/gbgm-ctl/events.db'
TOKEN_FILE = '/opt/gbgm-ctl/token.txt'
EVENTS = {'app_open', 'popup_shown', 'register_saved', 'home_voice',
          'wingo_open', 'unlock_click', 'prediction', 'deposit_confirm'}


def read_token():
    if not os.path.exists(TOKEN_FILE):
        t = os.urandom(16).hex()
        with open(TOKEN_FILE, 'w') as f:
            f.write(t + '\n')
        os.chmod(TOKEN_FILE, 0o600)
        return t
    return open(TOKEN_FILE).read().strip()


def init():
    c = sqlite3.connect(DB)
    c.execute('''CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL, ev TEXT NOT NULL, sid TEXT, meta TEXT)''')
    c.execute('CREATE INDEX IF NOT EXISTS idx_ev ON events(ev)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_ts ON events(ts)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_sid ON events(sid)')
    c.commit()
    c.close()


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
            return self.send(200, {'min': 300, 'pro': 2000, 'source': 'live', 'ok': True})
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
        if p not in ('/track', '/ctl/track'):
            return self.send(404, {'error': 'not found'})
        try:
            n = int(self.headers.get('Content-Length', '0'))
            data = json.loads(self.rfile.read(n).decode() or '{}')
        except Exception:
            return self.send(400, {'error': 'bad json'})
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
