#!/bin/bash
echo "=== settings rows ==="
mysql -N -e "SELECT k,LEFT(v,24) FROM gbgm.settings ORDER BY k" 2>/dev/null | head -40
echo "=== wingo_cfg + source ==="
sed -n '90,140p' /www/wwwroot/gbgm/api/admin_features.php
echo "=== ctrl table schema ==="
mysql -N -e "DESCRIBE gbgm.lot_result_controls" 2>/dev/null
echo "=== upcoming ctrl ==="
mysql -N -e "SELECT game,mode_idx,period_idx,pick,val,active,created_at FROM gbgm.lot_result_controls WHERE active=1 ORDER BY period_idx ASC LIMIT 12" 2>/dev/null
echo "=== current period indices ==="
python3 -c "import time; print({d:int(time.time()/d) for d in [30,60,180,300]})"
