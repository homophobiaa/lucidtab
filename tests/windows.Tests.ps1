#Requires -Version 7.4
# Pester 5+. Uses TestDrive and a throwaway key; never touches a real installation or the network.

BeforeAll {
    . "$PSScriptRoot/../windows/core.ps1"
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $script:ec = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve+NamedCurves]::nistP256)
    $script:pub = [Convert]::ToBase64String($ec.ExportSubjectPublicKeyInfo())
    $script:key = (Get-Content "$PSScriptRoot/../public/manifest.json" -Raw | ConvertFrom-Json).key

    function Get-Manifest([string]$Version, [string]$Key = $script:key) {
        @{
            manifest_version = 3; name = 'LucidTab'; version = $Version; key = $Key
            chrome_url_overrides = @{ newtab = 'newtab.html' }; background = @{ service_worker = 'sw.js' }
            action = @{ default_popup = 'popup.html' }
        } | ConvertTo-Json
    }
    function Get-Content2([string]$Version) {
        [ordered]@{
            'extension/manifest.json' = Get-Manifest $Version
            'extension/newtab.html' = "page $Version"; 'extension/popup.html' = 'x'; 'extension/sw.js' = 'x'; 'extension/boot.js' = 'x'
            'extension/assets/a.js' = "code $Version"
            'updater/core.ps1' = "# core $Version"; 'updater/update.ps1' = "# update $Version"; 'updater/uninstall.ps1' = '# un'
        }
    }
    function New-Zip([string]$Path, $Files) {
        $z = [IO.Compression.ZipFile]::Open($Path, 'Create')
        foreach ($n in $Files.Keys) {
            $w = [IO.StreamWriter]::new($z.CreateEntry($n).Open()); $w.Write($Files[$n]); $w.Dispose()
        }
        $z.Dispose()
    }
    # Publishes a release into a folder that stands in for GitHub.
    function Publish([string]$Version, $Files = (Get-Content2 $Version), [hashtable]$Change = @{}, $Signer = $script:ec) {
        $dir = Join-Path $TestDrive "gh-$([guid]::NewGuid().ToString('N').Substring(0, 6))"
        [void](New-Item -ItemType Directory $dir)
        $zip = Join-Path $dir "lucidtab-$Version.zip"
        New-Zip $zip $Files
        $m = @{
            product = 'LucidTab'; repository = 'homophobiaa/lucidtab'; version = $Version
            package = @{ name = "lucidtab-$Version.zip"; size = (Get-Item $zip).Length; sha256 = (Get-FileHash $zip).Hash.ToLower() }
        }
        foreach ($k in $Change.Keys) { $m[$k] = $Change[$k] }
        $text = $m | ConvertTo-Json -Compress
        $sig = [Convert]::ToBase64String($Signer.SignData([Text.Encoding]::UTF8.GetBytes($text), 'SHA256'))
        @{ manifest = $text; signature = $sig } | ConvertTo-Json | Set-Content (Join-Path $dir 'release.json')
        $dir
    }
    function Run([string]$From, [switch]$Force) {
        $script:asked = [Collections.Generic.List[string]]::new()
        $script:from = $From
        $get = { param($Uri, $OutFile) $script:asked.Add($Uri); Copy-Item (Join-Path $script:from ($Uri -split '/')[-1]) $OutFile }
        Invoke-LucidUpdate -Root $script:root -Force:$Force -Download $get -PublicKeys $script:pub
    }
    function Page { Get-Content "$script:root/extension/newtab.html" -Raw }
    function Status { Get-Content "$script:root/extension/updater-status.json" -Raw | ConvertFrom-Json }
}

