$o = "C:\Users\RISHAV GARG\AppData\Local\Temp\opencode\aryan-panel-decomp"
Write-Output "=== domain strings ==="
Select-String -Path "$o\**\*" -Pattern 'gbgm|pakvip|aryan|yadav|m16|webview|loadUrl' -ErrorAction SilentlyContinue | Select-Object -First 30 Path,LineNumber,Line
Write-Output "=== resources strings.xml ==="
Get-ChildItem "$o\res\values*" -Filter "strings.xml" -ErrorAction SilentlyContinue | ForEach-Object { Write-Output "-- $($_.FullName)"; Get-Content $_.FullName -TotalCount 40 }
Write-Output "=== dex list ==="
Get-ChildItem "$o" -Filter "classes*.dex" | Select-Object Name,Length
