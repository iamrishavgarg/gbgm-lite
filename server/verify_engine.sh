#!/bin/bash
echo "=== recent drawn rounds (wingo 30s) ==="
mysql -N -e "SELECT period_idx,result,source,drawn_at FROM gbgm.lot_rounds WHERE game='wingo' AND mode_idx=0 AND drawn=1 ORDER BY period_idx DESC LIMIT 6" 2>/dev/null
echo "=== compute expected for those periods ==="
python3 - <<'PY'
import subprocess, hashlib, json
r=subprocess.run(['mysql','-N','-B','-e',
 "SELECT period_idx,result,source FROM gbgm.lot_rounds WHERE game='wingo' AND mode_idx=0 AND drawn=1 ORDER BY period_idx DESC LIMIT 6",'gbgm'],
 capture_output=True,text=True)
seed=subprocess.run(['mysql','-N','-B','-e',"SELECT v FROM settings WHERE k='lot_seed'",'gbgm'],
 capture_output=True,text=True).stdout.strip()
for line in r.stdout.strip().split('\n'):
    if not line: continue
    p=line.split('\t')
    per=p[0]; actual=p[1] if len(p)>1 else '?'; src=p[2] if len(p)>2 else '?'
    h=hashlib.sha256((seed+':wingo:30:'+per).encode()).hexdigest()
    pred=int(h[:8],16)%10
    try: an=json.loads(actual).get('n')
    except: an='?'
    print('period',per,'pred',pred,'actual',an,'src',src,'MATCH' if pred==an else 'DIFF')
PY
