<#
.SYNOPSIS
  Installs LucidTab for the current user and sets up automatic updates. No administrator rights needed.
  Safe to run again: it repairs files, the update task and the Start menu entries.
.PARAMETER Quiet
  Asks nothing and opens no browser.
#>
param([switch]$Quiet)

$major = $PSVersionTable.PSVersion.Major
$minor = $PSVersionTable.PSVersion.Minor
if ($major -lt 7 -or ($major -eq 7 -and $minor -lt 4)) {
    Write-Host ''
    Write-Host "LucidTab needs PowerShell 7.4 or newer. This is $($PSVersionTable.PSVersion)." -ForegroundColor Yellow
    Write-Host 'Install it with this command, open "PowerShell 7" from the Start menu, and try again:'
    Write-Host ''
    Write-Host '    winget install --id Microsoft.PowerShell --source winget'
    Write-Host ''
    return
}

# @include core.ps1

function Install-LucidTab {
    param([switch]$Quiet)
    Write-Host ''
    Write-Host 'LucidTab' -ForegroundColor Cyan
    if (-not $IsWindows) { throw 'The installer is for Windows.' }
    if ([Environment]::OSVersion.Version.Build -lt 17763) { throw 'Windows 10 version 1809 or newer is needed.' }

    $root = Get-LucidRoot
    $ext = Join-Path $root 'extension'
    $first = $null -eq (Get-InstalledVersion $root)
    Write-Host 'Downloading and verifying the latest release...'
    $r = Invoke-LucidUpdate -Root $root -Force
    if ($r.Result -eq 'busy') { throw 'An update is running. Try again in a minute.' }
    Write-Host "Installed $($r.Version) in $ext"
    Register-LucidTask $root
    Write-Host 'Updates are checked when you sign in and every four hours.'
    Add-LucidShortcuts $root
    Write-Host 'Added Update LucidTab and Uninstall LucidTab to the Start menu.'

    Connect-LucidBrowsers -Folder $ext -First $first -Ask (-not $Quiet -and -not [Console]::IsInputRedirected)
}

try { Install-LucidTab -Quiet:$Quiet }
catch {
    Write-Host ''
    Write-Host "LucidTab was not fully installed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Nothing outside its own folder was changed. You can run the installer again.'
    if ($Quiet) { exit 1 }
}
