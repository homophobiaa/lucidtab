/** Loads an installed copy in Edge and checks its new tab. node e2e/installed.mjs <folder> [seconds to stay open] */
import { launch, sleep } from './edge.mjs';

const [folder, stay = '0'] = process.argv.slice(2);
const s = await launch({ ext: folder });
const p = await s.page('chrome://newtab/');
await p.waitForSelector('.stage', { timeout: 10_000 });
console.log(`new tab is LucidTab ${await p.evaluate(() => chrome.runtime.getManifest().version)}`);
await sleep(+stay * 1000);
await s.close();
if (s.errors.length) console.log(s.errors);
process.exit(s.errors.length ? 1 : 0);
