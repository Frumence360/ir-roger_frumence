# Synchronise les assets web (racine) vers portfolio-apk et portfolio_flutter
# Usage: .\sync-assets.ps1

$Root = $PSScriptRoot
$Targets = @(
    @{ Dest = "portfolio-apk\app\src\main\assets\www" },
    @{ Dest = "portfolio_flutter\assets\www" }
)

$Files = @("index.html", "css\style.css", "js\script.js", "js\config.js", "js\loader.js")
$Dirs = @("css", "js", "images")

function Copy-Directory {
    param($Src, $Dest)
    if (-not (Test-Path $Src)) { return }
    if (-not (Test-Path $Dest)) { New-Item -ItemType Directory -Path $Dest -Force | Out-Null }
    Copy-Item -Path "$Src\*" -Destination $Dest -Recurse -Force
    Get-ChildItem -Path $Dest -Recurse | ForEach-Object { Write-Host "  " -NoNewline; Write-Host $_.FullName.Replace("$Root\", "") }
}

Write-Host "Synchronisation des assets..." -ForegroundColor Cyan
Write-Host ""

foreach ($target in $Targets) {
    $destBase = Join-Path $Root $target.Dest
    Write-Host "-> $($target.Dest)" -ForegroundColor Yellow
    
    foreach ($file in $Files) {
        $src = Join-Path $Root $file
        $dest = Join-Path $destBase $file
        if (Test-Path $src) {
            $destDir = Split-Path $dest -Parent
            if (-not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
            Copy-Item -Path $src -Destination $dest -Force
            Write-Host "  [OK] $file" -ForegroundColor Green
        }
    }
    
    foreach ($dir in $Dirs) {
        $srcDir = Join-Path $Root $dir
        $destDir = Join-Path $destBase $dir
        Copy-Directory -Src $srcDir -Dest $destDir
    }
    Write-Host ""
}

Write-Host "Synchronisation terminee." -ForegroundColor Green
