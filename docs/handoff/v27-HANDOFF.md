# GBGM Live — Developer Pro Hack (v27.0) Complete AI Handoff Document

> **Purpose:** Give any AI assistant or developer 100% context of the codebase, VPS infrastructure, APK build/signing pipeline, authentic Badsha Hindi audio setup, Meta Pixel/CAPI + Admin Health panels, demo credentials, and strict safety rules.

---

## 1. Strict Rules & Boundaries
- **ONLY touch GBGM** (`gbgm.live`, `/www/wwwroot/gbgm`, `/opt/gbgm-ctl`, `/www/wwwroot/hacks/web/gbgm`, `/www/wwwroot/hacks/web/gbgm-admin`, and `hacks_track.hacks` row `slug='gbgm-wingo'`).
- **DO NOT touch other games/hacks** hosted on the same VPS (`6eclub`, `pakvip-aviator`, `maanwin`, `badshah-x`, `badshah-pro`).
- **Fresh Android Install:** Always increment package suffix (`com.opdev.gbgmhack.v28`, `versionCode: 280`, `versionName: 28.0`) in `apktool.yml` and `AndroidManifest.xml` so Android installs cleanly instead of prompting Update.
- **No Robotic/English TTS:** Audio MUST remain authentic human Hindi (sourced from `Badsha x PANNLE.apk` `res/raw/*.mp3` with seamless `₹1,500` splice), unless the user provides an ElevenLabs or Gemini TTS API key.

---

## 2. Live Production URLs & Credentials

### Public & Game URLs
- **GBGM Hack Landing Page (`v27.0`):** `https://opdeveloper.sbs/gbgm`
- **Direct APK Download:** `https://opdeveloper.sbs/gbgm/download` (`DeveloperProHack-GBGM-v27.apk`, `6,621,806` bytes, package `com.opdev.gbgmhack.v27`)
- **GBGM Live Game Website:** `https://gbgm.live/`
- **Live WinGo Predict API:** `https://gbgm.live/ctl/predict?token=35265e00288b9721aaa57c3d668bd691`
- **Live WinGo Result Control Panel:** `https://gbgm.live/ctl/control?token=35265e00288b9721aaa57c3d668bd691`

### OPDeveloper GBGM Admin Panel (Tracking, Meta Pixels, Live Check, Payments)
- **Admin Login URL:** `https://opdeveloper.sbs/gbgm-admin/login`
- **Username:** `gbgmadmin`
- **Password:** `Gbgm@2026#Pro`
- **Sub-pages (all linked via `_nav.php`):**
  - Analytics Dashboard: `https://opdeveloper.sbs/gbgm-admin/dashboard`
  - Meta Ads & Pixel Setup (Separate for GBGM + CAPI + Live Verifier): `https://opdeveloper.sbs/gbgm-admin/pixels`
  - Hack Working Check (Live 4-mode WinGo feed + endpoints + DB + funnel events): `https://opdeveloper.sbs/gbgm-admin/health`
  - Deposits & Withdrawals (`gbgm.pay_orders`): `https://opdeveloper.sbs/gbgm-admin/payments`
  - Telegram & In-App Activity Tracker: `https://opdeveloper.sbs/gbgm-admin/telegram`
  - General OTA & Settings: `https://opdeveloper.sbs/gbgm-admin/settings`

### Verified GBGM Demo Accounts (Live Playable Wallet Balance)
- **VIP Demo Account (Balance `₹8,906.70`, Unlimited VIP Mode Active):**
  - Mobile: `6009000007` (or `+916009000007`)
  - Password: `Demo@12345`
  - UID: `9868310`
- **Starter Demo Account (Balance `₹5,000.00`):**
  - Mobile: `6009000008` (or `+916009000008`)
  - Password: `Demo@12345`
  - UID: `4647469`
- **Testing 6 Free Demo + ₹1,500 Deposit Lock + Hindi Audio:** Register any brand-new 10-digit mobile number inside the APK (starts below ₹1,500).

