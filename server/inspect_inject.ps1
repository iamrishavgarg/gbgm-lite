[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$p = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\appdebug2-decomp\assets\pb-inject.js"
$s = Get-Content $p -Raw -Encoding UTF8
Write-Output "LENGTH: $($s.Length)"
Write-Output "=== function names ==="
[regex]::Matches($s, 'function\s+([A-Za-z_$][\w$]*)\s*\(') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
Write-Output "=== URLs ==="
[regex]::Matches($s, 'https?://[^\s"''<>`]+') | ForEach-Object { $_.Value } | Sort-Object -Unique
Write-Output "=== key tokens ==="
foreach($t in @('demo','DEMO','live','LIVE','2000','300','deposit','DEP','unlock','UNLOCK','firebase','numbers','speak','voice','banner','logo','audio','admin','predict','engine','random','switch')){
  $n = ([regex]::Matches($s, [regex]::Escape($t), 'IgnoreCase')).Count
  if($n -gt 0){ "$t : $n" }
}
