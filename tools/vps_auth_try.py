import paramiko

HOST, PORT, USER = "103.99.36.231", 22, "root"
KEY = r"C:\Users\RISHAV GARG\.ssh\ganga_vps"
PWDS = ["D4CcQf9mJ9zq5bu", "25842b6a"]

attempts = [("key:" + KEY, dict(key_filename=KEY, look_for_keys=False))]
attempts += [("pwd:" + p, dict(password=p, look_for_keys=False)) for p in PWDS]

for label, kw in attempts:
    print(f"--- {label} ---", flush=True)
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    try:
        c.connect(HOST, port=PORT, username=USER, timeout=25,
                  banner_timeout=25, auth_timeout=25, **kw)
        print("CONNECTED", flush=True)
        for cmd in ["uptime",
                    "systemctl is-active gbgm-ctl nginx mysql 2>&1",
                    "ss -ltnp 2>/dev/null | grep 3999 || echo 'no 3999 listener'",
                    "ls -la /opt/gbgm-ctl/ 2>&1 | head -20"]:
            _, so, se = c.exec_command(cmd, timeout=20)
            print("$", cmd, flush=True)
            print(so.read().decode(errors="replace")[:2000], flush=True)
        c.close()
        print("SUCCESS with", label, flush=True)
        break
    except Exception as e:
        print("FAIL:", type(e).__name__, str(e)[:180], flush=True)