### VPS Access (IndiaHost Ubuntu 22.04 + aaPanel)
- **Host:** `103.99.36.231` | **SSH Port:** `22` | **User:** `root` | **Pass:** `D4CCQfgJm9Zq5bu`
- **Key VPS Directories:**
  - GBGM Game Webroot: `/www/wwwroot/gbgm/` (`gbgm` MySQL DB, user `gbgm`, pass `gQuV2OhHZqeYfPFCD8y3kjIm`)
  - GBGM WinGo Controller Service: `/opt/gbgm-ctl/` (`systemctl status gbgm-ctl`, `controller.py`, `real_result.php`)
  - OPDeveloper Hacks Platform: `/www/wwwroot/hacks/` (`hacks_track` MySQL DB)
    - Landing & CAPI: `/www/wwwroot/hacks/web/gbgm/` (`index.php`, `download.php`, `t.php`, `capi.php`, `icon.png`)
    - GBGM Admin Hub: `/www/wwwroot/hacks/web/gbgm-admin/` (`_nav.php`, `pixels.php`, `health.php`, `payments.php`, `telegram.php`, `dashboard.php`, `settings.php`)
    - Shared Templates: `/www/wwwroot/hacks/app/landing/pixel.php`, `/www/wwwroot/hacks/app/admin/dashboard.php`, `/www/wwwroot/hacks/app/admin/settings.php`, `/www/wwwroot/hacks/web/assets/app.js`
    - APK Storage: `/www/wwwroot/hacks/apks/DeveloperProHack-GBGM-v27.apk`

---

