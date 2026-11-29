#!/bin/bash
set -e
SRC=/opt/gbgm-ctl/audio
BAK=/opt/gbgm-ctl/audio_old_female
mkdir -p "$BAK"
KEEP=" splash home_new welcome_back unlock low_balance demo_start demo_win demo_amazing deposit hack_activate live_predict win m_analysis m_predict scanning pattern server_connect analysis "
cd "$SRC"
for f in *.mp3; do
  [ -e "$f" ] || continue
  b="${f%.mp3}"
  case "$KEEP" in
    *" $b "*) ;;
    *) mv -f "$f" "$BAK/" ;;
  esac
done
echo "remaining male files: $(ls "$SRC"/*.mp3 2>/dev/null | wc -l)"
echo "backed up old files: $(ls "$BAK"/*.mp3 2>/dev/null | wc -l)"
echo "remaining list:"
ls "$SRC"/*.mp3 | xargs -n1 basename
