# Security

Please report a vulnerability privately through
[GitHub security advisories](https://github.com/homophobiaa/lucidtab/security/advisories/new). Only the
latest release is supported.

## What protects an update

1. **Fixed source.** The updater only accepts `https://github.com/homophobiaa/lucidtab/releases/...`, and
   only follows redirects to GitHub's own download hosts. Nothing on the computer can point it elsewhere.
2. **Authenticity.** `release.json` carries an ECDSA P-256 signature. The matching public key was
   installed with the updater. A release that is not signed by that key is refused.
3. **Integrity.** The signed text contains the size and SHA-256 of the package. A checksum alone only shows
   that a file arrived intact; whoever can replace a file could replace its checksum. The signature is what
   shows where it came from.
4. **Shape.** Every path in the archive is checked before anything is written, and the extension must have
   the right name, version, ID and files.
5. **No downgrade.** An older version is never installed.
6. **Rollback.** The previous version is kept and goes back if the new one cannot be put in place.

## What happens if something is compromised

- **Someone can edit release files.** They cannot sign, so installed copies refuse the result. They could
  withhold updates; Settings shows when the last successful check was.
- **Someone can push code.** The signing key is in a GitHub environment that only version tags may use. A
  person with permission to push tags could still publish a signed release. This is the main remaining
  risk; two-factor authentication on the account is the defence, and each release has a
  [build attestation](https://github.com/homophobiaa/lucidtab/attestations) that shows which commit made it.
- **The signing key leaks.** Follow *Replacing the key* in [docs/RELEASE.md](docs/RELEASE.md).
- **The first install** trusts GitHub over HTTPS, because no key is on the computer yet.

You can check any release file yourself:

```powershell
gh attestation verify .\lucidtab-1.0.0.zip --repo homophobiaa/lucidtab
```

The updater runs as you, without administrator rights. Someone who can already change files in your
profile can change LucidTab too, as with any per-user program.

## The extension

The browser's default content security policy applies. No remote code, no `eval`, no host permissions, no content
scripts. Imported files and synced data are validated record by record; `javascript:` and `data:`
addresses are refused.