## 3. Local Repository & APK Build Pipeline
- **Local Repo Root:** `C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite`
- **Decompiled Android APK Source:** `C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite\tools\sky_gbgm\`
  - Main Overlay UI + Logic: `tools\sky_gbgm\assets\sky\wingo-path.html`
  - Authentic Badsha Hindi Voices (bundled in APK):
    - `tools\sky_gbgm\assets\sky\voice\login-voice.mp3` (`486,188` B)
    - `tools\sky_gbgm\assets\sky\voice\main-voice.mp3` (`290,924` B)
    - `tools\sky_gbgm\assets\sky\voice\lock-voice.mp3` (`347,372` B)
  - Native Smali:
    - `tools\sky_gbgm\smali\com\skypaths\app\MainActivity.smali`
    - `tools\sky_gbgm\smali\com\skypaths\app\MainActivity$setupMainWebView$3.smali`
    - `tools\sky_gbgm\smali\com\skypaths\app\MainActivity$setupMainWebView$skyBridge$1.smali`
    - `tools\sky_gbgm\smali\com\skypaths\app\TouchPassWebView.smali`
  - Package/Version Manifest: `tools\sky_gbgm\apktool.yml` & `tools\sky_gbgm\AndroidManifest.xml`
- **Reference APKs on PC:**
  - `C:\Users\RISHAV GARG\Downloads\Badsha x PANNLE.apk` (source of authentic human Hindi `res/raw/*.mp3` voices)
- **Automated Test Suite (`135/135 checks passing`):**
  ```powershell
  cd "C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite"
  node test\flow.test.mjs
  ```
- **Build, Zipalign, Sign & Verify Commands (Windows PowerShell):**
  ```powershell
  $r = 'C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite'
  java -jar 'C:\Users\RISHAV GARG\Projects\_hacks\gbgm-hack\tools\apktool.jar' b "$r\tools\sky_gbgm" -o "$r\dist\GBGM-Lite-unsigned.apk"
  powershell -ExecutionPolicy Bypass -File "$r\tools\sign-release.ps1" -Root $r -Version "v27.0"
  Copy-Item "$r\dist\GBGM-Lite-v27.0.apk" "$r\dist\DeveloperProHack-GBGM-v27.apk" -Force
  & 'C:\Users\RISHAV GARG\AppData\Local\Android\Sdk\build-tools\35.0.0\apksigner.bat' verify --verbose "$r\dist\DeveloperProHack-GBGM-v27.apk"
  & 'C:\Users\RISHAV GARG\AppData\Local\Android\Sdk\build-tools\35.0.0\aapt.exe' dump badging "$r\dist\DeveloperProHack-GBGM-v27.apk" | Select-Object -First 3
  ```

---

## 4. Major Work & Fixes Completed Through v27.0
1. **Authentic Badsha Human Hindi Audio (`v26.0` -> `v27.0`):**
   - Extracted real human Hindi recordings from `Badsha x PANNLE.apk` (`res/raw/*.mp3`) — zero Edge TTS, zero English accent:
     - `login-voice.mp3`: `2564t7ut.mp3` + `sgb29ms.mp3` (Server connected, create new UID, don't use old UID)
     - `main-voice.mp3`: `3u0cneio.mp3` + `1s0tt6ft.mp3` (Connecting, low balance, deposit to activate & profit more)
     - `lock-voice.mp3`: `1s0tt6ft.mp3` + seamless crossfade splice of `5qck9e0.mp3` (`ek hazaar`) + `3v24ocl0.mp3` (`paanch sau`) + `5qck9e0.mp3` (`deposit karna hoga`) = **₹1,500** in the exact same human speaker.
   - Native `MediaPlayer` is the sole audio player; WebAudio synths (`tone`, `spooky`, `nz`, `hit`) are silenced; `onResume` replay removed.
2. **WinGo Panel, Register Coding Popup & Touch-Pass Fixes (`v25.0` -> `v27.0`):**
   - Removed blocking `#hkWelcome` ("SESSION ACTIVATED") modal that covered `#card` on WinGo entry.
   - Fixed `#fab` tap reliability (`touch-action:none`, single debounced `pointerup` handler, `+12px` hit-rect padding, full-screen hit-rect capture whenever any modal is open, removed `opacity:0` backdrop animation).
   - Built Kali Coding Terminal Popup (`#hkRegGuide` + `#hkRegCode`) on Register/Login `#fab` tap with `REGISTER & CLAIM 6 DEMOS` + `OPEN LIVE CODING PANEL` (`Sky.open()` fixed).
   - Compact `298px` Badsha X Panel with `30S / 1M / 3M / 5M` modes, live period sync, radar, `BIG/SMALL` + color, `#patDots` pattern strip, `EXECUTE`, `DEMO CHECK`, and prominent gold-crimson `⚡ DEPOSIT ₹1500` (`onDeposit` -> `/account.html#deposit` with `1500` pre-filled).
   - Fixed auto-logout (`shaan_auth` accepted), enabled `setDomStorageEnabled(true)` on `overlayWebView`, installed pro crimson/titanium/emerald icon across all 5 mipmaps + `fab-icon.png` + landing `icon.png`.
3. **Landing Page + Meta Ads Pixel/CAPI + Live Health Admin (`opdeveloper.sbs`):**
   - Interactive `30S / 1M / 3M / 5M` preview on `/gbgm`, wired `pixel.php` + `/assets/app.js?v=7` + `/gbgm/capi` (server-side Meta Conversions API with `eventID` deduplication).
   - Created `/gbgm-admin/pixels` (Primary + Backup Meta Pixel IDs, CAPI Token, Test Event Code, Meta Standard Event selector, Domain Verification, GA4, TikTok, Live Verifier & CAPI Test buttons).
   - Created `/gbgm-admin/health` (Live GBGM & landing HTTP checks, live 4-mode WinGo feed, APK binary check, DB stats, and 25-row live app/web telemetry table).
   - Created `/gbgm-admin/payments` (live `gbgm.pay_orders` deposits & withdrawals) and `/gbgm-admin/telegram` (Telegram & activity log).
   - Cleaned 59 legacy GitHub releases/tags from `iamrishavgarg/gbgm-lite` and fixed 232 UTF-8 mojibake strings in `/www/wwwroot/gbgm/index.html`.
