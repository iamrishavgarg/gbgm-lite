import paramiko

SSH_HOST = "103.99.36.231"
SSH_USER = "root"
SSH_PASS = "D4CCQfgJm9Zq5bu"

NAV_PHP = r"""<?php
$cur = basename($_SERVER['SCRIPT_NAME'] ?? '');
$navItems = [
  ['dashboard.php', '/gbgm-admin/dashboard', 'Analytics'],
  ['pixels.php',    '/gbgm-admin/pixels',    'Meta Pixel Setup'],
  ['health.php',    '/gbgm-admin/health',    'Hack Working Check'],
  ['payments.php',  '/gbgm-admin/payments',  'Deposits &amp; Withdrawals'],
  ['telegram.php',  '/gbgm-admin/telegram',  'Telegram &amp; Events'],
  ['settings.php',  '/gbgm-admin/settings',  'OTA &amp; Settings'],
];
?>
<div class="links">
<?php foreach ($navItems as [$file, $href, $label]): ?>
  <a href="<?= $href ?>" class="<?= $cur === $file ? 'act' : '' ?>"><?= $label ?></a>
<?php endforeach; ?>
  <a href="/gbgm" target="_blank">Landing Page &#8599;</a>
  <a href="/gbgm-admin/logout" class="out">Sign Out</a>
</div>
"""

