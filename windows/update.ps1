#Requires -Version 7.4
<#
.SYNOPSIS
  Installs a newer LucidTab if GitHub has one. The scheduled task runs this; so does "Update LucidTab"
  in the Start menu, with -Manual, which shows the outcome.
.PARAMETER Force
  Installs the current release again, to repair damaged files.
#>
param([switch]$Manual, [switch]$Force)
. (Join-Path $PSScriptRoot 'core.ps1')

$code = 0
try { Add-LucidShortcuts (Get-LucidRoot) -Repair } catch { Write-Verbose 'The Start menu entries stay as they are.' }
try {
    $r = Invoke-LucidUpdate -Force:$Force
    if ($Manual) {
        switch ($r.Result) {
            'busy' { Write-Host 'Another check is already running.' }
            'current' { Write-Host "LucidTab $($r.Version) is up to date." -ForegroundColor Green }
            'updated' {
                Write-Host "LucidTab $($r.Version) is installed." -ForegroundColor Green
                Write-Host 'Your browser switches to it once no new tab page is open, or straight away from LucidTab settings, Updates.'
            }
        }
    }
} catch {
    $code = 1
    if ($Manual) {
        Write-Host $_.Exception.Message -ForegroundColor Red
        Write-Host "Your installed version still works. Details: $(Join-Path (Get-LucidRoot) 'updater.log')"
    }
}
if ($Manual -and -not [Console]::IsInputRedirected) { [void](Read-Host 'Press Enter to close') }
exit $code
