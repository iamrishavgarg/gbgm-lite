#!/bin/bash
echo "=== effective source fn ==="
grep -n 'lot_effective_source\|lot_cfg\|wingo_cfg' /www/wwwroot/gbgm/api/lottery.php /www/wwwroot/gbgm/api/lib.php | head -30
echo "=== prediction route ==="
grep -n 'lot_pred_list_player\|lot_pred_next\|prediction' /www/wwwroot/gbgm/api/index.php | head -30
echo "=== settings ==="
mysql -N -e "SELECT name,LEFT(value,20) FROM gbgm.settings WHERE name LIKE 'lot%'" 2>/dev/null | head -20
echo "=== source/config table ==="
mysql -N -e "SELECT * FROM gbgm.lot_config LIMIT 10" 2>/dev/null | head -10
echo "=== predictions count + sample ==="
mysql -N -e "SELECT COUNT(*) FROM gbgm.lot_predictions" 2>/dev/null
mysql -N -e "SELECT game,mode_idx,period_idx,issue_no,pick,val,status,hit FROM gbgm.lot_predictions ORDER BY id DESC LIMIT 8" 2>/dev/null
echo "=== active controls ==="
mysql -N -e "SELECT game,mode_idx,period_idx,pick,val,active FROM gbgm.lot_result_controls WHERE active=1 LIMIT 10" 2>/dev/null
echo "=== source in rounds ==="
mysql -N -e "SELECT source,COUNT(*) FROM gbgm.lot_rounds GROUP BY source" 2>/dev/null