PIXELS_PHP = r"""<?php
$HACK_SLUG  = 'gbgm-wingo';
$ADMIN_BASE = '/gbgm-admin';
$PANEL_NAME = 'GBGM WinGo';
require_once __DIR__ . '/../../app/admin/auth.php';
$me = require_admin();

$st = db()->prepare('SELECT * FROM hacks WHERE slug = ? LIMIT 1');
$st->execute([$HACK_SLUG]);
$hack = $st->fetch();
if (!$hack) { http_response_code(404); exit('Unknown hack'); }

$ota = json_decode((string)($hack['ota_json'] ?? ''), true);
if (!is_array($ota)) $ota = [];

$msg = '';
$err = '';
$verifyResults = null;
$capiTestResult = null;

function http_probe_url(string $url, ?array $postJson = null, int $timeout = 8): array {
    $ch = curl_init($url);
    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_USERAGENT      => 'Mozilla/5.0 (compatible; OPDevAdmin/1.0)',
        CURLOPT_SSL_VERIFYPEER => true,
    ];
    if ($postJson !== null) {
        $opts[CURLOPT_POST] = true;
        $opts[CURLOPT_POSTFIELDS] = json_encode($postJson, JSON_UNESCAPED_SLASHES);
        $opts[CURLOPT_HTTPHEADER] = ['Content-Type: application/json'];
    }
    curl_setopt_array($ch, $opts);
    $t0 = microtime(true);
    $body = curl_exec($ch);
    $ms = (int)round((microtime(true) - $t0) * 1000);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $cerr = curl_error($ch);
    curl_close($ch);
    return ['code' => $code, 'ms' => $ms, 'body' => (string)$body, 'err' => $cerr];
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!csrf_ok($_POST['csrf'] ?? null)) {
        $err = 'Session expired. Reload and try again.';
    } else {
        $action = (string)($_POST['action'] ?? 'save');

        if ($action === 'save') {
            $fb  = preg_replace('/[^0-9]/', '', (string)($_POST['fb_pixel_id'] ?? ''));
            $fb2 = preg_replace('/[^0-9]/', '', (string)($_POST['fb_pixel_id_2'] ?? ''));
            $tt  = preg_replace('/[^A-Za-z0-9]/', '', (string)($_POST['tt_pixel_id'] ?? ''));
            $ga  = preg_replace('/[^A-Za-z0-9\-]/', '', (string)($_POST['ga_id'] ?? ''));

            $allowedEvents = ['Lead', 'CompleteRegistration', 'Purchase', 'InitiateCheckout', 'SubmitApplication'];
            $dlEvent = (string)($_POST['fb_dl_event'] ?? 'Lead');
            if (!in_array($dlEvent, $allowedEvents, true)) $dlEvent = 'Lead';

            $dlVal = max(1, min(100000, (int)($_POST['fb_dl_value'] ?? 1)));
            $capiTok = trim((string)($_POST['fb_capi_token'] ?? ''));
            $testCode = preg_replace('/[^A-Za-z0-9_\-]/', '', (string)($_POST['fb_test_code'] ?? ''));
            $domVerify = trim(substr((string)($_POST['fb_domain_verify'] ?? ''), 0, 120));
            $customHead = substr(trim((string)($_POST['custom_head_html'] ?? '')), 0, 4096);

            $ota['fb_pixel_id_2']    = $fb2;
            $ota['fb_capi_token']    = $capiTok;
            $ota['fb_test_code']     = $testCode;
            $ota['fb_dl_event']      = $dlEvent;
            $ota['fb_dl_value']      = $dlVal;
            $ota['fb_domain_verify'] = $domVerify;
            $ota['custom_head_html'] = $customHead;

            db()->prepare(
                'UPDATE hacks SET fb_pixel_id = ?, tt_pixel_id = ?, ga_id = ?, ota_json = ? WHERE slug = ?'
            )->execute([
                $fb ?: null,
                $tt ?: null,
                $ga ?: null,
                json_encode($ota, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                $HACK_SLUG,
            ]);

            $st->execute([$HACK_SLUG]);
            $hack = $st->fetch();
            $ota = json_decode((string)($hack['ota_json'] ?? ''), true) ?: [];
            $msg = 'Meta Ads & Pixel settings saved live to /gbgm landing page.';
        } elseif ($action === 'verify_landing') {
            $res = http_probe_url('https://opdeveloper.sbs/gbgm?_pvtest=' . time());
            $html = $res['body'];
            $fbId = trim((string)($hack['fb_pixel_id'] ?? ''));
            $fb2Id = trim((string)($ota['fb_pixel_id_2'] ?? ''));
            $domV = trim((string)($ota['fb_domain_verify'] ?? ''));
            $verifyResults = [
                ['Landing HTTP Status', $res['code'] === 200, "HTTP {$res['code']} ({$res['ms']} ms)"],
                ['Tracker Script (/assets/app.js)', strpos($html, '/assets/app.js') !== false, strpos($html, '/assets/app.js') !== false ? 'Loaded' : 'Missing'],
                ['Download Funnel Tag (.js-dl)', strpos($html, 'js-dl') !== false, strpos($html, 'js-dl') !== false ? 'Detected' : 'Missing'],
                ['Meta Base Script (fbevents.js)', strpos($html, 'fbevents.js') !== false, $fbId || $fb2Id ? (strpos($html, 'fbevents.js') !== false ? 'Live on page' : 'Pixel saved but script missing!') : 'No Meta Pixel ID configured yet'],
                ['Primary Meta Pixel Init', $fbId !== '' && strpos($html, $fbId) !== false, $fbId !== '' ? (strpos($html, $fbId) !== false ? "fbq('init', '$fbId') OK" : "Not found in HTML") : 'Not configured'],
                ['Backup Meta Pixel Init', $fb2Id === '' || strpos($html, $fb2Id) !== false, $fb2Id !== '' ? (strpos($html, $fb2Id) !== false ? "fbq('init', '$fb2Id') OK" : "Not found") : 'Optional (not set)'],
                ['Meta Domain Verification Tag', $domV === '' || strpos($html, $domV) !== false, $domV !== '' ? (strpos($html, $domV) !== false ? 'Meta tag present' : 'Missing') : 'Optional (not set)'],
            ];
        } elseif ($action === 'test_capi') {
            $fbId = trim((string)($hack['fb_pixel_id'] ?? ''));
            $tok  = trim((string)($ota['fb_capi_token'] ?? ''));
            if ($fbId === '' || $tok === '') {
                $err = 'Save both Primary Meta Pixel ID and Conversions API Token before testing CAPI.';
            } else {
                $evName = (string)($ota['fb_dl_event'] ?? 'Lead');
                $eid = 'optest_' . bin2hex(random_bytes(8));
                $payload = [
                    'data' => [[
                        'event_name'       => $evName,
                        'event_time'       => time(),
                        'event_id'         => $eid,
                        'action_source'    => 'website',
                        'event_source_url' => 'https://opdeveloper.sbs/gbgm',
                        'user_data' => [
                            'client_ip_address' => $_SERVER['REMOTE_ADDR'] ?? '103.99.36.231',
                            'client_user_agent' => $_SERVER['HTTP_USER_AGENT'] ?? 'Mozilla/5.0',
                        ],
                        'custom_data' => [
                            'content_name'     => 'gbgm-wingo',
                            'content_category' => 'apk_download',
                            'currency'         => 'INR',
                            'value'            => (int)($ota['fb_dl_value'] ?? 1),
                        ],
                    ]],
                ];
                if (!empty($ota['fb_test_code'])) {
                    $payload['test_event_code'] = $ota['fb_test_code'];
                }
                $capiRes = http_probe_url(
                    "https://graph.facebook.com/v19.0/{$fbId}/events?access_token=" . rawurlencode($tok),
                    $payload
                );
                $capiTestResult = $capiRes;
            }
        }
    }
}

$csrf = csrf_token();
$fbId = trim((string)($hack['fb_pixel_id'] ?? ''));
$fb2Id = trim((string)($ota['fb_pixel_id_2'] ?? ''));
$capiTok = trim((string)($ota['fb_capi_token'] ?? ''));
$testCode = trim((string)($ota['fb_test_code'] ?? ''));
$dlEvent = (string)($ota['fb_dl_event'] ?? 'Lead');
$dlVal = (int)($ota['fb_dl_value'] ?? 1);
$domVerify = trim((string)($ota['fb_domain_verify'] ?? ''));
$ttId = trim((string)($hack['tt_pixel_id'] ?? ''));
$gaId = trim((string)($hack['ga_id'] ?? ''));
$customHead = (string)($ota['custom_head_html'] ?? '');
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Meta Pixel Setup &mdash; GBGM WinGo</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#080406;color:#f5ecef;padding:18px}
.wrap{max-width:1060px;margin:0 auto}
.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:20px;padding-bottom:14px;border-bottom:1px solid rgba(255,36,64,.24)}
.top h1{font-size:20px;font-weight:900}
.top h1 span{color:#00ff88}
.links{display:flex;gap:8px;flex-wrap:wrap}
.links a{padding:7px 12px;border-radius:8px;background:#1a0a0f;border:1px solid rgba(255,36,64,.35);color:#ffd5dc;text-decoration:none;font-size:12.5px;font-weight:700}
.links a.act{background:#00ff88;color:#02160a;border-color:#8dffbe}
.links a.out{border-color:rgba(255,255,255,.18);color:#c9a6ad}
.msg{padding:12px 14px;border-radius:10px;background:rgba(0,255,136,.1);border:1px solid rgba(0,255,136,.45);color:#9effc8;margin-bottom:16px;font-size:13.5px;font-weight:700}
.err{padding:12px 14px;border-radius:10px;background:rgba(255,36,64,.12);border:1px solid rgba(255,36,64,.5);color:#ff9aa8;margin-bottom:16px;font-size:13.5px;font-weight:700}
.grid{display:grid;grid-template-columns:1.3fr 1fr;gap:18px}
@media(max-width:860px){.grid{grid-template-columns:1fr}}
.card{background:#11060a;border:1px solid rgba(255,36,64,.26);border-radius:14px;padding:18px}
.card h2{font-size:15px;font-weight:900;color:#fff;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between}
.hint{font-size:12.5px;color:#b88f97;line-height:1.45;margin-bottom:14px}
label{display:block;font-size:12px;font-weight:700;color:#ebcbd1;margin-bottom:12px}
label small{display:block;font-size:11px;font-weight:500;color:#9d767e;margin-top:4px}
input,select,textarea{width:100%;margin-top:5px;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:#070305;color:#fff;font-size:13.5px}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:560px){.row2{grid-template-columns:1fr}}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:10px;border:0;font-weight:800;font-size:13.5px;cursor:pointer;text-decoration:none}
.btn-prim{width:100%;background:linear-gradient(180deg,#ff3b56,#b90c24);color:#fff;box-shadow:0 6px 20px rgba(255,36,64,.3)}
.btn-green{width:100%;background:linear-gradient(180deg,#2bff92,#00b35c);color:#02160a}
.btn-dark{width:100%;background:#18090e;border:1px solid rgba(0,255,136,.4);color:#9effc8}
.tbl{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}
.tbl td{padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.07)}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:800}
.ok{background:rgba(0,255,136,.15);color:#7effba;border:1px solid rgba(0,255,136,.4)}
.bad{background:rgba(255,36,64,.14);color:#ff9aa8;border:1px solid rgba(255,36,64,.4)}
.mono{font-family:ui-monospace,Consolas,monospace;font-size:11.5px;background:#070305;border:1px solid rgba(255,255,255,.1);padding:10px;border-radius:8px;overflow-x:auto;margin-top:10px;color:#bdebd1}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <h1>GBGM WinGo &mdash; <span>Meta Ads &amp; Pixel Setup</span></h1>
    <?php include __DIR__ . '/_nav.php'; ?>
  </div>

  <?php if ($msg): ?><div class="msg">&#10004; <?= htmlspecialchars($msg) ?></div><?php endif; ?>
  <?php if ($err): ?><div class="err">&#9888; <?= htmlspecialchars($err) ?></div><?php endif; ?>

  <div class="grid">
    <form class="card" method="post">
      <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf) ?>">
      <input type="hidden" name="action" value="save">
      <h2>Meta Ads Campaign Pixels <span class="badge <?= $fbId ? 'ok' : 'bad' ?>"><?= $fbId ? 'PIXEL ACTIVE' : 'NOT CONFIGURED' ?></span></h2>
      <p class="hint">Configure Meta Ads browser Pixel + server-side Conversions API (CAPI) strictly for the <b>GBGM Landing Page (/gbgm)</b>, separate from other hacks.</p>

      <div class="row2">
        <label>
          Primary Meta Pixel ID
          <input name="fb_pixel_id" value="<?= htmlspecialchars($fbId) ?>" placeholder="e.g. 1234567890123456" inputmode="numeric">
          <small>Events Manager &rarr; Data Sources &rarr; Dataset / Pixel ID (digits only).</small>
        </label>
        <label>
          Backup Meta Pixel ID (optional)
          <input name="fb_pixel_id_2" value="<?= htmlspecialchars($fb2Id) ?>" placeholder="e.g. 9876543210987654" inputmode="numeric">
          <small>Dual-fires all Meta events to a second ad account Pixel.</small>
        </label>
      </div>

      <div class="row2">
        <label>
          Download Button Meta Standard Event
          <select name="fb_dl_event">
            <?php foreach (['Lead' => 'Lead (Recommended for APK Ads)', 'CompleteRegistration' => 'CompleteRegistration', 'Purchase' => 'Purchase (with INR Value)', 'InitiateCheckout' => 'InitiateCheckout', 'SubmitApplication' => 'SubmitApplication'] as $k => $lbl): ?>
              <option value="<?= $k ?>" <?= $dlEvent === $k ? 'selected' : '' ?>><?= htmlspecialchars($lbl) ?></option>
            <?php endforeach; ?>
          </select>
          <small>Fired along with custom event <code>APKDownload</code> when user taps Download.</small>
        </label>
        <label>
          Conversion Value (INR)
          <input name="fb_dl_value" type="number" min="1" max="100000" value="<?= $dlVal ?>">
          <small>Sent with Pixel &amp; CAPI download conversion events.</small>
        </label>
      </div>

      <label>
        Meta Conversions API (CAPI) Access Token (optional, Recommended)
        <input name="fb_capi_token" value="<?= htmlspecialchars($capiTok) ?>" placeholder="EAA...">
        <small>Server-side tracking from VPS directly to Meta Graph API (beats Safari/iOS/AdBlock drops, with browser eventID deduplication).</small>
      </label>

      <div class="row2">
        <label>
          Meta Test Event Code (optional)
          <input name="fb_test_code" value="<?= htmlspecialchars($testCode) ?>" placeholder="e.g. TEST48120">
          <small>Paste code from Events Manager &rarr; Test Events tab while testing.</small>
        </label>
        <label>
          Meta Domain Verification Code (optional)
          <input name="fb_domain_verify" value="<?= htmlspecialchars($domVerify) ?>" placeholder="e.g. abc123xyz...">
          <small>Emits <code>&lt;meta name="facebook-domain-verification"&gt;</code> in <code>/gbgm</code>.</small>
        </label>
      </div>

      <div class="row2">
        <label>
          Google Ads / GA4 Tag ID
          <input name="ga_id" value="<?= htmlspecialchars($gaId) ?>" placeholder="G-XXXXXXXXXX or AW-XXXXXXXXX">
        </label>
        <label>
          TikTok Pixel ID
          <input name="tt_pixel_id" value="<?= htmlspecialchars($ttId) ?>" placeholder="C9XXXXXXXXXXXXXXXXXX">
        </label>
      </div>

      <label>
        Extra Custom Head Tracking HTML (optional)
        <textarea name="custom_head_html" rows="3" placeholder="Any extra Meta/GTM script snippet for /gbgm &lt;head&gt;"><?= htmlspecialchars($customHead) ?></textarea>
      </label>

      <button type="submit" class="btn btn-prim">Save &amp; Apply Meta Pixel Config Live</button>
    </form>

    <div>
      <div class="card" style="margin-bottom:16px">
        <h2>Live Landing Pixel Verifier</h2>
        <p class="hint">Checks the live rendered HTML of <code>https://opdeveloper.sbs/gbgm</code> to confirm every pixel &amp; event tag is live right now.</p>
        <form method="post" style="margin-bottom:12px">
          <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf) ?>">
          <input type="hidden" name="action" value="verify_landing">
          <button type="submit" class="btn btn-green">&#128269; Verify Pixels on Live /gbgm</button>
        </form>

        <form method="post">
          <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf) ?>">
          <input type="hidden" name="action" value="test_capi">
          <button type="submit" class="btn btn-dark">&#9889; Send Live CAPI Test Event to Meta</button>
        </form>

        <?php if ($verifyResults !== null): ?>
          <table class="tbl" style="margin-top:14px">
            <?php foreach ($verifyResults as [$k, $ok, $detail]): ?>
              <tr>
                <td><b><?= htmlspecialchars($k) ?></b><br><small style="color:#b88f97"><?= htmlspecialchars($detail) ?></small></td>
                <td style="text-align:right"><span class="badge <?= $ok ? 'ok' : 'bad' ?>"><?= $ok ? 'PASS' : 'CHECK' ?></span></td>
              </tr>
            <?php endforeach; ?>
          </table>
        <?php endif; ?>

        <?php if ($capiTestResult !== null): ?>
          <div class="mono">
            <b>Meta CAPI HTTP <?= (int)$capiTestResult['code'] ?> (<?= (int)$capiTestResult['ms'] ?>ms)</b><br>
            <?= htmlspecialchars($capiTestResult['body'] ?: $capiTestResult['err']) ?>
          </div>
        <?php endif; ?>
      </div>

      <div class="card">
        <h2>Mapped Meta Ads Funnel Events</h2>
        <table class="tbl">
          <tr><td>Landing Visit</td><td><span class="badge ok">PageView</span></td></tr>
          <tr><td>APK Download Click</td><td><span class="badge ok"><?= htmlspecialchars($dlEvent) ?> + APKDownload</span></td></tr>
          <tr><td>50% Scroll</td><td><span class="badge ok">ViewContent</span></td></tr>
          <tr><td>Telegram Click</td><td><span class="badge ok">Contact</span></td></tr>
          <tr><td>In-App WinGo &amp; Deposit</td><td><span class="badge ok">/gbgm/t Server Funnel</span></td></tr>
        </table>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""

HEALTH_PHP = r"""<?php
$HACK_SLUG  = 'gbgm-wingo';
$ADMIN_BASE = '/gbgm-admin';
$PANEL_NAME = 'GBGM WinGo';
require_once __DIR__ . '/../../app/admin/auth.php';
require_once __DIR__ . '/../../lib/track.php';
$me = require_admin();

