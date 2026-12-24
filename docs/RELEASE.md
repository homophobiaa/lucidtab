# Releasing

1. Choose the version: patch for fixes, minor for features, major for something users must act on.
2. Set it in `package.json` (`npm version X.Y.Z --no-git-tag-version`). The manifest takes it from there.
3. Add a `## X.Y.Z - date` section to `CHANGELOG.md`. It becomes the release notes.
4. Run `npm run check`, `npm run e2e` and `npm run test:windows`. Commit and push to `main`.
5. When CI is green: `git tag vX.Y.Z`, then `git push origin vX.Y.Z`.

The release workflow repeats every check, confirms that the tag, `package.json` and the changelog agree and
that the commit is on `main`, then packages, signs, attests and publishes. Nothing else publishes. A tag
such as `v1.2.0-beta.1` makes a prerelease, which installed copies ignore.

**Withdrawing a bad release:** installed copies never go back, so publish a higher version with the fix.
Deleting the bad release only stops computers that have not updated yet.

## Rules that keep installed copies working

- Never change `key` in `public/manifest.json`. It fixes the extension ID, and with it everyone's data.
- Never change the names `release.json` and `lucidtab-X.Y.Z.zip`, or the envelope format. Old updaters read them.
- File names in the package may contain letters, digits, `_ . / -` and spaces only.
- A change to stored data needs a step in `MIGRATIONS` (`src/core/records.ts`) and a test. Never edit a shipped step.
- A new permission can make Edge disable the extension until the user accepts it. Prefer optional permissions.

## Signing key

The public half is `windows/release-key.pub`. The private half is the secret `LUCIDTAB_SIGNING_KEY` in the
GitHub environment `release`, which only `v*` tags may use, and a backup outside the repository on the
maintainer's computer at `~/.lucidtab/release-signing-key.pem`. If both are lost, no installed copy can
update by itself again, and users must run the installer. Keep a copy of the backup somewhere safe.

**Replacing the key**

1. `node scripts/new-signing-key.mjs <new path>`. Then add a second entry with the *new* public key to
   `$LucidPublicKeys` in `windows/core.ps1`, and put the old one back in `windows/release-key.pub`.
2. Release with the old key. Installed copies now trust both.
3. Later, put the new key in `release-key.pub` and in the GitHub secret, drop the extra entry, and release.

If the old key has leaked, skip the wait: change the secret, release, and ask users to run the installer
again, because their updaters still trust the old key.