Describe 'Updating' {
    BeforeEach {
        $script:root = Join-Path $TestDrive "root-$([guid]::NewGuid().ToString('N').Substring(0, 6))"
        [void](Run (Publish '1.0.0'))
    }
    It 'installs from nothing' {
        Page | Should -Be 'page 1.0.0'
        (Status).result | Should -Be 'updated'
        Test-Path "$root/updater/update.ps1" | Should -BeTrue
        Test-Path "$root/staging" | Should -BeFalse
    }
    It 'updates in place and keeps the previous version' {
        (Run (Publish '1.0.1')).Result | Should -Be 'updated'
        Page | Should -Be 'page 1.0.1'
        Get-Content "$root/previous/newtab.html" -Raw | Should -Be 'page 1.0.0'
        Get-Content "$root/updater/core.ps1" -Raw | Should -Be '# core 1.0.1'
    }
    It 'compares versions as numbers' {
        [void](Run (Publish '1.9.0')); (Run (Publish '1.10.0')).Result | Should -Be 'updated'
    }
    It 'does not download a version it has' {
        (Run (Publish '1.0.0')).Result | Should -Be 'current'
        $asked.Count | Should -Be 1
        (Status).result | Should -Be 'current'
    }
    It 'never goes back to an older version, even when forced' {
        (Run (Publish '0.9.0') -Force).Result | Should -Be 'current'
        Page | Should -Be 'page 1.0.0'
    }
    It 'repairs damaged files when forced' {
        Remove-Item "$root/extension/newtab.html"
        [void](Run (Publish '1.0.0') -Force)
        Page | Should -Be 'page 1.0.0'
    }
}

Describe 'Refusing' {
    BeforeEach {
        $script:root = Join-Path $TestDrive "root-$([guid]::NewGuid().ToString('N').Substring(0, 6))"
        [void](Run (Publish '1.0.0'))
    }
    AfterEach {
        # Whatever went wrong, the working version stays and the page is told.
        Page | Should -Be 'page 1.0.0'
        (Status).result | Should -Be 'error'
        Test-Path "$root/staging" | Should -BeFalse
    }
    It 'a release signed with another key' {
        $other = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve+NamedCurves]::nistP256)
        { Run (Publish '1.0.1' -Signer $other) } | Should -Throw '*not signed*'
    }
    It 'an edited manifest' {
        $d = Publish '1.0.1'
        (Get-Content "$d/release.json" -Raw).Replace('1.0.1', '1.0.2') | Set-Content "$d/release.json"
        { Run $d } | Should -Throw '*not signed*'
    }
    It 'an unsigned release' {
        $d = Publish '1.0.1'
        $j = Get-Content "$d/release.json" -Raw | ConvertFrom-Json; $j.signature = ''; $j | ConvertTo-Json | Set-Content "$d/release.json"
        { Run $d } | Should -Throw '*not signed*'
    }
    It 'a changed package' {
        $d = Publish '1.0.1'
        $b = [IO.File]::ReadAllBytes("$d/lucidtab-1.0.1.zip"); $b[60] = $b[60] -bxor 1; [IO.File]::WriteAllBytes("$d/lucidtab-1.0.1.zip", $b)
        { Run $d } | Should -Throw '*checksum*'
    }
    It 'an interrupted download' {
        $d = Publish '1.0.1'
        $b = [IO.File]::ReadAllBytes("$d/lucidtab-1.0.1.zip"); [IO.File]::WriteAllBytes("$d/lucidtab-1.0.1.zip", $b[0..200])
        { Run $d } | Should -Throw '*incomplete*'
    }
    It 'a release of another repository' {
        { Run (Publish '1.0.1' -Change @{ repository = 'someone/else' }) } | Should -Throw '*different product*'
    }
    It 'a prerelease version' {
        { Run (Publish '1.0.1' -Change @{ version = '1.1.0-beta.1' }) } | Should -Throw '*not a stable*'
    }
    It 'a path that leaves the folder: <_>' -ForEach '../evil.txt', 'extension/../../evil.txt', 'extension\..\..\evil.txt',
    '/evil.txt', 'C:/evil.txt', 'extension/a:b', 'other/evil.txt', 'extension/x./evil.txt' {
        $f = Get-Content2 '1.0.1'; $f[$_] = 'evil'
        { Run (Publish '1.0.1' $f) } | Should -Throw '*unsafe path*'
        Get-ChildItem $TestDrive -Recurse -Filter 'evil.txt' | Should -BeNullOrEmpty
    }
    It 'a package without a needed file' {
        $f = Get-Content2 '1.0.1'; $f.Remove('extension/sw.js')
        { Run (Publish '1.0.1' $f) } | Should -Throw '*lacks sw.js*'
    }
    It 'a package whose version disagrees' {
        $f = Get-Content2 '1.0.1'; $f['extension/manifest.json'] = Get-Manifest '1.0.5'
        { Run (Publish '1.0.1' $f) } | Should -Throw '*release says*'
    }
    It 'a different extension ID, which would lose the data' {
        $f = Get-Content2 '1.0.1'; $f['extension/manifest.json'] = Get-Manifest '1.0.1' $pub
        { Run (Publish '1.0.1' $f) } | Should -Throw '*different extension ID*'
    }
    It 'to continue without a connection' {
        { Invoke-LucidUpdate -Root $root -PublicKeys $pub -Download { throw 'The download did not complete: offline' } } | Should -Throw '*did not complete*'
        (Status).message | Should -BeLike '*offline*'
    }
}

