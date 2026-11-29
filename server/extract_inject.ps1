[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$p = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\appdebug2-decomp\assets\pb-inject.js"
$s = Get-Content $p -Raw -Encoding UTF8
foreach($name in @('readLotsrv','decodePeriod','buildChains','feedPanel','mountPanel','bindPanel','reel','draw','frame','setPush','sync','onUnlockClick','lockBar','unlockBar','say','maybeHomeVoice','pollWingo')){
  $m = [regex]::Match($s, 'function\s+' + [regex]::Escape($name) + '\s*\(')
  if($m.Success){
    $start = $m.Index
    $seg = $s.Substring($start, [Math]::Min(2600, $s.Length - $start))
    Write-Output "`n===== $name @ $start ====="
    Write-Output $seg
  }
}
