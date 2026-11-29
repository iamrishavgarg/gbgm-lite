[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$p = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\appdebug2-decomp\assets\pb-inject.js"
$s = Get-Content $p -Raw -Encoding UTF8

# Find OVERLAY_OPEN_HTML, OVERLAY_LOCK_HTML, POPUP_HTML assignments
foreach($var in @('OVERLAY_OPEN_HTML','OVERLAY_LOCK_HTML','POPUP_HTML')){
  $m = [regex]::Match($s, "var\s+$var\s*=\s*""(.*?)"";\s*$", [System.Text.RegularExpressions.RegexOptions]::Multiline)
  if(!$m.Success){
    $m = [regex]::Match($s, "var\s+$var\s*=\s*['""](.+?)['""];\s*\n", [System.Text.RegularExpressions.RegexOptions]::Singleline)
  }
  if(!$m.Success){
    # try to find it differently - search for the assignment and grab a chunk
    $idx = $s.IndexOf("var $var")
    if($idx -ge 0){
      Write-Output "===== $var @ $idx ====="
      $chunk = $s.Substring($idx, [Math]::Min(500, $s.Length - $idx))
      Write-Output $chunk
    } else {
      Write-Output "===== $var NOT FOUND ====="
    }
  } else {
    Write-Output "===== $var (regex match) ====="
    Write-Output $m.Groups[1].Value.Substring(0, [Math]::Min(300, $m.Groups[1].Value.Length))
  }
}

# Also show the VOICES object and demo/state logic
$idx = $s.IndexOf("var VOICES")
if($idx -ge 0){
  Write-Output "`n===== VOICES ====="
  Write-Output $s.Substring($idx, [Math]::Min(600, $s.Length - $idx))
}

# demo state logic
foreach($t in @('DEMO','demoCount','demoLeft','freeDemo','depositDone','autoSwitch')){
  $i = $s.IndexOf($t)
  if($i -ge 0){
    Write-Output "`n===== context: $t @ $i ====="
    Write-Output $s.Substring([Math]::Max(0,$i-100), [Math]::Min(400, $s.Length - [Math]::Max(0,$i-100)))
  }
}
