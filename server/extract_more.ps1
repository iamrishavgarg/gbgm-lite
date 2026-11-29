[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$p = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\appdebug2-decomp\assets\pb-inject.js"
$s = Get-Content $p -Raw -Encoding UTF8
foreach($name in @('mountPanel','bindPanel','ensurePopup','showPopup','hidePopup','maybeHomeVoice','onUnlockClick','unlockBar','say','speak','pollWingo','readDom','periodFor','currentMi','saveNumber','onPhoneInput','checkPrefilled')){
  $m = [regex]::Match($s, 'function\s+' + [regex]::Escape($name) + '\s*\(')
  if($m.Success){
    $start = $m.Index
    $seg = $s.Substring($start, [Math]::Min(3200, $s.Length - $start))
    Write-Output "`n===== $name @ $start ====="
    Write-Output $seg
  }
}
Write-Output "`n===== DEMO / LIVE / 2000 contexts ====="
foreach($m in [regex]::Matches($s, '.{0,180}(demo|DEMO|2000|live|LIVE|random|switch).{0,180}')){
  Write-Output $m.Value
}
