param(
    [string]$ProjectDir = (Get-Location).Path
)

$ErrorActionPreference = 'Stop'
$patchDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$project = (Resolve-Path -LiteralPath $ProjectDir).Path
$composePath = Join-Path $project 'compose.yaml'
$dockerfilePath = Join-Path $project 'Dockerfile'
$sourceDockerfile = Join-Path $patchDir 'Dockerfile.v5'
$startupPath = Join-Path $project 'docker/xiuhua-start.sh'

if (!(Test-Path -LiteralPath $composePath -PathType Leaf)) { throw '没有找到 compose.yaml。请在原来的秀华餐厅项目文件夹中运行此脚本。' }
if (!(Test-Path -LiteralPath $dockerfilePath -PathType Leaf)) { throw '没有找到 Dockerfile。请检查项目路径。' }
if (!(Test-Path -LiteralPath $sourceDockerfile -PathType Leaf)) { throw '没有找到 Dockerfile.v5。请完整解压补丁包。' }
if (!(Test-Path -LiteralPath $startupPath -PathType Leaf)) { throw '没有找到 docker/xiuhua-start.sh。请完整解压补丁包。' }

$oldDockerfile = Get-Content -LiteralPath $dockerfilePath -Raw -Encoding UTF8
if ($oldDockerfile -notmatch 'tomcat:9\.0-jdk8-temurin') {
    throw '现有 Dockerfile 与 V4 版本不匹配。为避免覆盖你自己修改过的部署配置，已停止。请把 Dockerfile 和 compose.yaml 发给我。'
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dataDir = Join-Path $project 'data'
$uploadsDir = Join-Path $dataDir 'uploads'
$backupDir = Join-Path $dataDir ('backups/v5-' + $stamp)
New-Item -ItemType Directory -Force -Path $uploadsDir, $backupDir | Out-Null

Push-Location $project
try {
    Write-Host '[1/6] 检查 Docker Desktop...' -ForegroundColor Cyan
    & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop 没有运行。请先打开 Docker Desktop，等待引擎启动。' }

    Copy-Item -LiteralPath $composePath -Destination (Join-Path $backupDir 'compose.yaml.bak')
    Copy-Item -LiteralPath $dockerfilePath -Destination (Join-Path $backupDir 'Dockerfile.bak')

    Write-Host '[2/6] 备份当前容器里的菜品照片...' -ForegroundColor Cyan
    $alreadyV5 = $oldDockerfile.Contains('Xiuhua V5: durable legacy uploads')
    if (-not $alreadyV5) {
        # Docker Compose may return a valid container ID while PowerShell's
        # LASTEXITCODE is stale/non-zero after pipeline processing. Validate
        # the actual ID instead, with a fallback to the known Xiuhua container.
        $containerId = ''
        $candidates = @(& docker compose ps -a -q web)
        foreach ($candidate in $candidates) {
            $candidate = ([string]$candidate).Trim()
            if ($candidate -match '^[0-9a-f]{12,64}$') { $containerId = $candidate; break }
        }
        if ($containerId.Length -eq 0) {
            $candidates = @(& docker inspect --format '{{.Id}}' xiuhua-web-1)
            foreach ($candidate in $candidates) {
                $candidate = ([string]$candidate).Trim()
                if ($candidate -match '^[0-9a-f]{12,64}$') { $containerId = $candidate; break }
            }
        }
        if ($containerId.Length -eq 0) {
            throw '没有找到可备份的 web 容器。已停止升级，请不要删除容器。'
        }
        Write-Host ('找到 web 容器：' + $containerId.Substring(0,12)) -ForegroundColor Green
        if ($containerId.Length -gt 0) {
            $oldUploads = Join-Path $backupDir 'old-container-uploads'
            New-Item -ItemType Directory -Force -Path $oldUploads | Out-Null
            & docker cp "${containerId}:/usr/local/tomcat/webapps/jspmh50w9/upload/." $oldUploads
            if ($LASTEXITCODE -ne 0) {
                throw '旧容器照片备份失败！为防止丢失数据，已停止升级。请把报错截图发给我。'
            }
            $copied = 0
            Get-ChildItem -LiteralPath $oldUploads -File -Recurse | ForEach-Object {
                $relative = $_.FullName.Substring($oldUploads.Length).TrimStart('\', '/')
                $dest = Join-Path $uploadsDir $relative
                $parent = Split-Path -Parent $dest
                if (!(Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
                if (!(Test-Path -LiteralPath $dest)) {
                    Copy-Item -LiteralPath $_.FullName -Destination $dest
                    $copied++
                }
            }
            Write-Host ('已备份旧容器图片；新增复制 ' + $copied + ' 个文件。') -ForegroundColor Green
        } else {
            Write-Warning '没有找到旧 web 容器。若以前上传的图片已消失，无法从不存在的容器恢复；升级后重新上传一次即可长期保存。'
        }
    } else {
        Write-Host '检测到已经安装 V5，跳过重复迁移。'
    }

    Write-Host '[3/6] 安装持久化 Dockerfile...' -ForegroundColor Cyan
    Copy-Item -LiteralPath $sourceDockerfile -Destination $dockerfilePath -Force

    Write-Host '[4/6] 保留原有端口和数据库配置，仅增加上传文件夹挂载...' -ForegroundColor Cyan
    $compose = Get-Content -LiteralPath $composePath -Raw -Encoding UTF8
    $mount = './data/uploads:/usr/local/tomcat/webapps/jspmh50w9/upload'
    if (!$compose.Contains($mount)) {
        $pattern = '(?m)^[ \t]*-[ \t]*xiuhua_media:/var/lib/xiuhua-media[ \t]*$'
        $match = [regex]::Match($compose, $pattern)
        if (!$match.Success) {
            Copy-Item -LiteralPath (Join-Path $backupDir 'Dockerfile.bak') -Destination $dockerfilePath -Force
            throw 'compose.yaml 没有找到 V4 的 xiuhua_media 挂载。未改动 compose.yaml，请把该文件发给我。'
        }
        $newline = "`n"
        if ($compose.Contains("`r`n")) { $newline = "`r`n" }
        $insert = $match.Value + $newline + '      - ' + $mount
        $compose = $compose.Substring(0, $match.Index) + $insert + $compose.Substring($match.Index + $match.Length)
        [System.IO.File]::WriteAllText($composePath, $compose, (New-Object System.Text.UTF8Encoding($false)))
    }

    $dockerignorePath = Join-Path $project '.dockerignore'
    if (Test-Path -LiteralPath $dockerignorePath) {
        $ignore = Get-Content -LiteralPath $dockerignorePath -Raw -Encoding UTF8
        if ($ignore -notmatch '(?m)^data/?\s*$') { Add-Content -LiteralPath $dockerignorePath -Value "`ndata" -Encoding UTF8 }
    }

    Write-Host '[5/6] 验证 Docker Compose 配置...' -ForegroundColor Cyan
    & docker compose config --quiet
    if ($LASTEXITCODE -ne 0) { throw ('配置验证失败。原配置备份在 ' + $backupDir) }

    Write-Host '[6/6] 重新构建并启动网站...' -ForegroundColor Cyan
    & docker compose up -d --build
    if ($LASTEXITCODE -ne 0) { throw ('构建失败。备份在 ' + $backupDir + '；请把终端报错截图发给我。') }
    & docker compose ps
    # Verify that Windows and the web container see the same upload directory.
    $probeName = '.xiuhua-v5-persistence-check'
    $probePath = Join-Path $uploadsDir $probeName
    [System.IO.File]::WriteAllText($probePath, 'xiuhua-v5-ok')
    try {
        & docker compose exec -T web sh -c 'test -f /usr/local/tomcat/webapps/jspmh50w9/upload/.xiuhua-v5-persistence-check'
        if ($LASTEXITCODE -ne 0) { throw '持久化挂载验证失败：容器看不到 Windows data/uploads 文件夹。请截图终端输出。' }
    } finally {
        Remove-Item -LiteralPath $probePath -Force -ErrorAction SilentlyContinue
    }
    Write-Host ''
    Write-Host '修复完成：以后从点餐后台上传的图片将保存在 data/uploads，不会因 up -d --build 丢失。' -ForegroundColor Green
    Write-Host ('本地上传图片目录：' + $uploadsDir)
    Write-Host ('升级前备份：' + $backupDir)
    Write-Host '请刷新顾客网页检查照片；原本已经丢失的照片需要重新上传。'
} finally {
    Pop-Location
}
