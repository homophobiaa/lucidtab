# Installation

## Needs

- Windows 10 (1809) or 11, and Microsoft Edge.
- PowerShell 7.4 or newer. If you do not have it: `winget install --id Microsoft.PowerShell --source winget`
- No administrator rights.

## Install

**One line**, in PowerShell 7:

```powershell
irm https://github.com/homophobiaa/lucidtab/releases/latest/download/install.ps1 | iex
```

**Or by double-click:** download `install.ps1` and `Install-LucidTab.bat` from the
[latest release](https://github.com/homophobiaa/lucidtab/releases/latest) into one folder and open the
`.bat` file. Windows may warn about a file from the internet.

The installer downloads the release, checks its signature, puts it in `%LOCALAPPDATA%\LucidTab`, adds a
scheduled task for updates, and adds **Update LucidTab** and **Uninstall LucidTab** to the Start menu.

## The one step in Edge

Edge only lets a person load an extension from a folder, so this part is yours, once:

1. Open `edge://extensions` (the installer opens it).
2. Turn on **Developer mode**, and leave it on. Edge disables unpacked extensions without it.
3. Choose **Load unpacked**.
4. Paste the folder from your clipboard into the address bar of the window, press Enter, then **Select Folder**.
   It is `%LOCALAPPDATA%\LucidTab\extension`.
5. Open a new tab. If Edge asks whether to keep the change, choose **Keep it**.

Do this again for each Edge profile that should have LucidTab. They share one updated folder.

## Settings on several computers

Install on each computer as above. Then, in LucidTab settings under **Sync and backup**, either:

- **Browser sync**: nothing to do if Edge carries it over. Sign in and turn on extension sync in Edge. This
  has not been confirmed for extensions loaded from a folder.
- **Sync folder**: choose the same OneDrive or Dropbox folder on each computer. Edge may ask for
  permission again after a restart.
- **Backup file**: **Save file** on one, **Open file** on the other.

Pictures and videos you added, the updater setting and browsing data are not carried over.

## Remove

1. To keep your settings: LucidTab settings, **Sync and backup**, **Save file**.
2. In `edge://extensions`, choose **Remove** on LucidTab. Edge's own new tab page returns.
3. Run **Uninstall LucidTab** from the Start menu. It removes the task, the Start menu entries and the folder.

## If something is wrong

| What you see | What to do |
|---|---|
| Edge's own new tab page | Check that Developer mode is on and LucidTab is enabled in `edge://extensions` |
| LucidTab is listed with an error | Run the installer again. It repairs files and keeps your data |
| Settings says the updater is not reporting | Run **Update LucidTab** from the Start menu, or the installer |
| "running scripts is disabled" | Your organisation's policy blocks scripts, and the updater needs them |

The log is `%LOCALAPPDATA%\LucidTab\updater.log`.
