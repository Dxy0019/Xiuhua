# Xiuhua Restaurant - V12 mobile two-column menu repair.
# Run at C:\restaurant\xiuhua after extracting this script into that folder.
# Backs up the two files it modifies, then appends a small CSS override
# and changes the stylesheet cache version in front/index.jsp.
$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
$cssFile = Join-Path $project 'src\main\webapp\front\assets\site-v4.css'
$indexFile = Join-Path $project 'src\main\webapp\front\index.jsp'

if (!(Test-Path -LiteralPath $cssFile)) { throw "Missing CSS file: $cssFile" }
if (!(Test-Path -LiteralPath $indexFile)) { throw "Missing homepage: $indexFile" }

$encoding = New-Object System.Text.UTF8Encoding($false)
$css = [System.IO.File]::ReadAllText($cssFile, [System.Text.Encoding]::UTF8)
$html = [System.IO.File]::ReadAllText($indexFile, [System.Text.Encoding]::UTF8)
if ($css -notmatch '\.dish-grid' -or $html -notmatch 'id="menuList"') {
    throw 'Unexpected homepage structure: the menu selectors were not found. No files changed.'
}

$version = '20261103-v12'
$rx = [regex]::new('(?i)(href\s*=\s*["''][^"'']*?site-v4\.css)(?:\?[^"'']*)?(["''])')
if (!$rx.IsMatch($html)) {
    throw 'Cannot find the site-v4.css link in front/index.jsp. No files changed.'
}

$backupDir = Join-Path $project ('.xiuhua-backups\mobile-two-columns-v12-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
Copy-Item -LiteralPath $cssFile -Destination (Join-Path $backupDir 'site-v4.css')
Copy-Item -LiteralPath $indexFile -Destination (Join-Path $backupDir 'index.jsp')

$marker = '/* XIUHUA_MOBILE_2COL_V12 */'
if (!$css.Contains($marker)) {
    $override = @'

/* XIUHUA_MOBILE_2COL_V12 */
/* Keep the existing desktop layout and force the menu into two compact columns on phones. */
@media screen and (max-width: 600px) {
  #menu .dish-grid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 14px 10px !important;
    align-items: stretch;
  }
  #menu .dish-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    width: 100%;
    max-width: none;
    margin: 0;
    padding: 7px;
    border-radius: 12px;
  }
  #menu .dish-photo {
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 9px;
  }
  #menu .dish-body { min-width: 0; padding: 9px 3px 3px; }
  #menu .dish-title-row { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
  #menu .dish-name { margin: 0; font-size: 14px; line-height: 1.35; overflow-wrap: anywhere; }
  #menu .dish-price { font-size: 13px; line-height: 1.35; white-space: nowrap; }
  #menu .dish-description { display: none; }
  #menu .dish-actions {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    margin-top: auto;
    padding-top: 8px;
  }
  #menu .dish-actions .dish-detail { display: none; }
  #menu .dish-actions .cart-control { width: 100%; min-width: 0; }
  #menu .dish-actions .dish-add {
    width: 100%; min-width: 0; min-height: 42px;
    padding: 7px 3px; border-radius: 9px;
    display: flex; align-items: center; justify-content: center;
    gap: 4px; white-space: normal;
  }
  #menu .dish-actions .action-label {
    min-width: 0; font-size: 10px; line-height: 1.2;
    text-align: center;
  }
  #menu .dish-actions .action-ru { font-size: 9px; line-height: 1.1; }
  #menu .dish-actions .cart-quantity-controls { width: 100%; padding: 2px; gap: 2px; }
  #menu .dish-actions .cart-qty-btn { width: 30px; min-width: 30px; }
}
@media screen and (max-width: 360px) {
  #menu .dish-grid { gap: 10px 7px !important; }
  #menu .dish-card { padding: 5px; }
  #menu .dish-name { font-size: 13px; }
  #menu .dish-price { font-size: 12px; }
}
'@
    [System.IO.File]::WriteAllText($cssFile, ($css.TrimEnd() + $override + "`r`n"), $encoding)
}

$newHtml = $rx.Replace($html, ('${1}?v=' + $version + '${2}'), 1)
if ($newHtml -ne $html) {
    [System.IO.File]::WriteAllText($indexFile, $newHtml, $encoding)
}
Write-Host 'SUCCESS: V12 mobile two-column menu CSS is installed.' -ForegroundColor Green
Write-Host "BACKUP: $backupDir"
Write-Host "CSS:    $cssFile"
Write-Host "CACHE:  $version"
Write-Host 'NEXT: docker compose build web; docker compose up -d --no-deps web'
