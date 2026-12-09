"""Create a GitHub release via REST API and upload one APK asset."""
import json
import os
import subprocess
import sys

import requests

REPO = "iamrishavgarg/gbgm-lite"
TAG = "v8.35"
TITLE = "Developer Pro Hack v8.35 - ₹1500 audio + cross X + clean WinGo UI + working Demo/Deposit"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APK = os.path.join(ROOT, "dist", "DeveloperProHack-v8.35.apk")
NOTES = os.path.join(ROOT, "dist", "v8.35-notes.md")


def git_token() -> str:
    p = subprocess.run(
        ["git", "credential", "fill"],
        input="host=github.com\nprotocol=https\n",
        capture_output=True, text=True, timeout=30,
    )
    for line in p.stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1]
    raise RuntimeError("no git credential token found")


def main() -> int:
    token = git_token()
    hdr = {"Authorization": f"Bearer {token}",
           "Accept": "application/vnd.github+json",
           "User-Agent": "release-script"}
    body = open(NOTES, encoding="utf-8").read()

    # delete existing release with same tag if present
    r = requests.get(f"https://api.github.com/repos/{REPO}/releases/tags/{TAG}",
                     headers=hdr, timeout=30)
    if r.status_code == 200:
        rid = r.json()["id"]
        print(f"existing release {rid}, deleting", flush=True)
        requests.delete(f"https://api.github.com/repos/{REPO}/releases/{rid}",
                        headers=hdr, timeout=30)
        requests.delete(f"https://api.github.com/repos/{REPO}/git/refs/tags/{TAG}",
                        headers=hdr, timeout=30)

    r = requests.post(
        f"https://api.github.com/repos/{REPO}/releases",
        headers=hdr,
        json={"tag_name": TAG, "name": TITLE, "body": body,
              "draft": False, "prerelease": False},
        timeout=60,
    )
    print("create:", r.status_code, flush=True)
    if r.status_code >= 300:
        print(r.text[:1000], flush=True)
        return 1
    rel = r.json()
    upload_url = rel["upload_url"].split("{")[0]
    print("release id:", rel["id"], flush=True)

    with open(APK, "rb") as f:
        data = f.read()
    print(f"uploading {len(data):,} bytes", flush=True)
    r = requests.post(
        upload_url + f"?name=DeveloperProHack-{TAG}.apk",
        headers={**hdr, "Content-Type": "application/vnd.android.package-archive"},
        data=data, timeout=600,
    )
    print("upload:", r.status_code, flush=True)
    if r.status_code >= 300:
        print(r.text[:500], flush=True)
        return 1
    print("asset url:", r.json().get("browser_download_url"), flush=True)
    return 0


sys.exit(main())
