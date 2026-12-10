import os, paramiko

LOCAL_APK = r"C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite\dist\DeveloperProHack-GBGM-v27.apk"
REMOTE_APK = "/www/wwwroot/hacks/apks/DeveloperProHack-GBGM-v27.apk"

assert os.path.exists(LOCAL_APK), f"Missing {LOCAL_APK}"

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect("103.99.36.231", 22, "root", "D4CCQfgJm9Zq5bu", timeout=20)
sftp = ssh.open_sftp()

print(f"Uploading {LOCAL_APK} ({os.path.getsize(LOCAL_APK):,} B) -> {REMOTE_APK}")
sftp.put(LOCAL_APK, REMOTE_APK)

with sftp.open("/www/wwwroot/hacks/web/gbgm/index.php", "r") as f:
    gidx = f.read().decode("utf-8")
gidx = gidx.replace("v26.0", "v27.0")
with sftp.open("/www/wwwroot/hacks/web/gbgm/index.php", "w") as f:
    f.write(gidx)
sftp.close()

cmds = [
    f"chown www:www {REMOTE_APK} /www/wwwroot/hacks/web/gbgm/index.php && chmod 644 {REMOTE_APK} /www/wwwroot/hacks/web/gbgm/index.php",
    "rm -f /www/wwwroot/hacks/apks/DeveloperProHack-GBGM-v26.apk",
    "mysql -e \"UPDATE hacks_track.hacks SET apk_file='DeveloperProHack-GBGM-v27.apk', name='Developer Pro Hack', app_version_code=270, app_version_name='27.0', min_deposit=1500 WHERE slug='gbgm-wingo'; SELECT id, slug, name, apk_file, app_version_code, app_version_name, min_deposit FROM hacks_track.hacks WHERE slug='gbgm-wingo';\"",
]
for c in cmds:
    _, out, err = ssh.exec_command(c)
    o = out.read().decode("utf-8", "ignore").strip()
    e = err.read().decode("utf-8", "ignore").strip()
    if o: print(o)
    if e: print("ERR:", e)
ssh.close()
print("v27.0 deployed cleanly.")
