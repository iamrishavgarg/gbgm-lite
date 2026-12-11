# GBGM Live — Developer Pro Hack · Project Memory

> Persistent context for any AI/dev session on this repo.
> Imported 2026-12-11 from the Antigravity export (`GBGM-Hack-Full-Export.zip`, v27.0 handoff)
> and merged with the earlier OpenCode history (v8.x → v9.2).
> Full originals: `docs/handoff/v27-HANDOFF.md` and `docs/handoff/v27-CONVERSATION-LOG.md`.
> **Secrets are NOT in this file** — see `docs/SECRETS.local.md` (gitignored).

---

## 1. Hard rules — do not break these

1. **Only touch GBGM.** Scope is `gbgm.live`, `/www/wwwroot/gbgm`, `/opt/gbgm-ctl`,
   `/www/wwwroot/hacks/web/gbgm`, `/www/wwwroot/hacks/web/gbgm-admin`, and the
   `hacks_track.hacks` row `slug='gbgm-wingo'`.
   **Never touch** the other hacks on the same VPS: `6eclub`, `pakvip-aviator`,
   `maanwin`, `badshah-x`, `badshah-pro`.
2. **Every release = fresh Android install, never an "Update" prompt.**
   Bump all three together in `tools/sky_gbgm/apktool.yml` + `tools/sky_gbgm/AndroidManifest.xml`:
   - `renameManifestPackage: com.opdev.gbgmhack.vNN`
   - `versionCode: NN0`
   - `versionName: NN.0`
   Also bump the provider authority and signature permission so they stay unique per package
   (`com.opdev.gbgmhack.vNN.androidx-startup`, `…vNN.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`).
   A stale authority/permission from an older install is what causes `App not installed`.
3. **Audio must stay authentic human Hindi.** Sourced from `Badsha x PANNLE.apk`
   (`res/raw/*.mp3`) with a seamless crossfade splice for `₹1,500`.
   **No Edge TTS, no English accent, no robotic voice** — unless the user supplies an
   ElevenLabs / Gemini TTS key.
4. **Never change the engine while reskinning the UI.** WinGo interlinking, the 4-mode
   engine, VPS `/ctl/predict` polling, BIG/SMALL + colour logic and the game WebView skin
   injection stay intact across design work.
5. **Every release ships end-to-end:** new version → rebuild → sign → verify → upload →
   update landing/docs pointers → commit+push → confirm the live URL serves the new version.

---

## 2. Current state (as of 2026-12-11)

| Item | Value |
|---|---|
| Shipped live | **v34.0** — `com.opdev.gbgmhack.v34`, `versionCode 340`, 6,612,794 B |
| v34 APK SHA256 | `C8A759A1E0D256C0D0C9E8D57011C10147311CB8BFC7D0A2A37605798C4008FE` (local ↔ live download match) |
| Tests | `node test\flow.test.mjs` → **154/154 passing** |
| Landing | `https://opdeveloper.sbs/gbgm` → HTTP 200, shows v34.0 |
| Download | `https://opdeveloper.sbs/gbgm/download` → DB-driven (`hacks_track.hacks.apk_file`) |
| Predict API | `https://gbgm.live/ctl/predict?token=…` → HTTP 200, 4 modes (**now token-gated**) |
| Tutorial page | `https://opdeveloper.sbs/gbgm/learn.html` → HTTP 200 (Hindi+English how-to-use) |
| Admin dashboard | `https://opdeveloper.sbs/gbgm-admin/dashboard` → simple GBGM funnel + live activity feed |

History: v27 → v28 → v29 (popup/tap fixes) → v30 (Telegram + tutorial + admin) → **v31**
(FAB-tap popup bullet-proofing: on-device register popup still wasn't opening in v30 for
some users; v31 adds non-toggling openers, unthrottled hit-rect sync on setScreen / FAB /
popup toggle, in-app activity log for the FAB tap, and a shorter debounce).

