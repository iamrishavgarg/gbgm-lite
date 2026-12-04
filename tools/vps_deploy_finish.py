import sys, time, paramiko

HOST, PORT, USER = "103.99.36.231", 22, "root"
KEY = r"C:\Users\RISHAV GARG\.ssh\ganga_vps"
TOKEN = "35265e00288b9721aaa57c3d668bd691"

NGINX_LOC = """location /ctl/ {
    proxy_pass http://127.0.0.1:3999/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_http_version 1.1;
}
"""

def run(c, cmd, timeout=30):
    _, so, se = c.exec_command(cmd, timeout=timeout)
    o = so.read().decode(errors="replace")
    e = se.read().decode(errors="replace")
    print("$", cmd[:100], flush=True)
    if o.strip(): print(o.strip()[:2500], flush=True)
    if e.strip(): print("STDERR:", e.strip()[:400], flush=True)
    return o

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, port=PORT, username=USER, key_filename=KEY,
          look_for_keys=False, timeout=25, banner_timeout=25)
print("SSH CONNECTED", flush=True)

print("\n=== find nginx config layout ===", flush=True)
run(c, "nginx -t 2>&1")
run(c, "grep -rn 'location /ctl' /etc/nginx/ 2>/dev/null | head -20")
run(c, "ls /etc/nginx/; echo '---sites---'; ls /etc/nginx/sites-enabled/ 2>/dev/null; echo '---vhost---'; ls /www/server/panel/vhost/nginx/ 2>/dev/null | head")

print("\n=== write /ctl/ location into existing gbgm server block ===", flush=True)
# aapanel vhost path from the summary
import json
conf_path = "/www/server/panel/vhost/nginx/gbgm.conf"
# create a location file that aapanel includes
cmd = "mkdir -p /etc/nginx/conf.d && cat > /etc/nginx/conf.d/gbgm_ctl.conf <<'EOF'\n" + NGINX_LOC + "EOF\n"
run(c, cmd)

# find the gbgm vhost and insert include if needed
out = run(c, "cat " + conf_path + " 2>/dev/null | head -60")
if "gbgm.conf" in out or "server_name" in out:
    run(c, "grep -n 'ctl/\\|include' " + conf_path + " | head -30")
else:
    print("gbgm.conf not readable; check paths", flush=True)

print("\n=== nginx test + reload ===", flush=True)
o = run(c, "nginx -t 2>&1")
if "successful" in o:
    run(c, "systemctl reload nginx && echo NGINX_RELOADED")
else:
    print("nginx test failed; trying aapanel nginx restart", flush=True)
    run(c, "/etc/init.d/nginx restart 2>&1 || true")

print("\n=== VERIFY via local curl ===", flush=True)
run(c, "curl -s --max-time 8 'http://127.0.0.1:3999/ctl/predict' | head -c 700")
print("", flush=True)
run(c, "curl -s --max-time 8 'http://127.0.0.1:3999/ctl/config' | head -c 500")
print("", flush=True)
run(c, "curl -s --max-time 8 -o /dev/null -w 'admin_http=%{http_code}\\n' 'http://127.0.0.1:3999/ctl/admin?token=" + TOKEN + "'")
run(c, "systemctl is-active gbgm-ctl nginx mysql")
c.close()
print("\nFINISHED", flush=True)
