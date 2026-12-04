"""Full VPS setup via SSH key - deploy controller + nginx + verify everything."""
import os
import sys
import time
import paramiko

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ROOT)
LOCAL_CTRL = os.path.join(REPO, "server", "controller.py")
KEY = r"C:\Users\RISHAV GARG\.ssh\ganga_vps"
HOST, PORT, USER = "103.99.36.231", 22, "root"
TOKEN = "35265e00288b9721aaa57c3d668bd691"

SERVICE = """[Unit]
Description=GBGM Lite controller (/ctl/*)
After=network.target mysql.service

[Service]
Type=simple
WorkingDirectory=/opt/gbgm-ctl
ExecStart=/usr/bin/python3 /opt/gbgm-ctl/controller.py
Restart=always
RestartSec=2
User=root

[Install]
WantedBy=multi-user.target
"""

NGINX_LOCATIONS = """location /ctl/ {
    proxy_pass http://127.0.0.1:3999/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_http_version 1.1;
}
"""

def run(c, cmd, show=True, timeout=30):
    _, so, se = c.exec_command(cmd, timeout=timeout)
    out = so.read().decode(errors="replace")
    err = se.read().decode(errors="replace")
    if show:
        print("$", cmd[:110], flush=True)
        if out.strip(): print(out.strip()[:2500], flush=True)
        if err.strip(): print("STDERR:", err.strip()[:500], flush=True)
    return out, err

def main():
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, port=PORT, username=USER, key_filename=KEY,
              look_for_keys=False, timeout=25, banner_timeout=25)
    print("SSH CONNECTED", flush=True)

    print("\n=== 1. BACKUP OLD CONTROLLER ===", flush=True)
    run(c, "cp -f /opt/gbgm-ctl/controller.py /opt/gbgm-ctl/controller.py.bak-vpsdeploy-$(date +%Y%m%d%H%M%S)")

    print("\n=== 2. UPLOAD LATEST CONTROLLER ===", flush=True)
    sftp = c.open_sftp()
    sftp.put(LOCAL_CTRL, "/opt/gbgm-ctl/controller.py")
    # token
    with sftp.open("/opt/gbgm-ctl/token.txt", "w") as f:
        f.write(TOKEN + "\n")
    # systemd
    with sftp.open("/etc/systemd/system/gbgm-ctl.service", "w") as f:
        f.write(SERVICE)
    sftp.close()
    run(c, "chmod 600 /opt/gbgm-ctl/token.txt && chmod 644 /opt/gbgm-ctl/controller.py")
    print("uploaded controller.py, token.txt, service", flush=True)

    print("\n=== 3. RESTART SERVICES ===", flush=True)
    run(c, "systemctl daemon-reload")
    run(c, "systemctl enable gbgm-ctl")
    run(c, "systemctl restart gbgm-ctl")
    time.sleep(2)
    run(c, "systemctl is-active gbgm-ctl nginx mysql")

    print("\n=== 4. NGINX /ctl/ PROXY ===", flush=True)
    # check existing gbgm config
    out, _ = run(c, "grep -rn 'location /ctl' /etc/nginx/ 2>/dev/null | head -20", show=True)
    # write a standalone conf.d file that defines the /ctl/ proxy for gbgm.live
    sftp = c.open_sftp()
    with sftp.open("/etc/nginx/conf.d/gbgm-ctl.conf", "w") as f:
        f.write("server {\n    listen 80;\n    server_name gbgm.live;\n" + NGINX_LOCATIONS + "}\n")
    sftp.close()
    out, _ = run(c, "nginx -t 2>&1")
    if "successful" in out:
        run(c, "systemctl restart nginx")
    else:
        print("nginx test failed - left as-is", flush=True)

    print("\n=== 5. VERIFY LOCALLY ===", flush=True)
    run(c, "ss -ltnp 2>/dev/null | grep 3999 || echo 'no listener'")
    run(c, "curl -s --max-time 8 'http://127.0.0.1:3999/ctl/predict' | head -c 600")
    print("", flush=True)
    run(c, "curl -s --max-time 8 'http://127.0.0.1:3999/ctl/config' | head -c 500")
    print("", flush=True)
    run(c, "curl -s --max-time 8 -o /dev/null -w '%{http_code}' 'http://127.0.0.1:3999/ctl/admin?token=" + TOKEN + "'")
    print("", flush=True)

    print("\n=== 6. FINAL STATUS ===", flush=True)
    run(c, "systemctl status gbgm-ctl --no-pager -l | head -20")
    c.close()
    print("\nDEPLOY COMPLETE", flush=True)
    return 0

sys.exit(main())
