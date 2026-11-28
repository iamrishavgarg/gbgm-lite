#!/usr/bin/env python3
"""GBGM Lite controller — isolated tracker for the overlay APK.
Runs on 127.0.0.1:3999 behind gbgm.live/ctl/*. Does NOT touch the game files/DB.
"""
import json
import sqlite3
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB = '/opt/gbgm-ctl/events.db'
EVENTS = {'app_open', 'popup_shown', 'register_saved', 'home_voice',
          'wingo_open', 'unlock_click', 'prediction', 'deposit_confirm'}

def init():
    c = sqlite3.connect(DB)
    c.execute('''CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL, ev TEXT NOT NULL, sid TEXT, meta TEXT)''')
    c.execute('CREATE INDEX IF NOT EXISTS idx_ev ON events(ev)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_ts ON events(ts)')
    c.commit()
    c.close()

class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send(200, {'ok': True})

    def do_GET(self):
        p = self.path.split('?')[0]
        if p in ('/config', '/ctl/config'):
            return self.send(200, {'min': 300, 'pro': 2000, 'source': 'live', 'ok': True})
        if p in ('/stats', '/ctl/stats'):
            c = sqlite3.connect(DB)
            now = datetime.now(timezone.utc)
            since = (now - timedelta(hours=24)).isoformat()
            total = c.execute('SELECT COUNT(*) FROM events').fetchone()[0]
            day = c.execute('SELECT COUNT(*) FROM events WHERE ts>=?', (since,)).fetchone()[0]
            by = dict(c.execute('SELECT ev,COUNT(*) FROM events GROUP BY ev').fetchall())
            recent = [dict(zip(('id', 'ts', 'ev', 'sid'), r)) for r in
                      c.execute('SELECT id,ts,ev,sid FROM events ORDER BY id DESC LIMIT 30').fetchall()]
            c.close()
            return self.send(200, {'total': total, 'last24h': day, 'by_event': by, 'recent': recent})
        return self.send(404, {'error': 'not found'})

    def do_POST(self):
        p = self.path.split('?')[0]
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
        sid = str(data.get('sid', '') or '')
        import hashlib
        sid = hashlib.sha256(sid.encode()).hexdigest()[:16]
        meta = json.dumps({k: v for k, v in data.items() if k in ('v', 'mode', 'n', 'bs', 'path')})[:500]
        c = sqlite3.connect(DB)
        c.execute('INSERT INTO events(ts,ev,sid,meta) VALUES(?,?,?,?)',
                  (datetime.now(timezone.utc).isoformat(), ev, sid, meta))
        c.commit()
        c.close()
        return self.send(200, {'ok': True})

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    init()
    ThreadingHTTPServer(('127.0.0.1', 3999), H).serve_forever()