Describe 'Swapping' {
    BeforeEach {
        $script:root = Join-Path $TestDrive "root-$([guid]::NewGuid().ToString('N').Substring(0, 6))"
        [void](Run (Publish '1.0.0'))
        $script:next = Join-Path $root 'next'
        Expand-Package (Join-Path (Publish '1.0.1') 'lucidtab-1.0.1.zip') $next
    }
    It 'rolls back when the new version turns out broken' {
        Remove-Item "$next/extension/popup.html"
        { Switch-Extension $root "$next/extension" '1.0.1' } | Should -Throw '*previous version was kept*'
        Page | Should -Be 'page 1.0.0'
    }
    It 'rolls back when the new files cannot be moved' {
        $h = [IO.File]::Open("$next/extension/sw.js", 'Open', 'Read', 'None')
        try { { Switch-Extension $root "$next/extension" '1.0.1' -Tries 2 } | Should -Throw '*previous version was kept*' }
        finally { $h.Dispose() }
        Page | Should -Be 'page 1.0.0'
    }
    It 'waits for another time when the installed files are locked' {
        $h = [IO.File]::Open("$root/extension/sw.js", 'Open', 'Read', 'None')
        try { { Switch-Extension $root "$next/extension" '1.0.1' -Tries 2 } | Should -Throw '*in use*' }
        finally { $h.Dispose() }
        Page | Should -Be 'page 1.0.0'
    }
    It 'recovers from a power cut between the two moves' {
        if (Test-Path "$root/previous") { Remove-Item "$root/previous" -Recurse }
        Move-Item "$root/extension" "$root/previous"
        (Run (Publish '1.0.0')).Result | Should -Be 'current'
        Page | Should -Be 'page 1.0.0'
    }
    It 'does not run twice at once' {
        $hash = [BitConverter]::ToString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($root.ToLowerInvariant()))).Replace('-', '').Substring(0, 16)
        $job = Start-ThreadJob { $m = [Threading.Mutex]::new($true, "Local\LucidTab.Update.$using:hash"); Start-Sleep 3; $m.ReleaseMutex() }
        Start-Sleep -Milliseconds 900
        (Run (Publish '1.0.1')).Result | Should -Be 'busy'
        $job | Wait-Job | Remove-Job
        (Run (Publish '1.0.1')).Result | Should -Be 'updated'
    }
}