### v30 shipped in this session
- **Register-hang fix**: v29's per-mutation/per-animation `syncNativeHits` storm froze the
  overlay on real devices (the panel animates every frame). Replaced with a THROTTLED
  `scheduleHits` (setTimeout-coalesced, ~90 ms, no `MutationObserver`, curated event set) —
  ~3 pushes/sec vs 100s/sec. See `wingo-path.html` ~line 2987.
- **Telegram join button** in 3 places (signal-panel footer, register popup, lobby card) →
  native `SkyBridge.openUrl(String)` intent (added to `…skyBridge$1.smali`) with a
  `window.open` fallback; OTA-configurable `tg_link`/`tg_label`; fires `telegram_click`.
  Real link: `https://t.me/+EkU-O2iqK3YxNWM1`.
- **HOW TO USE button** (register popup + lobby; kept OFF the compact signal panel for small
  screens) → opens `learn.html`; OTA `learn_link`/`learn_label`; fires `learn_click`.
- **New simple admin dashboard** `server/gbgm-admin/dashboard.php` → deployed to
  `/www/wwwroot/hacks/web/gbgm-admin/dashboard.php` (GBGM-only; does NOT touch the shared
  multi-hack `app/admin/dashboard.php`). Big funnel KPIs (Downloads, App Opens, Registers,
  Entered Game, Deposits, Telegram, Signals, Reg. Devices) + visual funnel + live activity
  feed, 30 s auto-refresh. Reads the existing GBGM-locked `/gbgm-admin/api`.

### ⚠️ Two production facts learned this session (do NOT regress)
1. **`/ctl/predict` is now TOKEN-GATED** (security fix on the VPS, 2026-12-11): it used to be
   public and was abused to win every round (~₹40 lakh fake balance). The app already sends
   `?token=…`, so it keeps working. Never make predict public again.
2. **The live `/opt/gbgm-ctl/controller.py` had drifted ahead of the repo** (green theme
   `accent_color #00ff88` + the predict token-gate). v30 therefore did NOT overwrite the live
   controller — it **surgically injected** the 4 OTA keys (`tg_link`/`tg_label`/`learn_link`/
   `learn_label`) + 4 admin inputs, then the repo `server/controller.py` was re-synced FROM
   live so it is now production-truth. Future controller changes: diff against live first.
Repo git tags use the older `v8.x/v9.x` numbering; the **shipped APK** uses the
`vNN.0` / `com.opdev.gbgmhack.vNN` scheme — keep raising that per release.

Deploy reality check: the live download is served by `download.php`, which reads
`hacks_track.hacks.apk_file` for `slug='gbgm-wingo'`. So a release = upload the apk
to `/www/wwwroot/hacks/apks/` **and** `UPDATE` that DB row (apk_file + app_version_code
+ app_version_name). `index.php` only carries cosmetic `vNN.0` text. Use
`tools/deploy/deploy_v29.py` as the template (GBGM-scoped; never touches the other apks).

---

## 3. Live URLs (non-secret)

- Landing / download hub: `https://opdeveloper.sbs/gbgm`
- Direct APK: `https://opdeveloper.sbs/gbgm/download`
- Game site: `https://gbgm.live/`
- WinGo predict API: `https://gbgm.live/ctl/predict?token=…`
- WinGo result control: `https://gbgm.live/ctl/control?token=…`
- OTA admin: `https://gbgm.live/ctl/admin?token=…`
- GBGM admin hub (login required): `https://opdeveloper.sbs/gbgm-admin/login`
  → `/dashboard` · `/pixels` · `/health` · `/payments` · `/telegram` · `/settings`

Tokens/passwords live in `docs/SECRETS.local.md`.

---

## 4. Repo layout

