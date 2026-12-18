# Safe, idempotent installer: only adds a stylesheet link to the current front/index.jsp.
$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
$index = Join-Path $project 'src\main\webapp\front\index.jsp'
$css = Join-Path $project 'src\main\webapp\front\assets\xiuhua-mobile-grid.css'
if (!(Test-Path $index)) { throw "找不到首页文件: $index" }
if (!(Test-Path $css)) { throw "找不到新样式文件: $css" }
$doc = [System.IO.File]::ReadAllText($index, [System.Text.Encoding]::UTF8)
if ($doc -match 'xiuhua-mobile-grid\.css') {
  Write-Host '手机双列菜单样式已存在，无需重复添加。' -ForegroundColor Green
  exit 0
}
$head = [regex]::Match($doc, '</head>', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
if (!$head.Success) { throw 'index.jsp 未找到 </head>，未修改文件。' }
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $project ('.xiuhua-backups\mobile-grid-' + $stamp)
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
Copy-Item -LiteralPath $index -Destination (Join-Path $backupDir 'index.jsp') -Force
$tag = '  <link rel="stylesheet" href="./assets/xiuhua-mobile-grid.css?v=20261103">' + "`r`n"
$doc = $doc.Insert($head.Index, $tag)
[System.IO.File]::WriteAllText($index, $doc, (New-Object System.Text.UTF8Encoding($false)))
Write-Host '已完成：手机端两列菜单（<=600px）；PC端不变。' -ForegroundColor Green
Write-Host "首页备份: $backupDir\index.jsp"