function probe_http(string $url, int $timeout = 6): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_USERAGENT      => 'Mozilla/5.0 (compatible; OPDevHealth/1.0)',
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $t0 = microtime(true);
    $body = curl_exec($ch);
    $ms = (int)round((microtime(true) - $t0) * 1000);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    return ['code' => $code, 'ms' => $ms, 'body' => (string)$body, 'err' => $err];
}

// 1. Check Hack row & APK file
$stH = db()->prepare('SELECT * FROM hacks WHERE slug = ? LIMIT 1');
$stH->execute([$HACK_SLUG]);
$hack = $stH->fetch() ?: [];
$ota = json_decode((string)($hack['ota_json'] ?? ''), true);
if (!is_array($ota)) $ota = [];

$apkName = basename((string)($hack['apk_file'] ?? ''));
$apkPath = APK_DIR . '/' . $apkName;
$apkExists = $apkName !== '' && is_file($apkPath);
$apkMb = $apkExists ? number_format(filesize($apkPath) / 1048576, 2) . ' MB (' . number_format(filesize($apkPath)) . ' B)' : 'Missing';

// 2. Probe Live GBGM + OPDeveloper endpoints + WinGo /ctl/predict
$epHome    = probe_http('https://gbgm.live/');
$epLogin   = probe_http('https://gbgm.live/login');
$epWingo   = probe_http('https://gbgm.live/games/wingo');
$epPredict = probe_http('https://gbgm.live/ctl/predict?token=35265e00288b9721aaa57c3d668bd691');
$epLanding = probe_http('https://opdeveloper.sbs/gbgm?_hc=' . time());

