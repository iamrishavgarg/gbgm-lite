"""Deploy the GBGM controller to the VPS using password SSH.

Usage:
  python tools/vps_deploy.py

What it does (idempotent):
  1. Connects to 103.99.36.231 as root with the password from the panel.
  2. Uploads server/controller.py -> /opt/gbgm-ctl/controller.py.
  3. Makes sure the token file exists and gbgm-ctl systemd service runs.
  4. Restarts nginx (gbgm.live reverse proxy /ctl/* -> 127.0.0.1:3999).
  5. Prints service status + a live curl of /ctl/predict and /ctl/config.
"""
import os
import sys
import time

import paramiko

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ROOT)
LOCAL_CONTROLLER = os.path.join(REPO, "server", "controller.py")

HOST = "103.99.36.231"
PORT = 22
USER = "root"
PASSWORD = "D4CcQf9mJ9zq5bu"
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


def run(c, cmd, timeout=30, show=True):
    _, so, se = c.exec_command(cmd, timeout=timeout)
    out = so.read().decode(errors="replace")
    err = se.read().decode(errors="replace")
    if show:
        print("$ " + cmd, flush=True)
        if out.strip():
            print(out.strip()[:3000], flush=True)
        if err.strip():
            print("STDERR:", err.strip()[:800], flush=True)
    return out, err


def main():
    if not os.path.exists(LOCAL_CONTROLLER):
        print("controller not found:", LOCAL_CONTROLLER)
        return 1

    print(f"connecting {USER}@{HOST}:{PORT} ...", flush=True)
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(HOST, port=PORT, username=USER, password=PASSWORD,
              timeout=30, banner_timeout=30, auth_timeout=30, look_for_keys=False)
    print("SSH CONNECTED", flush=True)

    # 1. upload controller
    sftp = c.open_sftp()
    run(c, "mkdir -p /opt/gbgm-ctl")
    sftp.put(LOCAL_CONTROLLER, "/opt/gbgm-ctl/controller.py")
    sftp.close()
    print("uploaded controller.py", flush=True)

    # 2. token + service
    run(c, f"printf '%s\\n' '{TOKEN}' > /opt/gbgm-ctl/token.txt && chmod 600 /opt/gbgm-ctl/token.txt")
    sftp = c.open_sftp()
    with sftp.open("/etc/systemd/system/gbgm-ctl.service", "w") as f:
        f.write(SERVICE)
    sftp.close()
    run(c, "systemctl daemon-reload")
    run(c, "systemctl enable gbgm-ctl")
    run(c, "systemctl restart gbgm-ctl")
    time.sleep(2)

    # 3. nginx proxy (gbgm.live /ctl/* -> 127.0.0.1:3999)
    nginx_conf = (
        "location /ctl/ {\n"
        "    proxy_pass http://127.0.0.1:3999/;\n"
        "    proxy_set_header Host $host;\n"
        "    proxy_set_header X-Real-IP $remote_addr;\n"
        "    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n"
        "    proxy_http_version 1.1;\n"
        "}\n"
    )
    sftp = c.open_sftp()
    with sftp.open("/etc/nginx/conf.d/gbgm-ctl.conf", "w") as f:
        f.write("server {\n    listen 80;\n    server_name gbgm.live;\n" + nginx_conf + "}\n")
    sftp.close()
    out, err = run(c, "nginx -t 2>&1 || echo NGINX_TEST_FAILED")
    if "NGINX_TEST_FAILED" not in out:
        run(c, "systemctl restart nginx")
    else:
        print("nginx test failed - left nginx untouched", flush=True)

    # 4. status + live check
    run(c, "systemctl is-active gbgm-ctl nginx mysql 2>&1")
    run(c, "ss -ltnp 2>/dev/null | grep 3999 || echo 'no listener on 3999'")
    run(c, "curl -s --max-time 8 'http://127.0.0.1:3999/ctl/predict' | head -c 400")
    print("", flush=True)
    run(c, "curl -s --max-time 8 'http://127.0.0.1:3999/ctl/config' | head -c 400")
    print("", flush=True)

    c.close()
    print("DEPLOY DONE", flush=True)
    return 0


sys.exit(main())
