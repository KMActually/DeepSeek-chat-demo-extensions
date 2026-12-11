$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$parent = Split-Path -Parent $here
$candidates = @($here, $parent, (Join-Path $parent 'chat-demo'))

$root = $null
foreach ($candidate in $candidates) {
  if ((Test-Path (Join-Path $candidate 'src\services\chat\store.ts')) -and (Test-Path (Join-Path $candidate 'package.json'))) {
    $root = $candidate
    break
  }
}

if (-not $root) {
  Write-Host '未找到 chat-demo 仓库。'
  Write-Host '请把本文件夹放在 chat-demo 内或同级目录后再运行。'
  exit 1
}

$originals = Join-Path $here 'originals'
if (-not (Test-Path $originals)) {
  Write-Host '缺少 originals 文件夹，请重新解压完整的工具文件夹。'
  exit 1
}

$version = ([System.IO.File]::ReadAllText((Join-Path $root 'package.json')) | ConvertFrom-Json).version
if ($version -ne '0.1.4') {
  Write-Host "源码版本为 $version，与本工具针对的官方 v0.1.4 不一致，未做任何修改。"
  exit 1
}

Copy-Item (Join-Path $originals '*') $root -Recurse -Force

$filesDir = Join-Path $here 'files'
if (Test-Path $filesDir) {
  Get-ChildItem $filesDir -Recurse -File | ForEach-Object {
    $relative = $_.FullName.Substring($filesDir.Length + 1)
    $target = Join-Path $root $relative
    if (-not (Test-Path (Join-Path $originals $relative)) -and (Test-Path $target)) {
      Remove-Item $target -Force
    }
  }
}

$failed = @()
Get-ChildItem $originals -Recurse -File | ForEach-Object {
  $relative = $_.FullName.Substring($originals.Length + 1)
  $target = Join-Path $root $relative
  if (-not (Test-Path $target)) {
    $failed += $relative
  } elseif ((Get-FileHash $_.FullName).Hash -ne (Get-FileHash $target).Hash) {
    $failed += $relative
  }
}

if ($failed.Count -gt 0) {
  Write-Host '恢复失败，以下文件与官方 v0.1.4 不一致：'
  $failed | ForEach-Object { Write-Host "  $_" }
  Write-Host '请删除 chat-demo 文件夹，重新下载官方 v0.1.4。'
  exit 1
}

Write-Host '已恢复原样：官方文件已还原，扩展新增的文件已删除。'
Write-Host '接下来按 Ctrl+F5 刷新页面即可。'
