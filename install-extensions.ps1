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

if (Test-Path (Join-Path $root 'src\components\messages\MessageUsage.tsx')) {
  Write-Host '已经处理过，无需修改。'
  exit 0
}

$version = ([System.IO.File]::ReadAllText((Join-Path $root 'package.json')) | ConvertFrom-Json).version
if ($version -ne '0.1.4') {
  Write-Host "源码版本为 $version，与本工具针对的官方 v0.1.4 不一致，未做任何修改。"
  Write-Host '请重新下载官方 v0.1.4 仓库后再运行。'
  exit 1
}

$files = Join-Path $here 'files'
if (-not (Test-Path $files)) {
  Write-Host '缺少 files 文件夹，请重新解压完整的工具文件夹。'
  exit 1
}

Copy-Item (Join-Path $files '*') $root -Recurse -Force

$failed = @()
Get-ChildItem $files -Recurse -File | ForEach-Object {
  $relative = $_.FullName.Substring($files.Length + 1)
  $target = Join-Path $root $relative
  if (-not (Test-Path $target)) {
    $failed += $relative
  } elseif ((Get-FileHash $_.FullName).Hash -ne (Get-FileHash $target).Hash) {
    $failed += $relative
  }
}

if ($failed.Count -gt 0) {
  Write-Host '写入失败，以下文件没有正确替换：'
  $failed | ForEach-Object { Write-Host "  $_" }
  Write-Host '请删除 chat-demo 文件夹，重新下载官方 v0.1.4 后再试。'
  exit 1
}

Write-Host '处理完成：消息搜索、会话置顶与多选、思考强度、消息统计、系统提示词均已加入。'
Write-Host '接下来双击 start.cmd 启动，页面按 Ctrl+F5 刷新即可。'
