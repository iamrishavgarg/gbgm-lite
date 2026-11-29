#!/bin/bash
echo "=== setting() definition ==="
grep -rn 'function setting\|function set_setting' /www/wwwroot/gbgm/api/*.php | head -10
echo "=== setting call context ==="
grep -n 'function setting' /www/wwwroot/gbgm/api/lib.php
sed -n '/function setting/,/^}/p' /www/wwwroot/gbgm/api/lib.php | head -30
echo "=== tables with settings ==="
mysql -N -e "SHOW TABLES FROM gbgm" 2>/dev/null | grep -i 'setting\|config\|control\|cfg'
echo "=== seed row ==="
mysql -N -e "SELECT * FROM gbgm.lot_settings WHERE k LIKE '%seed%' OR name LIKE '%seed%'" 2>/dev/null | head -10
echo "=== wingo cfg fn ==="
grep -rn 'function wingo_cfg\|function lot_effective_source' /www/wwwroot/gbgm/api/*.php | head -10
