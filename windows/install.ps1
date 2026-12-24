<#
.SYNOPSIS
  Installs LucidTab for the current user and sets up automatic updates. No administrator rights needed.
  Safe to run again: it repairs files, the update task and the Start menu entries.
.PARAMETER Quiet
  Does not open Edge or wait for a key.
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
    $edge = @(${env:ProgramFiles(x86)}, $env:ProgramFiles, $env:LOCALAPPDATA) |
        ForEach-Object { Join-Path $_ 'Microsoft\Edge\Application\msedge.exe' } |
        Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $edge) { throw 'Microsoft Edge was not found.' }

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

    if (-not $first) {
        Write-Host 'Done. LucidTab was already set up here, so Edge needs nothing more.' -ForegroundColor Green
        return
    }
    $copied = $false
    if (-not $Quiet) {
        try { Set-Clipboard -Value $ext; $copied = $true } catch { Write-Verbose 'The clipboard is not available.' }
    }
    Write-Host ''
    Write-Host 'One step is left, and Edge only lets you do it by hand:' -ForegroundColor Cyan
    Write-Host '  1. In Edge, open  edge://extensions'
    Write-Host '  2. Turn on  Developer mode  and leave it on.'
    Write-Host '  3. Choose  Load unpacked.'
    Write-Host '  4. Paste this folder into the address bar of the window, press Enter, then Select Folder:'
    Write-Host "       $ext" -ForegroundColor Yellow
    if ($copied) { Write-Host '     (It is already on your clipboard.)' }
    Write-Host '  5. Open a new tab. If Edge asks about the change, choose Keep it.'
    Write-Host ''
    if (-not $Quiet) { Start-Process -FilePath $edge -ArgumentList 'edge://extensions/' }
}

try { Install-LucidTab -Quiet:$Quiet }
catch {
    Write-Host ''
    Write-Host "LucidTab was not fully installed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Nothing outside its own folder was changed. You can run the installer again.'
    if ($Quiet) { exit 1 }
}
