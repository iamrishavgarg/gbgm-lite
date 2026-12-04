import paramiko

HOST = "103.99.36.231"
PORT = 22
USER = "root"
PASSWORD = "D4CcQf9mJ9zq5bu"

for label, kw in [
    ("direct", {}),
]:
    print(f"--- {label} ---", flush=True)
    try:
        c = paramiko.SSHClient()
        c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        c.connect(HOST, port=PORT, username=USER, password=PASSWORD,
                  timeout=25, banner_timeout=25, auth_timeout=25, look_for_keys=False)
        print("SSH CONNECTED", flush=True)
        for cmd in [
            "uptime; echo '---SERVICES---'; systemctl is-active gbgm-ctl nginx mysql 2>&1; echo '---PORT---'; ss -ltnp 2>/dev/null | grep 3999 || echo 'no 3999'; echo '---PROCS---'; ps aux | grep -E 'controller.py|nginx' | grep -v grep | head -10",
        ]:
            _, so, se = c.exec_command(cmd, timeout=25)
            print(so.read().decode(errors="replace")[:4000], flush=True)
            err = se.read().decode(errors="replace")
            if err:
                print("STDERR:", err[:1000], flush=True)
        c.close()
    except Exception as e:
        print(f"{label} FAILED: {type(e).__name__}: {e}", flush=True)
