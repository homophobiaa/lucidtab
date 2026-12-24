# Updates

```
version tag -> GitHub Actions: test, build, sign -> GitHub Release
            -> scheduled task on your computer: check, verify, swap folder
            -> LucidTab page notices, extension reloads
```

## When

A task named **LucidTab Update** runs two minutes after you sign in and every four hours. It checks, and
exits; nothing stays running. To check now, run **Update LucidTab** from the Start menu.

## What a check does

1. Downloads `release.json` (under 1 kB) and verifies its signature. If the version is not newer, it stops.
2. Downloads the package to a staging folder. Checks size, SHA-256, every path, and the extension's name,
   version, ID and files.
3. Renames `extension` to `previous` and the staged folder to `extension`. If the second step fails, the first
   is undone. If the computer lost power in between, the next run restores it.
4. Replaces its own scripts and writes `updater-status.json`, which LucidTab settings displays.

Any failure leaves the working version in place, writes one line to `updater.log`, and shows the reason
under **Updates** in LucidTab settings. The next check tries again. It does not use the GitHub API, so API
rate limits do not apply; if GitHub refuses requests anyway, the check ends and waits for the next.

Stable releases only: GitHub's *latest* never points at a prerelease, and the updater refuses one.

## How the browser takes it over

The browser keeps running the old version until the extension reloads. Tested in Edge, Chrome and Opera: a reload picks up new
files, a new manifest and a new worker, and keeps all data. It also closes LucidTab's own pages. So:

- **On its own:** when the last LucidTab page closes or navigates elsewhere, the extension reloads. You see nothing.
- **Update now**, in Settings: reloads at once and puts your LucidTab tabs back.
- **Restarting the browser** does it too.

Other tabs are never touched. If a future version needs a new permission, a browser may ask you to accept it.

Turn off **Apply updates on their own** in Settings to decide the moment yourself. To stop checks, disable
the task in Task Scheduler.

Several browsers can load the same folder. Each takes the update over by itself.