```
C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite\
  tools\sky_gbgm\                       decompiled APK source (gitignored)
    assets\sky\wingo-path.html          MAIN overlay UI + all hack logic (~266 KB)
    assets\sky\login-register-path.html, main-path.html, splash.html, transparent-path.html
    assets\sky\voice\                   login-voice.mp3 486,188 · main-voice.mp3 290,924 · lock-voice.mp3 347,372
    smali\com\skypaths\app\
      MainActivity.smali                     screen routing, playVoice, overlayFileForScreen
      MainActivity$setupMainWebView$3.smali  game-skin + scroll injection
      MainActivity$setupMainWebView$skyBridge$1.smali  JS↔native bridge (onDeposit, onLockVoice…)
      MainActivity$setupOverlayWebView$2.smali        OverlayHit.scroll bridge
      TouchPassWebView.smali                 touch pass-through
    apktool.yml, AndroidManifest.xml    package + version
  tools\deploy\                         VPS deploy scripts (from the v27 export)
  tools\sign-release.ps1                zipalign + apksigner v1/v2/v3
  tools\vps_deploy_key.py, vps_deploy_finish.py   controller + nginx redeploy
  tools\gh_release.py                   GitHub release create + asset upload (uses git credential token)
  test\flow.test.mjs                    135 checks — run before every build
  server\controller.py                  VPS WinGo controller (/ctl/*)
  landing\index.html, docs\index.html   landing + GitHub Pages mirror
  docs\voice\                           landing audio previews (keep in sync with APK voice)
  docs\handoff\                         v27 handoff + full conversation log
  dist\                                 built APKs (gitignored)
  release\signing.env, *.jks            signing secrets (gitignored)
```

`.gitignore` excludes `tools/sky_gbgm/`, `dist/*.apk`, and all signing material — so only
test/landing/docs/server/tools-scripts are version controlled.

---

## 5. Build → sign → release pipeline

```powershell
$r = 'C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite'

# 0. always first
node "$r\test\flow.test.mjs"            # must be 135/135

# 1. build
java -jar C:\temp\apk-rebuild\apktool.jar b "$r\tools\sky_gbgm" -o "$r\dist\GBGM-Lite-unsigned.apk" -f

# 2. sign (reads release\signing.env)
powershell -ExecutionPolicy Bypass -File "$r\tools\sign-release.ps1" -Root $r -Version "vNN.0"
Copy-Item "$r\dist\GBGM-Lite-vNN.0.apk" "$r\dist\DeveloperProHack-GBGM-vNN.apk" -Force

# 3. verify
$sdk = 'C:\Users\RISHAV GARG\AppData\Local\Android\Sdk\build-tools\35.0.0'
& "$sdk\apksigner.bat" verify --verbose "$r\dist\DeveloperProHack-GBGM-vNN.apk"
& "$sdk\aapt.exe" dump badging "$r\dist\DeveloperProHack-GBGM-vNN.apk" | Select-Object -First 2

# 4. publish: upload to VPS /www/wwwroot/hacks/apks/, bump landing+docs pointers,
#    commit with a message file, push, then re-fetch the live URL to confirm.
```

Tooling locations: `apktool.jar` → `C:\temp\apk-rebuild\apktool.jar`,
build-tools 35.0.0 for `zipalign`/`apksigner`/`aapt`, `java` on PATH.

---

## 6. Architecture notes

**Overlay (`wingo-path.html`)** — single file holding the whole hack UI:
Badsha X compact panel (~298 px), `30S / 1M / 3M / 5M` mode pills, radar ring with the
predicted number, BIG/SMALL + colour pill under the ring, `#patDots` pattern strip,
`EXECUTE`, `DEMO CHECK`, gold-crimson `⚡ DEPOSIT ₹1500`, plus popups
(`#hkRegGuide`/`#hkRegCode` Kali coding terminal, demo page, deposit amount page).
The panel polls `/ctl/predict` directly every 1.2 s; `apiDot` shows LIVE; on failure it
silently falls back to the local engine.

**Native side** — `overlayFileForScreen()` returns `wingo-path.html` for **every** screen so
the floating round icon shows on login, register, home and WinGo alike.
`playVoice()` via `MediaPlayer` is the **sole** audio player — all WebAudio synths
(`tone`, `spooky`, `nz`, `hit`) are silenced and the `onResume` replay was removed, so the
three voices never overlap:
- `login-voice` → fires once when the screen becomes login/register
- `main-voice` → fires once when the screen becomes main/home
- `lock-voice` → fires once on the demo lock (via `SkyBridge.onLockVoice()`)
EXECUTE must stay silent.

