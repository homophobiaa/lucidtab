# Shared by the updater, the uninstaller and (inlined at build time) the installer.
# Keep the syntax readable by Windows PowerShell 5.1, so that the version check can explain itself there.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

# Fixed on purpose. There is no parameter, file or environment variable that points these elsewhere.
$LucidRepository = 'homophobiaa/lucidtab'
$LucidExtensionId = 'hjeicciaecnimoapfoomfobagpppiomj'
$LucidTaskName = 'LucidTab Update'
$LucidDownloadHosts = '^(github\.com|([a-z0-9-]+\.)?githubusercontent\.com)$'
# Public halves of the release signing keys. More than one may be listed while a key is being replaced.
$LucidPublicKeys = @(
    '@PUBLIC_KEY@'
)

function Get-LucidRoot { Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'LucidTab' }

function Write-LucidLog {
    param([string]$Root, [string]$Message)
    $file = Join-Path $Root 'updater.log'
    if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).Length -gt 200KB) {
        Move-Item -LiteralPath $file -Destination "$file.old" -Force
    }
    Add-Content -LiteralPath $file -Value ('{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $Message) -Encoding utf8
}

function Get-InstalledVersion {
    param([string]$Root)
    $file = Join-Path $Root 'extension\manifest.json'
    if (-not (Test-Path -LiteralPath $file)) { return $null }
    try { return [version](Get-Content -LiteralPath $file -Raw | ConvertFrom-Json).version } catch { return $null }
}

# The new tab page reads this file to show when updates were last checked and whether that worked.
function Write-LucidStatus {
    param([string]$Root, [string]$Result, [string]$Message = '', [string]$Version = '')
    $dir = Join-Path $Root 'extension'
    if (-not (Test-Path -LiteralPath $dir)) { return }
    $json = [ordered]@{
        checked = [DateTime]::UtcNow.ToString('o'); result = $Result; message = $Message; version = $Version
    } | ConvertTo-Json
    $tmp = Join-Path $Root 'status.tmp'
    [IO.File]::WriteAllText($tmp, $json)
    Move-Item -LiteralPath $tmp -Destination (Join-Path $dir 'updater-status.json') -Force
}

# ---- Download -----------------------------------------------------------------------------------