$predJson = json_decode($epPredict['body'], true);
$predOk = is_array($predJson) && !empty($predJson['ok']) && !empty($predJson['list']);
$predList = $predOk ? $predJson['list'] : [];
$predEngine = (string)($predJson['engine'] ?? 'unknown');

$landingHtml = $epLanding['body'];
$hasPixel = strpos($landingHtml, 'fbevents.js') !== false;
$hasAppJs = strpos($landingHtml, '/assets/app.js') !== false;
$fbId = trim((string)($hack['fb_pixel_id'] ?? ''));

// 3. Probe GBGM live DB
$gbgmUsers = 0; $gbgmUsersToday = 0; $gbgmDepositsToday = 0; $gbgmDbOk = false;
try {
    $gpdo = new PDO(
        'mysql:host=127.0.0.1;dbname=gbgm;charset=utf8mb4',
        'gbgm',
        'gQuV2OhHZqeYfPFCD8y3kjIm',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
    );
    $gbgmUsers = (int)$gpdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
    $gbgmUsersToday = (int)$gpdo->query("SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL 24 HOUR")->fetchColumn();
    $gbgmDepositsToday = (int)$gpdo->query("SELECT COUNT(*) FROM pay_orders WHERE kind='payin' AND status='paid' AND created_at >= NOW() - INTERVAL 24 HOUR")->fetchColumn();
    $gbgmDbOk = true;
} catch (Throwable $e) {
    $gbgmDbErr = $e->getMessage();
}

