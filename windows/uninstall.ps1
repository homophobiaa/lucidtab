#Requires -Version 7.4
<#
.SYNOPSIS
  Removes LucidTab's scheduled task, Start menu entries and files. Browsers are not touched.
.PARAMETER Yes
  Does not ask first.
#>
param([switch]$Yes)
. (Join-Path $PSScriptRoot 'core.ps1')
$root = Get-LucidRoot
$interactive = -not [Console]::IsInputRedirected

Write-Host ''
Write-Host 'Uninstall LucidTab' -ForegroundColor Cyan
if (-not $Yes) {
    Write-Host @"

Two things first, in each browser that has LucidTab:

  1. To keep your settings and pinned shortcuts, open a new tab, then
     LucidTab settings > Sync and backup > Save file.
  2. Open its extensions page and choose Remove on LucidTab. The usual new tab page returns.

This then deletes the update task, the Start menu entries and
$root
"@
    if ((Read-Host "`nType yes to continue") -ne 'yes') { Write-Host 'Nothing was changed.'; exit 0 }
}

if (Get-ScheduledTask -TaskName $LucidTaskName -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $LucidTaskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $LucidTaskName -Confirm:$false
    Write-Host 'Removed the update task.'
}
# Only names that LucidTab creates, so anything else that was put there stays.
$menu = Get-LucidMenu
foreach ($n in 'Update LucidTab.lnk', 'Uninstall LucidTab.lnk') {
    $f = Join-Path $menu $n
    if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force }
}
foreach ($n in 'extension', 'previous', 'staging', 'updater') {
    $d = Join-Path $root $n
    if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force }
}
foreach ($n in 'updater.log', 'updater.log.old', 'status.tmp') {
    $f = Join-Path $root $n
    if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force }
}
$left = $false
foreach ($d in $menu, $root) {
    if (-not (Test-Path -LiteralPath $d)) { continue }
    if (Get-ChildItem -LiteralPath $d -Force) { $left = $true; Write-Host "Left $d in place, because it holds other files." }
    else { Remove-Item -LiteralPath $d -Force }
}
if (-not $left) { Write-Host 'Removed the files.' }
Write-Host 'If LucidTab is still listed on the extensions page of a browser, choose Remove there.' -ForegroundColor Green
if ($interactive -and -not $Yes) { [void](Read-Host 'Press Enter to close') }
