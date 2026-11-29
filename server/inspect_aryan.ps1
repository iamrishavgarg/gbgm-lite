$o = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\aryan-panel-decomp"
Write-Output "=== config.json ==="
Get-Content "$o\assets\config.json" -Raw
Write-Output "=== URLs ==="
$urls = Select-String -Path "$o\**\*" -Pattern 'https?://[^\s"'']+' -AllMatches -ErrorAction SilentlyContinue | ForEach-Object { $_.Matches.Value } | Sort-Object -Unique
$urls | Select-Object -First 50
Write-Output "=== firebase refs ==="
Select-String -Path "$o\**\*" -Pattern 'firebaseio|databaseURL|googleapis|apiKey|projectId' -ErrorAction SilentlyContinue | Select-Object -First 20 Path,LineNumber,Line