// 4. In-app + landing telemetry verification from hacks_track
$evCounts = [];
$stEv = db()->prepare("SELECT event, COUNT(*) AS total, SUM(CASE WHEN ts >= NOW() - INTERVAL 24 HOUR THEN 1 ELSE 0 END) AS last24, MAX(ts) AS last_seen FROM events WHERE app_hack = ? GROUP BY event");
$stEv->execute([$HACK_SLUG]);
foreach ($stEv->fetchAll() as $r) {
    $evCounts[$r['event']] = $r;
}

$stRec = db()->prepare("SELECT e.ts, e.event, e.ip, e.vid, e.meta, v.country, v.device, v.os
  FROM events e LEFT JOIN visitors v ON v.vid = e.vid
  WHERE e.app_hack = ? ORDER BY e.id DESC LIMIT 25");
$stRec->execute([$HACK_SLUG]);
$recentEvents = $stRec->fetchAll();

$overallOk = ($epHome['code'] === 200) && ($epPredict['code'] === 200) && $predOk && ($epLanding['code'] === 200) && $apkExists && $gbgmDbOk;
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Hack Working Check &mdash; GBGM WinGo</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#080406;color:#f5ecef;padding:18px}
.wrap{max-width:1120px;margin:0 auto}
.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:20px;padding-bottom:14px;border-bottom:1px solid rgba(255,36,64,.24)}
.top h1{font-size:20px;font-weight:900}
.top h1 span{color:#00ff88}
.links{display:flex;gap:8px;flex-wrap:wrap}
.links a{padding:7px 12px;border-radius:8px;background:#1a0a0f;border:1px solid rgba(255,36,64,.35);color:#ffd5dc;text-decoration:none;font-size:12.5px;font-weight:700}
.links a.act{background:#00ff88;color:#02160a;border-color:#8dffbe}
.links a.out{border-color:rgba(255,255,255,.18);color:#c9a6ad}
.banner{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:14px 16px;border-radius:12px;margin-bottom:18px;border:1px solid rgba(0,255,136,.45);background:linear-gradient(90deg,rgba(0,255,136,.12),rgba(0,255,136,.03))}
.banner.warn{border-color:rgba(255,50,75,.55);background:rgba(255,36,64,.12)}
.banner b{font-size:15px}
.recheck{padding:9px 16px;border-radius:9px;background:#00ff88;color:#02160a;font-weight:900;font-size:13px;text-decoration:none}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:20px}
.card{background:#11060a;border:1px solid rgba(255,36,64,.25);border-radius:14px;padding:16px}
.card h2{font-size:14.5px;font-weight:900;margin-bottom:10px;color:#fff;display:flex;align-items:center;justify-content:space-between}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th,td{padding:8px 8px;border-bottom:1px solid rgba(255,255,255,.07);text-align:left}
th{color:#c99da5;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:800}
.ok{background:rgba(0,255,136,.15);color:#7effba;border:1px solid rgba(0,255,136,.4)}
.bad{background:rgba(255,36,64,.15);color:#ff9aa8;border:1px solid rgba(255,36,64,.45)}
.num{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;font-weight:900;color:#fff;font-size:12px}
.tblwrap{background:#11060a;border:1px solid rgba(255,36,64,.25);border-radius:14px;overflow-x:auto;margin-bottom:18px;padding:14px}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <h1>GBGM WinGo &mdash; <span>Hack &amp; Game Live Check</span></h1>
    <?php include __DIR__ . '/_nav.php'; ?>
  </div>

  <div class="banner <?= $overallOk ? '' : 'warn' ?>">
    <div>
      <b><?= $overallOk ? '&#9989; ALL SYSTEMS WORKING PROPERLY (GBGM + WINGO ENGINE + APK + TRACKING)' : '&#9888; ONE OR MORE CHECKS NEED ATTENTION' ?></b>
      <div style="font-size:12px;color:#cbd5e1;margin-top:3px">Checked live at <?= date('Y-m-d H:i:s') ?> IST &middot; Engine: <?= htmlspecialchars($predEngine) ?> &middot; APK: <?= htmlspecialchars($apkName) ?></div>
    </div>
    <a class="recheck" href="/gbgm-admin/health?t=<?= time() ?>">&#8635; Re-Run Live Check</a>
  </div>

  <div class="grid">
    <div class="card">
      <h2>GBGM Game &amp; Landing Endpoints</h2>
      <table>
        <tr><td>GBGM Main Site (/)</td><td><?= $epHome['ms'] ?>ms</td><td><span class="badge <?= $epHome['code']===200?'ok':'bad' ?>">HTTP <?= $epHome['code'] ?></span></td></tr>
        <tr><td>GBGM Login (/login)</td><td><?= $epLogin['ms'] ?>ms</td><td><span class="badge <?= $epLogin['code']===200?'ok':'bad' ?>">HTTP <?= $epLogin['code'] ?></span></td></tr>
        <tr><td>GBGM WinGo (/games/wingo)</td><td><?= $epWingo['ms'] ?>ms</td><td><span class="badge <?= $epWingo['code']===200?'ok':'bad' ?>">HTTP <?= $epWingo['code'] ?></span></td></tr>
        <tr><td>WinGo Predict API (/ctl/predict)</td><td><?= $epPredict['ms'] ?>ms</td><td><span class="badge <?= ($epPredict['code']===200 && $predOk)?'ok':'bad' ?>"><?= $predOk ? 'SYNCED' : 'ERROR' ?></span></td></tr>
        <tr><td>Landing Page (/gbgm)</td><td><?= $epLanding['ms'] ?>ms</td><td><span class="badge <?= $epLanding['code']===200?'ok':'bad' ?>">HTTP <?= $epLanding['code'] ?></span></td></tr>
      </table>
    </div>

    <div class="card">
      <h2>APK Build, Pixel &amp; DB Health</h2>
      <table>
        <tr><td>APK Binary (v<?= htmlspecialchars((string)($hack['app_version_name'] ?? '23.0')) ?> / <?= (int)($hack['app_version_code'] ?? 230) ?>)</td><td><small><?= htmlspecialchars($apkMb) ?></small></td><td><span class="badge <?= $apkExists?'ok':'bad' ?>"><?= $apkExists?'READY':'MISSING' ?></span></td></tr>
        <tr><td>Min Deposit VIP Gate</td><td>&#8377;<?= (int)($hack['min_deposit'] ?? 1500) ?></td><td><span class="badge ok">ACTIVE</span></td></tr>
        <tr><td>Landing Funnel Script (app.js)</td><td>/gbgm/t</td><td><span class="badge <?= $hasAppJs?'ok':'bad' ?>"><?= $hasAppJs?'LINKED':'MISSING' ?></span></td></tr>
        <tr><td>Meta Pixel Status</td><td><?= $fbId ? htmlspecialchars($fbId) : 'Not set' ?></td><td><span class="badge <?= $hasPixel?'ok':'bad' ?>"><?= $hasPixel?'LIVE':'OFF' ?></span></td></tr>
        <tr><td>GBGM DB (Users / 24h Paid)</td><td><?= $gbgmUsers ?> total (<?= $gbgmUsersToday ?> new / <?= $gbgmDepositsToday ?> paid)</td><td><span class="badge <?= $gbgmDbOk?'ok':'bad' ?>"><?= $gbgmDbOk?'CONNECTED':'ERR' ?></span></td></tr>
      </table>
    </div>
  </div>

  <div class="tblwrap">
    <h2 style="font-size:15px;margin-bottom:10px">Live WinGo Prediction Feed (All 4 Modes &mdash; Synced to GBGM)</h2>
    <table>
      <tr><th>Mode</th><th>Live Period</th><th>Number</th><th>Big / Small</th><th>Color</th><th>Seconds Left</th><th>Status</th></tr>
      <?php
        $modeNames = ['30S', '1M', '3M', '5M'];
        foreach ($predList as $row):
          $mIdx = (int)($row['mode'] ?? 0);
          $num = (int)($row['n'] ?? 0);
          $col = strtoupper((string)($row['color'] ?? ''));
          $bgCol = ($num === 0 || $num === 5) ? '#8b5cf6' : (($num % 2) ? '#00b35c' : '#e11d48');
          $rem = max(0, (int)($row['ends_at'] ?? 0) - (int)($predJson['server_now'] ?? time()));
      ?>
      <tr>
        <td><b><?= $modeNames[$mIdx] ?? $mIdx ?></b></td>
        <td>#<?= htmlspecialchars((string)($row['period'] ?? '')) ?></td>
        <td><span class="num" style="background:<?= $bgCol ?>"><?= $num ?></span></td>
        <td><b><?= htmlspecialchars((string)($row['bigSmall'] ?? '')) ?></b></td>
        <td><?= htmlspecialchars($col) ?></td>
        <td><?= $rem ?>s left</td>
        <td><span class="badge ok">LIVE SYNC</span></td>
      </tr>
      <?php endforeach; ?>
      <?php if (!$predList): ?>
      <tr><td colspan="7" style="color:#ff9aa8">Unable to fetch live WinGo predictions right now! Check gbgm-ctl service.</td></tr>
      <?php endif; ?>
    </table>
  </div>

  <div class="grid">
    <div class="card">
      <h2>In-App Hack &amp; Audio Signals Proof</h2>
      <table>
        <tr><th>Signal / Funnel Step</th><th>24h</th><th>Total</th><th>Last Seen</th></tr>
        <?php
          $funnel = [
            'visit'          => 'Landing Page Visit',
            'download_click' => 'APK Download Click',
            'app_open'       => 'APK App Opened',
            'audio_login'    => 'Register/Login Audio',
            'register_done'  => 'GBGM Registration Done',
            'audio_home'     => 'Lobby VIP Audio',
            'predict_used'   => 'WinGo Signal Executed',
            'gate_blocked'   => '6 Free Demo Finished (Lock)',
            'audio_deposit'  => '₹1500 Lock Audio',
            'deposit_view'   => '₹1500 Deposit Clicked',
            'deposit_done'   => '₹1500 Deposit Verified',
            'telegram_click' => 'Telegram Click',
          ];
          foreach ($funnel as $evKey => $evLabel):
            $r = $evCounts[$evKey] ?? null;
        ?>
        <tr>
          <td><b><?= htmlspecialchars($evLabel) ?></b><br><small style="color:#9e777f"><?= htmlspecialchars($evKey) ?></small></td>
          <td><?= $r ? (int)$r['last24'] : 0 ?></td>
          <td><?= $r ? (int)$r['total'] : 0 ?></td>
          <td><small style="color:#b88f97"><?= $r ? htmlspecialchars((string)$r['last_seen']) : '—' ?></small></td>
        </tr>
        <?php endforeach; ?>
      </table>
    </div>

    <div class="card">
      <h2>Latest 25 Live App &amp; Web Events</h2>
      <table>
        <tr><th>Time</th><th>Event</th><th>Details</th></tr>
        <?php foreach ($recentEvents as $ev): ?>
        <tr>
          <td><small><?= htmlspecialchars(substr((string)$ev['ts'], 5)) ?></small></td>
          <td><span class="badge ok"><?= htmlspecialchars((string)$ev['event']) ?></span></td>
          <td><small style="color:#d6b2b8"><?= htmlspecialchars((string)($ev['country'] ?: '?')) ?> &middot; <?= htmlspecialchars((string)($ev['meta'] ?? '')) ?></small></td>
        </tr>
        <?php endforeach; ?>
      </table>
    </div>
  </div>
</div>
</body>
</html>
"""

CAPI_PHP = r"""<?php
require_once __DIR__ . '/../../lib/track.php';
header('Content-Type: application/json');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') { http_response_code(405); exit('{"ok":false}'); }

$hack = get_hack('gbgm-wingo');
if (!$hack) { http_response_code(404); exit('{"ok":false}'); }

$ota = json_decode((string)($hack['ota_json'] ?? ''), true);
if (!is_array($ota)) $ota = [];

$fbId = trim((string)($hack['fb_pixel_id'] ?? ''));
$tok  = trim((string)($ota['fb_capi_token'] ?? ''));
if ($fbId === '' || $tok === '') {
    echo json_encode(['ok' => true, 'capi' => 'disabled']);
    exit;
}

$in = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($in)) $in = [];

$allowed = ['Lead', 'CompleteRegistration', 'Purchase', 'InitiateCheckout', 'SubmitApplication', 'Contact', 'APKDownload'];
$evName = (string)($in['event_name'] ?? ($ota['fb_dl_event'] ?? 'Lead'));
if (!in_array($evName, $allowed, true)) $evName = 'Lead';

$evId = preg_replace('/[^A-Za-z0-9_\-]/', '', (string)($in['event_id'] ?? ('dl_' . bin2hex(random_bytes(8)))));
$val  = (int)($in['value'] ?? ($ota['fb_dl_value'] ?? 1));

$userData = [
    'client_ip_address' => client_ip(),
    'client_user_agent' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 500),
];
if (!empty($_COOKIE['_fbp'])) $userData['fbp'] = (string)$_COOKIE['_fbp'];
if (!empty($_COOKIE['_fbc'])) $userData['fbc'] = (string)$_COOKIE['_fbc'];

$payload = [
    'data' => [[
        'event_name'       => $evName,
        'event_time'       => time(),
        'event_id'         => $evId,
        'action_source'    => 'website',
        'event_source_url' => 'https://opdeveloper.sbs/gbgm',
        'user_data'        => $userData,
        'custom_data'      => [
            'content_name'     => 'gbgm-wingo',
            'content_category' => 'apk_download',
            'currency'         => 'INR',
            'value'            => $val,
        ],
    ]],
];
if (!empty($ota['fb_test_code'])) $payload['test_event_code'] = (string)$ota['fb_test_code'];

$ch = curl_init("https://graph.facebook.com/v19.0/{$fbId}/events?access_token=" . rawurlencode($tok));
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_SLASHES),
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    CURLOPT_TIMEOUT        => 2,
    CURLOPT_CONNECTTIMEOUT => 2,
]);
$res = curl_exec($ch);
$code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
echo json_encode(['ok' => $code >= 200 && $code < 300, 'code' => $code]);
"""

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(SSH_HOST, 22, SSH_USER, SSH_PASS, timeout=20)
sftp = ssh.open_sftp()

# 1. Write _nav.php, pixels.php, health.php under /www/wwwroot/hacks/web/gbgm-admin/, and capi.php under /www/wwwroot/hacks/web/gbgm/
with sftp.open("/www/wwwroot/hacks/web/gbgm-admin/_nav.php", "w") as f:
    f.write(NAV_PHP)
with sftp.open("/www/wwwroot/hacks/web/gbgm-admin/pixels.php", "w") as f:
    f.write(PIXELS_PHP)
with sftp.open("/www/wwwroot/hacks/web/gbgm-admin/health.php", "w") as f:
    f.write(HEALTH_PHP)
with sftp.open("/www/wwwroot/hacks/web/gbgm/capi.php", "w") as f:
    f.write(CAPI_PHP)

# 2. Update payments.php and telegram.php to use shared _nav.php cleanly
for pfile in ["/www/wwwroot/hacks/web/gbgm-admin/payments.php", "/www/wwwroot/hacks/web/gbgm-admin/telegram.php"]:
    with sftp.open(pfile, "r") as f:
        src = f.read().decode("utf-8")
    import re
    src2 = re.sub(r'<div class="links">.*?</div>', '<?php include __DIR__ . "/_nav.php"; ?>', src, count=1, flags=re.S)
    if ".links a.act" not in src2:
        src2 = src2.replace(".links a{", ".links a.act{background:#00ff88;color:#02160a;border-color:#8dffbe}\n.links a{")
    with sftp.open(pfile, "w") as f:
        f.write(src2)

# 3. Preserve existing ota_json keys in /www/wwwroot/hacks/app/admin/settings.php so saving general OTA never wipes CAPI/Pixel config
with sftp.open("/www/wwwroot/hacks/app/admin/settings.php", "r") as f:
    set_src = f.read().decode("utf-8")
if "array_merge($ota, [" not in set_src and "$newOta = [" in set_src:
    set_src = set_src.replace("$newOta = [", "$newOta = array_merge($ota, [", 1)
    with sftp.open("/www/wwwroot/hacks/app/admin/settings.php", "w") as f:
        f.write(set_src)
    print("Preserved ota_json merge in app/admin/settings.php")

# 4. Update dashboard.php nav links for /gbgm-admin only
with sftp.open("/www/wwwroot/hacks/app/admin/dashboard.php", "r") as f:
    dash = f.read().decode("utf-8")
old_gbgm_nav = """<?php if ($B === '/gbgm-admin'): ?><a class="navlink" href="/gbgm-admin/payments">Payments</a><a class="navlink" href="/gbgm-admin/telegram">Telegram</a><?php endif; ?>"""
new_gbgm_nav = """<?php if ($B === '/gbgm-admin'): ?><a class="navlink" href="/gbgm-admin/pixels">Meta Pixels</a><a class="navlink" href="/gbgm-admin/health">Hack Check</a><a class="navlink" href="/gbgm-admin/payments">Payments</a><a class="navlink" href="/gbgm-admin/telegram">Telegram</a><?php endif; ?>"""
if "/gbgm-admin/pixels" not in dash and old_gbgm_nav in dash:
    dash = dash.replace(old_gbgm_nav, new_gbgm_nav, 1)
    with sftp.open("/www/wwwroot/hacks/app/admin/dashboard.php", "w") as f:
        f.write(dash)
    print("Added Meta Pixels + Hack Check links to dashboard.php for /gbgm-admin")

# 5. Update pixel.php to accept optional $fbEventId deduplication cleanly
with sftp.open("/www/wwwroot/hacks/app/landing/pixel.php", "r") as f:
    px = f.read().decode("utf-8")
if "$fbEventId" not in px and "fbq('track', 'PageView');" in px:
    px = px.replace(
        "fbq('track', 'PageView');",
        "<?php if (!empty($fbEventId)): ?>fbq('track', 'PageView', {}, { eventID: <?= json_encode((string)$fbEventId) ?> });<?php else: ?>fbq('track', 'PageView');<?php endif; ?>"
    )
    with sftp.open("/www/wwwroot/hacks/app/landing/pixel.php", "w") as f:
        f.write(px)
    print("Added optional PageView eventID deduplication in pixel.php")

# 6. Update /www/wwwroot/hacks/web/gbgm/index.php to fire PageView CAPI (if token set) + custom Meta dl_event + CAPI beacon on download click
with sftp.open("/www/wwwroot/hacks/web/gbgm/index.php", "r") as f:
    gidx = f.read().decode("utf-8")

if "capi.php" not in gidx:
    php_inject = r"""$tgUrl = trim((string)($hack['telegram_url'] ?? 'https://t.me/+UlLweJVx2Co3ZTc1'));
$otaCfg = json_decode((string)($hack['ota_json'] ?? ''), true);
if (!is_array($otaCfg)) $otaCfg = [];
$fbDlEvent = (string)($otaCfg['fb_dl_event'] ?? 'Lead');
$fbDlVal   = (int)($otaCfg['fb_dl_value'] ?? 1);
$fbPrimary = trim((string)($hack['fb_pixel_id'] ?? $otaCfg['fb_pixel_id_2'] ?? ''));
$fbEventId = 'pv_' . substr($vid, 0, 16) . '_' . time();
if (trim((string)($hack['fb_pixel_id'] ?? '')) !== '' && !empty($otaCfg['fb_capi_token']) && function_exists('curl_init')) {
    $capiUser = ['client_ip_address' => client_ip(), 'client_user_agent' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 500)];
    if (!empty($_COOKIE['_fbp'])) $capiUser['fbp'] = (string)$_COOKIE['_fbp'];
    if (!empty($_COOKIE['_fbc'])) $capiUser['fbc'] = (string)$_COOKIE['_fbc'];
    $capiBody = ['data' => [['event_name' => 'PageView', 'event_time' => time(), 'event_id' => $fbEventId, 'action_source' => 'website', 'event_source_url' => 'https://opdeveloper.sbs/gbgm', 'user_data' => $capiUser]]];
    if (!empty($otaCfg['fb_test_code'])) $capiBody['test_event_code'] = (string)$otaCfg['fb_test_code'];
    $ch = curl_init("https://graph.facebook.com/v19.0/" . rawurlencode((string)$hack['fb_pixel_id']) . "/events?access_token=" . rawurlencode((string)$otaCfg['fb_capi_token']));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($capiBody, JSON_UNESCAPED_SLASHES), CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_TIMEOUT => 1, CURLOPT_CONNECTTIMEOUT => 1]);
    @curl_exec($ch); @curl_close($ch);
}
?>"""
    gidx = gidx.replace("$tgUrl = trim((string)($hack['telegram_url'] ?? 'https://t.me/+UlLweJVx2Co3ZTc1'));\n?>", php_inject, 1)
    gidx = gidx.replace(
        'data-fbp="<?= htmlspecialchars(trim((string)($hack[\'fb_pixel_id\'] ?? \'\'))) ?>"',
        'data-fbp="<?= htmlspecialchars($fbPrimary) ?>"'
    )
    dl_script = r"""<script src="/assets/app.js?v=7" defer></script>
<script>
document.querySelectorAll('.js-dl').forEach(function(el){
  el.addEventListener('click', function(){
    var ev = <?= json_encode($fbDlEvent) ?>;
    var val = <?= (int)$fbDlVal ?>;
    var eid = 'dl_' + Date.now() + '_' + Math.random().toString(16).slice(2,8);
    try {
      if (window.fbq && ev && ev !== 'Lead') {
        fbq('track', ev, { content_name: 'gbgm-wingo', content_category: 'apk_download', currency: 'INR', value: val }, { eventID: eid });
      }
    } catch(e) {}
    try {
      if (navigator.sendBeacon) navigator.sendBeacon('/gbgm/capi', JSON.stringify({ event_name: ev, value: val, event_id: eid }));
      else fetch('/gbgm/capi', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ event_name: ev, value: val, event_id: eid }), keepalive: true });
    } catch(e) {}
  });
});
</script>"""
    gidx = gidx.replace('<script src="/assets/app.js?v=7" defer></script>', dl_script, 1)
    with sftp.open("/www/wwwroot/hacks/web/gbgm/index.php", "w") as f:
        f.write(gidx)
    print("Updated /www/wwwroot/hacks/web/gbgm/index.php with CAPI + custom Meta conversion events.")

sftp.close()

_, out, err = ssh.exec_command(
    "chown www:www /www/wwwroot/hacks/web/gbgm-admin/*.php /www/wwwroot/hacks/web/gbgm/*.php /www/wwwroot/hacks/app/admin/dashboard.php /www/wwwroot/hacks/app/admin/settings.php /www/wwwroot/hacks/app/landing/pixel.php && "
    "chmod 644 /www/wwwroot/hacks/web/gbgm-admin/*.php /www/wwwroot/hacks/web/gbgm/*.php && "
    "php -l /www/wwwroot/hacks/web/gbgm-admin/pixels.php && php -l /www/wwwroot/hacks/web/gbgm-admin/health.php && php -l /www/wwwroot/hacks/web/gbgm/capi.php && php -l /www/wwwroot/hacks/web/gbgm/index.php && php -l /www/wwwroot/hacks/app/landing/pixel.php && php -l /www/wwwroot/hacks/app/admin/settings.php && php -l /www/wwwroot/hacks/app/admin/dashboard.php"
)
print(out.read().decode("utf-8", "ignore"))
e = err.read().decode("utf-8", "ignore")
if e: print("ERR:", e)
ssh.close()
