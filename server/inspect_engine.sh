#!/bin/bash
echo "=== prediction routes in lottery.php ==="
grep -nE 'pred|lot_pred|local|seed' /www/wwwroot/gbgm/api/lottery.php | head -50
echo "=== lot_local_result / LOT_MODES ==="
grep -nE 'lot_local_result|lot_seed|LOT_MODES' /www/wwwroot/gbgm/api/lottery.php | head -40
echo "=== DB name ==="
grep -E 'DB_NAME|db_name|\$db' /www/wwwroot/gbgm/api/config.php 2>/dev/null | head -10
echo "=== mysql dbs ==="
mysql -N -e "SHOW DATABASES;" 2>/dev/null | head -20
