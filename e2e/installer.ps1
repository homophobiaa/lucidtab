#Requires -Version 7.4
<#
  Installs, updates and uninstalls the published LucidTab for real: real console windows, typed answers, the real
  task, Start menu and browsers. It changes the account it runs in, so it only runs on GitHub's throwaway machines.
#>
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'This installs and removes LucidTab for real. It only runs on GitHub Actions.' }
$ErrorActionPreference = 'Stop'
$repo = 'homophobiaa/lucidtab'
$root = Join-Path $env:LOCALAPPDATA 'LucidTab'
$ext = Join-Path $root 'extension'
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'LucidTab'
$task = 'LucidTab Update'
$out = (New-Item -ItemType Directory -Force 'installer-screens').FullName
$script:failed = 0; $script:passed = 0

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Text;
public static class Con {
  [StructLayout(LayoutKind.Explicit, Size = 20)] struct Rec {
    [FieldOffset(0)] public ushort Type; [FieldOffset(4)] public int Down; [FieldOffset(8)] public ushort Repeat;
    [FieldOffset(10)] public ushort Key; [FieldOffset(12)] public ushort Scan; [FieldOffset(14)] public ushort Ch;
    [FieldOffset(16)] public uint Ctrl; }
  [StructLayout(LayoutKind.Sequential)] struct Info {
    public short W, H, X, Y; public ushort Attr; public short L, T, R, B, MW, MH; }
  [DllImport("kernel32", SetLastError = true)] static extern bool AttachConsole(uint pid);
  [DllImport("kernel32")] static extern bool FreeConsole();
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern IntPtr CreateFileW(string n, uint a, uint s, IntPtr p, uint c, uint f, IntPtr t);
  [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32", SetLastError = true)] static extern bool WriteConsoleInputW(IntPtr h, Rec[] r, uint n, out uint w);
  [DllImport("kernel32")] static extern bool GetConsoleScreenBufferInfo(IntPtr h, out Info i);
  [DllImport("kernel32", CharSet = CharSet.Unicode)]
  static extern bool ReadConsoleOutputCharacterW(IntPtr h, StringBuilder b, uint n, uint at, out uint read);
  [DllImport("kernel32")] static extern bool AllocConsole();
  // Back to the console this test started in, which programs run from here need.
  static void Home() { FreeConsole(); if (!AttachConsole(0xFFFFFFFF)) AllocConsole(); }
  static IntPtr Open(uint pid, string name) {
    FreeConsole();
    if (!AttachConsole(pid)) { Home(); return IntPtr.Zero; }
    return CreateFileW(name, 0xC0000000, 3, IntPtr.Zero, 3, 0, IntPtr.Zero);
  }
  public static string Read(uint pid) {
    var h = Open(pid, "CONOUT$"); if (h == IntPtr.Zero) return "";
    var s = new StringBuilder(); Info i; uint n;
    GetConsoleScreenBufferInfo(h, out i);
    for (int y = 0; y <= i.Y; y++) {
      var b = new StringBuilder(i.W + 1);
      ReadConsoleOutputCharacterW(h, b, (uint)i.W, (uint)(y << 16), out n);
      s.AppendLine(b.ToString(0, Math.Min((int)n, b.Length)).TrimEnd());
    }
    CloseHandle(h); Home(); return s.ToString();
  }
  public static bool Type(uint pid, string text) {
    var h = Open(pid, "CONIN$"); if (h == IntPtr.Zero) return false;
    var r = new Rec[text.Length * 2]; uint n;
    for (int i = 0; i < r.Length; i++) {
      char c = text[i / 2];
      r[i] = new Rec { Type = 1, Down = i % 2 == 0 ? 1 : 0, Repeat = 1, Key = (ushort)(c == '\r' ? 13 : 0), Ch = c };
    }
    bool ok = WriteConsoleInputW(h, r, (uint)r.Length, out n);
    CloseHandle(h); Home(); return ok;
  }
}
'@

function Test-That {
    param([string]$Name, $Ok, [string]$Detail = '')
    if ($Ok) { $script:passed++ } else { $script:failed++ }
    Write-Output "$($Ok ? '  ok  ' : ' FAIL ') $Name$($Detail ? " ($Detail)" : '')"
}
function Save-Screen {
    param([string]$Name)
    $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds
    $m = [Drawing.Bitmap]::new($b.Width, $b.Height)
    [Drawing.Graphics]::FromImage($m).CopyFromScreen(0, 0, 0, 0, $m.Size)
    $m.Save("$out\$Name.png")
}
# Waits until the window shows the text after the last answer. The window scrolls, so its last words mark the place.
$script:seen = ''
function Wait-Text {
    param([int]$Id, [string]$Text, [int]$Seconds = 60)
    $end = (Get-Date).AddSeconds($Seconds)
    do {
        $all = [Con]::Read($Id)
        $flat = $all -replace '\s+', ' '
        $at = $script:seen ? $flat.LastIndexOf($script:seen) : 0
        if ($at -ge 0 -and $flat.Substring($at + $script:seen.Length).Contains($Text)) { return $true }
        Start-Sleep -Milliseconds 300
    } while ((Get-Date) -lt $end -and (Get-Process -Id $Id -ErrorAction Ignore))
    Write-Host "---- waited for '$Text', the window shows:`n$all"
    $false
}
function Send-Line {
    param([int]$Id, [string]$Text)
    $flat = (([Con]::Read($Id)) -replace '\s+', ' ').TrimEnd()
    $script:seen = $flat.Substring([Math]::Max(0, $flat.Length - 150))
    [void][Con]::Type($Id, "$Text`r")
}
function Wait-Gone { param([int]$Id, [int]$Seconds = 30) $p = Get-Process -Id $Id -ErrorAction Ignore; -not $p -or $p.WaitForExit($Seconds * 1000) }
function Get-Entry { param([string]$Name) (New-Object -ComObject WScript.Shell).CreateShortcut("$menu\$Name.lnk") }
# Opens a Start menu entry the way a click does, and finds the window it made.
function Open-Entry {
    param([string]$Name, [string]$Script)
    $script:seen = ''
    $old = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'").ProcessId
    Invoke-Item "$menu\$Name.lnk"
    foreach ($i in 1..40) {
        $p = Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'" |
            Where-Object { $_.ProcessId -notin $old -and $_.CommandLine -like "*$Script*" } | Select-Object -First 1
        if ($p) { return [int]$p.ProcessId }
        Start-Sleep -Milliseconds 250
    }
    throw "$Name did not start."
}
function Test-Installed {
    param([string]$Version)
    Test-That 'the files are in place' ((Get-Content "$ext\manifest.json" | ConvertFrom-Json).version -eq $Version) $Version
    Test-That 'the update task exists' (Get-ScheduledTask -TaskName $task -ErrorAction Ignore)
    foreach ($n in 'Update LucidTab', 'Uninstall LucidTab') {
        $l = Get-Entry $n
        $script = [regex]::Match($l.Arguments, '-File "([^"]+)"').Groups[1].Value
        Test-That "$n points to things that exist, with an icon" (
            (Test-Path $l.TargetPath) -and (Test-Path $script) -and (Test-Path ($l.IconLocation -replace ',0$'))) $l.TargetPath
    }
}

$latest = (gh release view --repo $repo --json tagName -q .tagName).TrimStart('v')
$here = (New-Item -ItemType Directory -Force (Join-Path $env:RUNNER_TEMP 'My Downloads')).FullName
gh release download "v$latest" --repo $repo --dir $here --pattern 'install.ps1' --pattern 'Install-LucidTab.bat'
foreach ($f in 'install.ps1', 'Install-LucidTab.bat') { Set-Content "$here\$f" -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3" }

Write-Output "`n== Double-click installer, LucidTab $latest"
# Not the .bat itself: Windows would ask about a downloaded file, which is Windows' window, not ours.
$bat = Start-Process cmd.exe -ArgumentList "/c `"`"$here\Install-LucidTab.bat`"`"" -PassThru
$id = $bat.Id
Test-That 'it reaches the question' (Wait-Text $id 'Enter for' 120)
$text = [Con]::Read($id) -replace '\s+', ' '
Test-That 'Edge and Chrome are offered' ($text -match '\d Microsoft Edge' -and $text -match '\d Google Chrome')
Save-Screen '1-question'
Test-Installed $latest
Send-Line $id '1,9'
Test-That 'a wrong number is asked again' (Wait-Text $id 'Please type numbers from 1 to')
Send-Line $id 'all'
$count = [regex]::Matches(($text -replace '.*Where do you want LucidTab\?'), ' \d (Microsoft Edge|Google Chrome|Brave|Vivaldi|Opera GX|Opera|Chromium)').Count
foreach ($n in 1..$count) {
    if ([version]$latest -ge '1.3.0') {
        Test-That "browser ${n}: the steps come first" (Wait-Text $id 'Press Enter to open')
        Send-Line $id ''
    }
    Test-That "browser ${n}: first steps" (Wait-Text $id 'Press Enter here when that is done')
    $page = Get-Clipboard
    Test-That "browser ${n}: the address is on the clipboard" ($page -match '^(edge|chrome|brave|vivaldi|opera)://extensions$') $page
    Start-Sleep 5
    Test-That "browser ${n}: it opened" (Get-Process ($page -like 'edge*' ? 'msedge' : 'chrome') -ErrorAction Ignore | Where-Object MainWindowHandle)
    Save-Screen "2-browser-$n"
    Send-Line $id ''
    Test-That "browser ${n}: the folder" (Wait-Text $id 'Press Enter here to finish')
    Test-That "browser ${n}: the folder is on the clipboard" ((Get-Clipboard) -eq $ext)
    Send-Line $id ''
}
Test-That 'it says it is done' (Wait-Text $id 'Done. Run this again')
Save-Screen '3-done'
# Windows throws away keys pressed before this prompt.
[void](Wait-Text $id 'Press any key'); Start-Sleep 1
[void][Con]::Type($id, ' ')
Test-That 'the window closes on a key' (Wait-Gone $id)

Write-Output "`n== In use"
$o = node e2e/installed.mjs $ext
Test-That 'Edge opens it as the new tab' ($LASTEXITCODE -eq 0 -and $o -match [regex]::Escape($latest)) "$o"
# An older version, as far as the updater can tell.
$m = Get-Content "$ext\manifest.json" -Raw
Set-Content "$ext\manifest.json" ($m -replace "`"version`": `"$([regex]::Escape($latest))`"", '"version": "1.0.0"') -NoNewline
Start-ScheduledTask -TaskName $task
foreach ($i in 1..60) {
    Start-Sleep 1
    if ((Get-Content "$ext\manifest.json" -ErrorAction Ignore | ConvertFrom-Json).version -eq $latest -and
        (Get-ScheduledTask -TaskName $task).State -eq 'Ready') { break }
}
$r = Get-ScheduledTaskInfo -TaskName $task
Test-That 'the task updates an old version by itself' ((Get-Content "$ext\manifest.json" | ConvertFrom-Json).version -eq $latest -and $r.LastTaskResult -eq 0) "result $($r.LastTaskResult)"
$id = Open-Entry 'Update LucidTab' 'update.ps1'
Test-That 'Update LucidTab says it is up to date' (Wait-Text $id "LucidTab $latest is up to date.")
Save-Screen '4-update'
Send-Line $id ''
Test-That 'and closes on Enter' (Wait-Gone $id)

Write-Output "`n== Uninstall, second thoughts"
$id = Open-Entry 'Uninstall LucidTab' 'uninstall.ps1'
Test-That 'it explains and asks' (Wait-Text $id 'Type yes to continue')
Save-Screen '5-uninstall'
Send-Line $id 'no'
Test-That 'it closes' (Wait-Gone $id)
Test-Installed $latest

Write-Output "`n== Uninstall, with a file of the user's own in the folder"
Set-Content "$root\notes.txt" 'mine'
$id = Open-Entry 'Uninstall LucidTab' 'uninstall.ps1'
[void](Wait-Text $id 'Type yes to continue')
Send-Line $id 'yes'
Test-That 'it says what it left' (Wait-Text $id 'because it holds other files')
Test-That 'it finishes' (Wait-Text $id 'Press Enter to close')
Save-Screen '6-uninstalled'
Send-Line $id ''
Test-That 'and closes on Enter' (Wait-Gone $id)
Test-That 'only that file is left' (((Get-ChildItem $root -Recurse -Force).Name -join ',') -eq 'notes.txt')
Test-That 'the task is gone' (-not (Get-ScheduledTask -TaskName $task -ErrorAction Ignore))
Test-That 'the Start menu entries are gone' (-not (Test-Path $menu))

Write-Output "`n== One-line installer again, then uninstall while a browser uses it"
$script:seen = ''
$line = "irm https://github.com/$repo/releases/latest/download/install.ps1 | iex; Read-Host 'END'"
$p = Start-Process pwsh -ArgumentList '-NoProfile', '-Command', "`"$line`"" -PassThru
Test-That 'it reaches the question' (Wait-Text $p.Id 'Enter for' 120)
Send-Line $p.Id ''
if ([version]$latest -ge '1.3.0') { [void](Wait-Text $p.Id 'Press Enter to open'); Send-Line $p.Id '' }
[void](Wait-Text $p.Id 'Press Enter here when that is done'); Send-Line $p.Id ''
[void](Wait-Text $p.Id 'Press Enter here to finish'); Send-Line $p.Id ''
Test-That 'Enter alone sets up one browser' (Wait-Text $p.Id 'Done. Run this again')
Send-Line $p.Id ''; [void](Wait-Gone $p.Id)
Test-Installed $latest
Test-That 'the file of the user is still there' ((Get-Content "$root\notes.txt") -eq 'mine')
Move-Item "$root\notes.txt" $env:RUNNER_TEMP
$log = Join-Path $env:RUNNER_TEMP 'held.txt'
$held = Start-Process node -ArgumentList 'e2e/installed.mjs', "`"$ext`"", '25' -PassThru -NoNewWindow -RedirectStandardOutput $log
foreach ($i in 1..60) { if ((Get-Content $log -ErrorAction Ignore) -match 'new tab is') { break }; Start-Sleep -Milliseconds 500 }
Test-That 'Edge has it open' ((Get-Content $log) -match 'new tab is' -and -not $held.HasExited)
$id = Open-Entry 'Uninstall LucidTab' 'uninstall.ps1'
[void](Wait-Text $id 'Type yes to continue')
Send-Line $id 'yes'
Test-That 'it finishes' (Wait-Text $id 'Press Enter to close')
Send-Line $id ''; [void](Wait-Gone $id)
Test-That 'nothing is left' (-not (Test-Path $root) -and -not (Test-Path $menu) -and -not (Get-ScheduledTask -TaskName $task -ErrorAction Ignore)) "$(Get-ChildItem $root -Recurse -Force -ErrorAction Ignore)"
[void]$held.WaitForExit(40000)

Write-Output "`n$script:passed passed, $script:failed failed"
exit [int]($script:failed -gt 0)