Describe 'Downloading' {
    It 'refuses any other address: <_>' -ForEach 'https://example.com/release.json', 'http://github.com/homophobiaa/lucidtab/releases/x',
    'https://github.com/someone/else/releases/latest/download/release.json', 'https://github.com.evil.example/homophobiaa/lucidtab/releases/x' {
        { Get-LucidFile $_ (Join-Path $TestDrive 'x') } | Should -Throw 'Refused*'
    }
    It 'refuses a redirect to an unknown host' {
        Mock Invoke-WebRequest {
            Set-Content $OutFile 'x'
            [pscustomobject]@{ BaseResponse = @{ RequestMessage = @{ RequestUri = [uri]'https://evil.example/x' } } }
        }
        { Get-LucidFile "https://github.com/$LucidRepository/releases/x" (Join-Path $TestDrive 'y') } | Should -Throw '*unexpected address*'
        Test-Path (Join-Path $TestDrive 'y') | Should -BeFalse
    }
    It 'explains rate limiting without retrying' {
        Mock Invoke-WebRequest {
            throw [Microsoft.PowerShell.Commands.HttpResponseException]::new('429', [Net.Http.HttpResponseMessage]::new(429))
        }
        { Get-LucidFile "https://github.com/$LucidRepository/releases/x" (Join-Path $TestDrive 'z') } | Should -Throw '*limiting*'
        Should -Invoke Invoke-WebRequest -Times 1 -Exactly
    }
    It 'tries again after a dropped connection' {
        Mock Start-Sleep {}
        Mock Invoke-WebRequest { throw 'reset' }
        { Get-LucidFile "https://github.com/$LucidRepository/releases/x" (Join-Path $TestDrive 'w') } | Should -Throw '*did not complete*'
        Should -Invoke Invoke-WebRequest -Times 3 -Exactly
    }
}

Describe 'Release tooling' {
    It 'packages that Node signs pass verification here' {
        $pem = $ec.ExportPkcs8PrivateKeyPem()
        $dist = Join-Path $TestDrive 'dist'
        foreach ($e in (Get-Content2 '2.3.4').GetEnumerator() | Where-Object Key -Like 'extension/*') {
            $f = Join-Path $dist $e.Key.Substring(10); [void](New-Item -ItemType Directory -Force (Split-Path $f)); Set-Content $f $e.Value
        }
        $out = Join-Path $TestDrive 'rel'
        $env:LUCIDTAB_SIGNING_KEY = $pem
        try { Push-Location "$PSScriptRoot/.."; node scripts/package.mjs "--dist=$dist" "--out=$out" "--public-key=$pub" | Out-Null; $LASTEXITCODE | Should -Be 0 }
        finally { Pop-Location; Remove-Item Env:LUCIDTAB_SIGNING_KEY }
        $script:root = Join-Path $TestDrive 'from-node'
        (Run $out).Version | Should -Be '2.3.4'
        $errors = $null
        [void][Management.Automation.Language.Parser]::ParseFile("$out/install.ps1", [ref]$null, [ref]$errors)
        $errors | Should -BeNullOrEmpty
    }
    It 'scripts are ASCII, so every PowerShell reads them alike' {
        foreach ($f in Get-ChildItem "$PSScriptRoot/../windows" -File) {
            [IO.File]::ReadAllBytes($f.FullName) | Where-Object { $_ -gt 126 } | Should -BeNullOrEmpty -Because $f.Name
        }
    }
}