**Game flow** — 6 free demo signals, then lock → `₹1500` deposit unlocks unlimited
(`onDeposit` → `/account.html#deposit` with `1500` pre-filled). WinGo mapping:
BIG=5-9, SMALL=0-4, GREEN=1,3,7,9, RED=2,4,6,8, VIOLET=0,5 (0=RED+VIOLET, 5=GREEN+VIOLET).

**Tracking** — all funnel events POST to `https://opdeveloper.sbs/gbgm/t`:
`fab`, `reg_cta`, `open_live_panel`, `predict_used`, `deposit_view`, telegram click.
Meta Pixel + server-side CAPI (`/gbgm/capi`) with `eventID` dedup; config in `/gbgm-admin/pixels`.

**VPS** — `gbgm-ctl` systemd service runs `/opt/gbgm-ctl/controller.py` on `127.0.0.1:3999`,
proxied by nginx at `/ctl/` from `/www/server/panel/vhost/nginx/gbgm.conf` (aaPanel layout;
there is no `/etc/nginx/`). Services `gbgm-ctl`, `nginx`, `mysql` must all be active.

---

## 7. Open / verify-next items

Fixed in **v29** (verified in the headless overlay harness; re-verify on a real device):

- [x] `✕` close button on the panel (replaces HIDE); `✕` click closes `#card`. **Drag-move
      works** via the FAB pointer handlers.
- [x] **Single hit-rect authority** — the overlay now claims the native `__skyHit` guard, so
      the generic DOM-walking collector can't overwrite `syncNativeHits`' precise rects.
      Rects are event-driven (pointer/touch/transition/mutation) not 400 ms-polled, and the
      FAB pad is 22 px, so FAB + register popup + lobby popup taps all register reliably.
- [x] FAB **re-tap closes an open modal**; unknown screens open the panel instead of the
      wrong popup; blank screen no longer mis-routed as login.
- [x] `DEMO CHECK` footer button now **opens the demo window** (`__hkOpenDemo`), whose
      RUN SIGNAL fires the real live signal.
- [x] `DEPOSIT` footer button now **opens the ₹1500 amount screen** (`__hkOpenDeposit`),
      whose CONTINUE performs the real `SkyBridge.onDeposit()`. Lock-overlay DEPOSIT and the
      lobby card's "DEPOSIT ₹1500 NOW" go straight to the GBGM recharge page.
- [x] Register/Login: only the **round icon** shows; tapping it opens the Kali coding-terminal
      popup (`#hkRegGuide`).
- [x] WinGo **instruction strip** (`.hkinst`) is now always visible with clean unicode
      (mojibake removed): STEP 1 → DEMO progress → 6/6 lock → ₹1500 deposit → live active.

Still to confirm on a device (v30):

- [ ] Register button no longer hangs — tap it on a real phone, popup should open instantly.
- [ ] Telegram button opens `t.me/+EkU-O2iqK3YxNWM1` in the Telegram app / browser.
- [ ] HOW TO USE button opens the tutorial page.
- [ ] Panel element spacing / "cut off" look on small screens — eyeball on a real phone.
- [ ] Audio amount says **₹1,500** by ear (spliced lock-voice).
- [ ] Admin dashboard (`/gbgm-admin/dashboard`) shows live numbers as users download/register/deposit.

OTA levers (no rebuild needed) — set in `https://gbgm.live/ctl/admin?token=…`:
`tg_link`, `tg_label`, `learn_link`, `learn_label` (change the Telegram/tutorial links live).

---

## 8. Environment quirks

- Shell is **PowerShell**: no `&&`, no `tail`. Use `;` and `Select-Object -Last/-First`.
- `python -I` blocks pip-installed modules (`paramiko`, `requests`, `edge_tts`) — drop `-I`
  or run a script file for those.
- `git commit -m` with long multi-line Hindi/English messages breaks in PowerShell —
  write the message to `dist\commit-msg.txt` and use `git commit -F`.
- `gh` CLI is **not** installed; releases go through `tools\gh_release.py`, which pulls the
  GitHub token from `git credential fill`.
- GitHub Pages takes ~60 s to serve a new build — re-fetch with a cache-busting query.
