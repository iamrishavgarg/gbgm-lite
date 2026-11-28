#!/bin/bash
H="Host: gbgm.live"
echo "config:"; curl -s -H "$H" http://127.0.0.1/ctl/config; echo
echo "track:"; curl -s -H "$H" -X POST -H "Content-Type: application/json" -d '{"ev":"app_open","sid":"probe"}' http://127.0.0.1/ctl/track; echo
echo "stats:"; curl -s -H "$H" http://127.0.0.1/ctl/stats | head -c 400; echo
echo "public config:"; curl -s https://gbgm.live/ctl/config | head -c 200; echo
echo "game still ok:"; curl -s -o /dev/null -w "%{http_code}\n" https://gbgm.live/login