Describe 'Browsers' {
    BeforeAll {
        $script:base = Join-Path $TestDrive 'apps'
        foreach ($f in 'Google\Chrome\Application\chrome.exe', 'Opera GX\opera.exe', 'Vivaldi\Application\vivaldi.exe') {
            [void](New-Item -ItemType File -Force -Path (Join-Path $script:base $f))
        }
    }
    It 'finds what is installed, the default first' {
        $b = Get-LucidBrowsers -Bases $script:base -Default 'VivaldiHTM.X'
        $b.Name | Should -Be @('Vivaldi', 'Google Chrome', 'Opera GX')
        $b[0].Page | Should -Be 'vivaldi://extensions'
        $b[0].Default | Should -BeTrue
    }
    It 'tells Opera and Opera GX apart' {
        (Get-LucidBrowsers -Bases $script:base -Default 'Opera GXStable' | Where-Object Default).Name | Should -Be 'Opera GX'
    }
    It 'copes with none' {
        @(Get-LucidBrowsers -Bases (Join-Path $TestDrive 'nothing') -Default '').Count | Should -Be 0
    }
    It 'reads the answer "<_>"' -ForEach '1,3', '1 3', ' 1, 3 ' {
        (Select-LucidBrowsers (Get-LucidBrowsers -Bases $script:base -Default '') $_).Name | Should -Be @('Google Chrome', 'Opera GX')
    }
    It 'takes all, or the fallback for nothing' {
        $b = Get-LucidBrowsers -Bases $script:base -Default ''
        (Select-LucidBrowsers $b 'all').Count | Should -Be 3
        (Select-LucidBrowsers $b '' @($b[1])).Name | Should -Be 'Vivaldi'
        $none = Select-LucidBrowsers $b ''
        $null -eq $none | Should -BeFalse
        $none.Count | Should -Be 0
    }
    It 'asks again for "<_>"' -ForEach '0', '4', 'x', '1,9' {
        Select-LucidBrowsers (Get-LucidBrowsers -Bases $script:base -Default '') $_ | Should -BeNullOrEmpty
    }
    It 'guides through each chosen browser, address first, then the folder' {
        $script:answers = [Collections.Queue]::new(@('7', '1,2', '', '', '', '', '', ''))
        $script:clips = @(); $script:opened = @()
        $script:early = 0
        Mock Read-Host {
            if ("$Prompt" -like '*to open Google Chrome*' -and $script:opened.Count) { $script:early++ }
            $script:answers.Dequeue()
        }
        Mock Set-Clipboard { $script:clips += "$Value" }
        Mock Start-Process { $script:opened += $FilePath }
        Mock Write-Host { }
        Connect-LucidBrowsers -Folder 'C:\x' -First $true -Ask $true -All (Get-LucidBrowsers -Bases $script:base -Default '')
        $script:clips | Should -Be @('chrome://extensions', 'C:\x', 'vivaldi://extensions', 'C:\x')
        $script:opened.Count | Should -Be 2
        $script:early | Should -Be 0
        Should -Invoke Read-Host -Times 1 -Exactly -ParameterFilter { "$Prompt" -like '*to open Google Chrome*' }
        $script:answers.Count | Should -Be 0
    }
    It 'changes nothing on Enter when LucidTab is already set up' {
        Mock Read-Host { '' }
        Mock Start-Process { }
        Mock Write-Host { }
        Connect-LucidBrowsers -Folder 'C:\x' -First $false -Ask $true -All (Get-LucidBrowsers -Bases $script:base -Default '')
        Should -Invoke Read-Host -Times 1 -Exactly
        Should -Invoke Start-Process -Times 0 -Exactly
    }
    It 'asks nothing when nobody can answer' {
        Mock Read-Host { throw 'asked' }
        Mock Write-Host { }
        { Connect-LucidBrowsers -Folder 'C:\x' -First $true -Ask $false -All @() } | Should -Not -Throw
    }
}

Describe 'Start menu entries' {
    BeforeEach {
        $script:menu = Join-Path $TestDrive ([guid]::NewGuid())
        $script:sh = New-Object -ComObject WScript.Shell
        $script:icon = 'C:\L\extension\icons\lucidtab.ico,0'
    }
    It 'have the icon' {
        Add-LucidShortcuts 'C:\L' -Menu $script:menu
        foreach ($n in 'Update LucidTab', 'Uninstall LucidTab') {
            $script:sh.CreateShortcut("$script:menu\$n.lnk").IconLocation | Should -Be $script:icon
        }
    }
    It 'get it when an older installer left it out, and removed ones stay away' {
        [void](New-Item -ItemType Directory $script:menu)
        $l = $script:sh.CreateShortcut("$script:menu\Update LucidTab.lnk"); $l.TargetPath = 'C:\Windows\notepad.exe'; $l.Save()
        Add-LucidShortcuts 'C:\L' -Menu $script:menu -Repair
        $script:sh.CreateShortcut("$script:menu\Update LucidTab.lnk").IconLocation | Should -Be $script:icon
        Test-Path "$script:menu\Uninstall LucidTab.lnk" | Should -BeFalse
    }
    It 'are not written again when nothing is missing' {
        Add-LucidShortcuts 'C:\L' -Menu $script:menu
        $f = Get-Item "$script:menu\Update LucidTab.lnk"; $f.LastWriteTime = '2020-01-01'
        Add-LucidShortcuts 'C:\L' -Menu $script:menu -Repair
        (Get-Item $f.FullName).LastWriteTime.Year | Should -Be 2020
    }
    It 'do not come back when the whole folder was removed' {
        Add-LucidShortcuts 'C:\L' -Menu $script:menu -Repair
        Test-Path $script:menu | Should -BeFalse
    }
}
