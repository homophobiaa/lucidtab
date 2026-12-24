/** Builds a reusable demo profile by visiting well-known public sites, so icons and titles are real. */
import { launch, sleep, URLS } from './edge.mjs';

const SITES =
  process.argv.length > 2
    ? process.argv.slice(2)
    : [
        'github.com',
        'www.youtube.com',
        'www.wikipedia.org',
        'news.ycombinator.com',
        'developer.mozilla.org',
        'www.figma.com',
        'stackoverflow.com',
        'www.reddit.com',
        'open.spotify.com',
        'www.notion.com',
        'linear.app',
        'vercel.com',
        'www.theverge.com',
        'www.bbc.com',
        'www.netflix.com',
        'www.twitch.tv',
        'www.dropbox.com',
        'archive.org',
        'www.nasa.gov',
        'www.typescriptlang.org',
        'nodejs.org',
        'www.apple.com',
        'www.shopify.com',
        'arstechnica.com',
        'www.imdb.com',
        'www.are.na',
        'www.mozilla.org',
        'www.python.org',
      ];
const s = await launch({ profile: '.tmp/demo-profile' });
const queue = [...SITES];
await Promise.all(
  Array.from({ length: 7 }, async () => {
    const p = await s.browser.newPage();
    while (queue.length) {
      const site = queue.shift();
      try {
        await p.goto(`https://${site}/`, { waitUntil: 'domcontentloaded', timeout: 9000 });
        await sleep(process.argv.length > 2 ? 6000 : 1300);
      } catch (e) {
        console.log(site, e.message.slice(0, 60));
      }
    }
    await p.close();
  }),
);
const p = await s.page(URLS.page);
await p.evaluate(async (sites) => {
  for (const [i, x] of sites.entries())
    for (let n = 0; n < (i < 8 ? 3 : i < 18 ? 2 : 1); n++)
      await chrome.history.addUrl({ url: `https://${x}/` });
}, SITES);
console.log(
  await p.evaluate(async () =>
    (await chrome.history.search({ text: '', maxResults: 100 }))
      .map((h) => `${h.title} | ${h.url}`)
      .join('\n'),
  ),
);
await sleep(500);
await s.close();
