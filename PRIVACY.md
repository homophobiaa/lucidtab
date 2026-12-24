# Privacy

LucidTab has no server, no account and no analytics. A default new tab page makes **no network request**;
an automated test checks this for every look.

## What stays on your computer

History, favorites, open tabs and recently closed tabs are read through the browser's extension APIs, used to
rank shortcuts and answer searches, and not sent anywhere. The ranked list (site address, title, score) is
cached in the extension's own storage. Pictures and videos you choose stay there too.

## What can leave, and only if you turn it on

| Feature | Goes to | What is sent |
|---|---|---|
| Weather (off by default) | Open-Meteo | Coordinates rounded to about a kilometre, at most every 30 minutes; the name you type when looking up a place |
| Online suggestions (off) | The provider you choose | What you type in the search field |
| Larger site icons (off) | The sites in your shortcuts | An ordinary icon request |
| Browser sync (on) | Your browser account, by the browser | Settings, pins, groups, hidden sites. No history or pictures |
| Sync folder (off) | A folder you choose | The same as browser sync |
| Check button in Updates | GitHub | An ordinary web request |

Searching sends your words to the search engine, as in any browser. Search goes through the browser, so your
default engine is respected.

The scheduled updater contacts `github.com` when you sign in and every four hours. It sends no identifier.

## Permissions

| Permission | Why |
|---|---|
| `history`, `topSites` | Rank shortcuts, search history, remove an entry when you ask |
| `bookmarks` | Search bookmarks |
| `tabs`, `sessions` | Find, switch to and close tabs; restore closed ones |
| `search` | Search with the browser's default engine |
| `favicon` | Show site icons from the browser's own cache |
| `geolocation` | Only when you press **Use my location** for the weather. Rounded to about a kilometre |
| `storage`, `unlimitedStorage` | Settings, and your own backgrounds |

There are no host permissions: LucidTab cannot read or change web pages. The browser asks separately if you turn
on online suggestions.

## Removing everything

Remove LucidTab on the browser's extensions page. The browser deletes its storage. Then run **Uninstall LucidTab**.

## The demo website

The [demo](https://homophobiaa.github.io/lucidtab/) runs on example sites. It reads nothing from your browser and has no
analytics. What you change there stays in your browser's storage for that page. GitHub hosts it and, like any host, sees
your request; [its privacy statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) applies.
