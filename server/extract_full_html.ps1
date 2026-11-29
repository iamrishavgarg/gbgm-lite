[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$p = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\appdebug2-decomp\assets\pb-inject.js"
$s = Get-Content $p -Raw -Encoding UTF8

function ExtractString($src, $varName) {
    $pat = "var\s+$varName\s*=\s*""((?:[^""\\]|\\.)*)"";"
    $m = [regex]::Match($src, $pat, [System.Text.RegularExpressions.RegexOptions]::Singleline)
    if($m.Success) {
        $raw = $m.Groups[1].Value
        # unescape
        $raw = $raw -replace '\\n', "`n"
        $raw = $raw -replace '\\t', "`t"
        $raw = $raw -replace '\\"', '"'
        $raw = $raw -replace '\\\\u003c', '<'
        $raw = $raw -replace '\\\\u003e', '>'
        $raw = $raw -replace '\\u003c', '<'
        $raw = $raw -replace '\\u003e', '>'
        $raw = $raw -replace '\\\\u0027', "'"
        $raw = $raw -replace '\\u0027', "'"
        $raw = $raw -replace '\\\\', '\'
        return $raw
    }
    return $null
}

$open = ExtractString $s 'OVERLAY_OPEN_HTML'
$lock = ExtractString $s 'OVERLAY_LOCK_HTML'
$popup = ExtractString $s 'POPUP_HTML'

$base = "C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite\design"

if($open) { [IO.File]::WriteAllText("$base\overlay-open-new.html", $open, [Text.Encoding]::UTF8); "OPEN: $($open.Length) chars" }
else { "OPEN: not found" }
if($lock) { [IO.File]::WriteAllText("$base\overlay-lock-new.html", $lock, [Text.Encoding]::UTF8); "LOCK: $($lock.Length) chars" }
else { "LOCK: not found" }
if($popup) { [IO.File]::WriteAllText("$base\popup-new.html", $popup, [Text.Encoding]::UTF8); "POPUP: $($popup.Length) chars" }
else { "POPUP: not found" }