function Get-LucidFile {
    param([string]$Uri, [string]$OutFile, [int]$TimeoutSec = 120)
    if ($Uri -notlike "https://github.com/$LucidRepository/releases/*") { throw "Refused to download from $Uri" }
    for ($try = 1; ; $try++) {
        try {
            $r = Invoke-WebRequest -Uri $Uri -OutFile $OutFile -PassThru -UseBasicParsing -TimeoutSec $TimeoutSec `
                -MaximumRedirection 5 -UserAgent 'LucidTab-Updater'
            $final = $r.BaseResponse.RequestMessage.RequestUri
            if ($final.Scheme -ne 'https' -or $final.Host -notmatch $LucidDownloadHosts) {
                Remove-Item -LiteralPath $OutFile -Force
                throw [Security.SecurityException]"GitHub redirected to an unexpected address: $($final.Host)"
            }
            return
        } catch [Security.SecurityException] {
            throw
        } catch {
            $code = 0
            if ($_.Exception.PSObject.Properties['Response'] -and $_.Exception.Response) {
                $code = [int]$_.Exception.Response.StatusCode
            }
            if ($code -eq 404) { throw 'No published release was found on GitHub.' }
            if ($code -eq 403 -or $code -eq 429) { throw 'GitHub is limiting requests from this network. The next check will try again.' }
            if ($try -ge 3) { throw "The download did not complete: $($_.Exception.Message)" }
            Start-Sleep -Seconds (2 * $try)
        }
    }
}

# ---- Verification -------------------------------------------------------------------------------

# release.json wraps the exact signed text, so nothing has to be re-serialised before checking it.
function Read-SignedRelease {
    param([string]$Path, [string[]]$PublicKeys = $LucidPublicKeys)
    try {
        $envelope = Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
        $bytes = [Text.Encoding]::UTF8.GetBytes([string]$envelope.manifest)
        $signature = [Convert]::FromBase64String([string]$envelope.signature)
    } catch { throw 'The release information could not be read.' }
    $genuine = $false
    foreach ($key in $PublicKeys) {
        $ec = [Security.Cryptography.ECDsa]::Create()
        try {
            $read = 0
            $ec.ImportSubjectPublicKeyInfo([Convert]::FromBase64String($key), [ref]$read)
            if ($ec.VerifyData($bytes, $signature, [Security.Cryptography.HashAlgorithmName]::SHA256)) { $genuine = $true }
        } finally { $ec.Dispose() }
    }
    if (-not $genuine) { throw 'The release is not signed by the LucidTab release key. Nothing was installed.' }

    $m = [string]$envelope.manifest | ConvertFrom-Json
    if ($m.product -ne 'LucidTab' -or $m.repository -ne $LucidRepository) { throw 'The release belongs to a different product.' }
    if ($m.version -notmatch '^\d+\.\d+\.\d+$') { throw 'The release is not a stable version.' }
    if ($m.package.name -ne "lucidtab-$($m.version).zip") { throw 'The release names an unexpected package.' }
    if ($m.package.sha256 -notmatch '^[0-9a-f]{64}$') { throw 'The release has no valid checksum.' }
    return $m
}

function Assert-Package {
    param([string]$Path, $Release)
    if ((Get-Item -LiteralPath $Path).Length -ne $Release.package.size) { throw 'The download is incomplete.' }
    $hash = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($hash -ne $Release.package.sha256) { throw 'The download does not match its checksum.' }
}

# Extracts entry by entry. Every name is checked before the first byte is written.
function Expand-Package {
    param([string]$Path, [string]$Destination)
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $base = [IO.Path]::GetFullPath($Destination).TrimEnd('\') + '\'
    $zip = [IO.Compression.ZipFile]::OpenRead($Path)
    try {
        if ($zip.Entries.Count -gt 2000) { throw 'The package has too many files.' }
        $total = 0
        $seen = New-Object 'Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
        foreach ($e in $zip.Entries) {
            $n = $e.FullName
            $full = [IO.Path]::GetFullPath((Join-Path $Destination $n))
            if ($n -notmatch '^(extension|updater)/[A-Za-z0-9_./ -]+$' -or $n -match '(^|/)\.{1,2}(/|$)' -or
                $n -match '//|[. ](/|$)' -or -not $full.StartsWith($base, [StringComparison]::OrdinalIgnoreCase)) {
                throw "The package contains an unsafe path: $n"
            }
            if (-not $seen.Add($n)) { throw "The package contains a duplicate path: $n" }
            $total += $e.Length
        }
        if ($total -gt 150MB) { throw 'The package is unexpectedly large.' }
        foreach ($e in $zip.Entries) {
            if ($e.FullName.EndsWith('/')) { continue }
            $full = Join-Path $Destination $e.FullName
            [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($full))
            [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $full, $false)
        }
    } finally { $zip.Dispose() }
}

function Get-ExtensionId {
    param([string]$Key)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $h = $sha.ComputeHash([Convert]::FromBase64String($Key)) } finally { $sha.Dispose() }
    -join ($h[0..15] | ForEach-Object { [char](97 + ($_ -shr 4)); [char](97 + ($_ -band 15)) })
}

function Assert-Extension {
    param([string]$Path, [string]$Version)
    $file = Join-Path $Path 'manifest.json'
    if (-not (Test-Path -LiteralPath $file)) { throw 'The package has no extension manifest.' }
    $m = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
    if ($m.manifest_version -ne 3 -or $m.name -ne 'LucidTab') { throw 'The package is not LucidTab.' }
    if ($m.version -ne $Version) { throw "The package says $($m.version), but the release says $Version." }
    if ((Get-ExtensionId $m.key) -ne $LucidExtensionId) { throw 'The package has a different extension ID.' }
    foreach ($f in @($m.chrome_url_overrides.newtab, $m.background.service_worker, $m.action.default_popup, 'boot.js')) {
        if (-not (Test-Path -LiteralPath (Join-Path $Path $f))) { throw "The package lacks $f." }
    }
}

# ---- Applying -----------------------------------------------------------------------------------

# Another program may hold a file for a moment (antivirus, indexing, the browser reading it).
function Move-Patiently {
    param([string]$From, [string]$To, [int]$Tries = 20)
    for ($i = 1; ; $i++) {
        try { [IO.Directory]::Move($From, $To); return }
        catch { if ($i -ge $Tries) { throw }; Start-Sleep -Milliseconds 250 }
    }
}

# Finishes or reverses a swap that was interrupted, for example by a power cut.
function Repair-Install {
    param([string]$Root)
    $ext = Join-Path $Root 'extension'
    $prev = Join-Path $Root 'previous'
    if (-not (Test-Path -LiteralPath (Join-Path $ext 'manifest.json')) -and (Test-Path -LiteralPath (Join-Path $prev 'manifest.json'))) {
        if (Test-Path -LiteralPath $ext) { Remove-Item -LiteralPath $ext -Recurse -Force }
        Move-Patiently $prev $ext
        Write-LucidLog $Root 'Restored the previous version after an interrupted update.'
    }
}

# Two renames at a fixed path. If the new version cannot be put in place, the old one goes back.
function Switch-Extension {
    param([string]$Root, [string]$Staged, [string]$Version, [int]$Tries = 20)
    $ext = Join-Path $Root 'extension'
    $prev = Join-Path $Root 'previous'
    if (Test-Path -LiteralPath $prev) { Remove-Item -LiteralPath $prev -Recurse -Force }
    $had = Test-Path -LiteralPath $ext
    if ($had) {
        try { Move-Patiently $ext $prev $Tries }
        catch { throw 'LucidTab files are in use. The next check will try again.' }
    }
    try {
        Move-Patiently $Staged $ext $Tries
        Assert-Extension $ext $Version
    } catch {
        $why = $_.Exception.Message
        if ($had) {
            if (Test-Path -LiteralPath $ext) { Remove-Item -LiteralPath $ext -Recurse -Force }
            Move-Patiently $prev $ext
            throw "The update could not be applied, so the previous version was kept. $why"
        }
        throw
    }
}

function Update-Scripts {
    param([string]$Root, [string]$Staged)
    $dir = Join-Path $Root 'updater'
    [void][IO.Directory]::CreateDirectory($dir)
    # core.ps1 goes last: an interrupted copy leaves scripts that still work with the old core.
    foreach ($f in 'update.ps1', 'uninstall.ps1', 'core.ps1') {
        $tmp = Join-Path $dir "$f.new"
        Copy-Item -LiteralPath (Join-Path $Staged $f) -Destination $tmp -Force
        Move-Item -LiteralPath $tmp -Destination (Join-Path $dir $f) -Force
    }
}

<#
Checks GitHub and installs a newer stable release. Returns @{ Result; Version; Previous }.
Result is current, updated or busy. Failures throw after being logged and shown to the page.
-Force also installs the same version again, to repair damaged files. It never installs an older one.
#>
function Invoke-LucidUpdate {
    param(
        [string]$Root = (Get-LucidRoot),
        [switch]$Force,
        [scriptblock]$Download = { param($Uri, $OutFile) Get-LucidFile -Uri $Uri -OutFile $OutFile },
        [string[]]$PublicKeys = $LucidPublicKeys
    )
    [void][IO.Directory]::CreateDirectory($Root)
    $id = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($Root.ToLowerInvariant()))).Replace('-', '').Substring(0, 16)
    $mutex = New-Object Threading.Mutex($false, "Local\LucidTab.Update.$id")
    $mine = $false
    try {
        try { $mine = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $mine = $true }
        if (-not $mine) { return @{ Result = 'busy' } }

        $stage = Join-Path $Root 'staging'
        try {
            Repair-Install $Root
            if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
            [void][IO.Directory]::CreateDirectory($stage)
            $have = Get-InstalledVersion $Root

            $info = Join-Path $stage 'release.json'
            & $Download "https://github.com/$LucidRepository/releases/latest/download/release.json" $info
            $release = Read-SignedRelease $info $PublicKeys
            $want = [version]$release.version
            if ($have -and ($want -lt $have -or ($want -eq $have -and -not $Force))) {
                Write-LucidStatus $Root 'current' '' "$have"
                return @{ Result = 'current'; Version = "$have"; Previous = "$have" }
            }

            $zip = Join-Path $stage 'package.zip'
            & $Download "https://github.com/$LucidRepository/releases/download/v$want/$($release.package.name)" $zip
            Assert-Package $zip $release
            $open = Join-Path $stage 'files'
            Expand-Package $zip $open
            Assert-Extension (Join-Path $open 'extension') "$want"
            foreach ($f in 'core.ps1', 'update.ps1', 'uninstall.ps1') {
                if (-not (Test-Path -LiteralPath (Join-Path $open "updater\$f"))) { throw "The package lacks updater/$f." }
            }

            Switch-Extension $Root (Join-Path $open 'extension') "$want"
            Update-Scripts $Root (Join-Path $open 'updater')
            Write-LucidStatus $Root 'updated' '' "$want"
            if ($have) { Write-LucidLog $Root "Updated $have to $want." } else { Write-LucidLog $Root "Installed $want." }
            return @{ Result = 'updated'; Version = "$want"; Previous = "$have" }
        } catch {
            $m = $_.Exception.Message
            Write-LucidLog $Root "Failed: $m"
            Write-LucidStatus $Root 'error' $m "$(Get-InstalledVersion $Root)"
            throw
        } finally {
            if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
        }
    } finally {
        if ($mine) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}

# ---- Windows integration ------------------------------------------------------------------------

# The Store version of PowerShell lives in a folder that changes with every release; its alias does not.
function Get-PwshPath {
    $p = (Get-Process -Id $PID).Path
    if ($p -like '*\WindowsApps\*' -or $p -notlike '*\pwsh.exe') {
        $p = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Microsoft\WindowsApps\pwsh.exe'
    }
    $p
}

# Runs as the signed-in user without elevation. conhost --headless keeps any window from flashing.
function Register-LucidTask {
    param([string]$Root)
    $me = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $script = Join-Path $Root 'updater\update.ps1'
    $action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" `
        -Argument "--headless `"$(Get-PwshPath)`" -NoProfile -NonInteractive -File `"$script`""
    $logon = New-ScheduledTaskTrigger -AtLogOn -User $me
    $logon.Delay = 'PT2M'
    $often = New-ScheduledTaskTrigger -Once -At (Get-Date).AddHours(4) -RepetitionInterval (New-TimeSpan -Hours 4)
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
    $who = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
    [void](Register-ScheduledTask -TaskName $LucidTaskName -Action $action -Trigger $logon, $often -Settings $settings `
            -Principal $who -Description 'Checks GitHub for a newer LucidTab and installs it.' -Force)
}

function Get-LucidMenu { Join-Path ([Environment]::GetFolderPath('Programs')) 'LucidTab' }

function Add-LucidShortcuts {
    param([string]$Root)
    $menu = Get-LucidMenu
    [void][IO.Directory]::CreateDirectory($menu)
    $shell = New-Object -ComObject WScript.Shell
    foreach ($s in @(@('Update LucidTab', 'update.ps1', '-Manual'), @('Uninstall LucidTab', 'uninstall.ps1', ''))) {
        $l = $shell.CreateShortcut((Join-Path $menu "$($s[0]).lnk"))
        $l.TargetPath = Get-PwshPath
        $l.Arguments = "-NoProfile -File `"$(Join-Path $Root "updater\$($s[1])")`" $($s[2])".Trim()
        $l.IconLocation = Join-Path $Root 'extension\icons\lucidtab.ico'
        $l.WorkingDirectory = [Environment]::GetFolderPath('UserProfile')
        $l.Save()
    }
}
