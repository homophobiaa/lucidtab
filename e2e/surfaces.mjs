/**
 * Screenshots of the smaller surfaces: popup, dialogs, empty profile, every settings page.
 * Run shots.mjs first; this reuses the copy of the demo profile that it leaves in the temp folder.
 */
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, setSettings, sleep, URLS } from './edge.mjs';

const out = process.argv[2] ?? '.tmp/surfaces';
mkdirSync(out, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const byText = async (p, sel, text) => {
  for (const e of await p.$$(sel))
    if ((await e.evaluate((x) => x.textContent.trim())).startsWith(text)) return e.click();
};
async function filled() {
  const s = await launch({ profile: join(tmpdir(), 'lt-shot-0'), size: [1440, 860] });
  const p = await s.page();
  await sleep(800);
  await setSettings(p, {
    climate: 'dawn',
    'g.w': { name: 'Work', order: 0 },
    'g.r': { name: 'Reading', order: 1 },
    'p.a': { url: 'https://github.com/', title: 'GitHub', slot: 0 },
    'h.x.example': 'Example',
  });
  await p.reload();
  await sleep(1300);
  await p.click('.tile > a', { button: 'right' });
  await sleep(300);
  await byText(p, '[role="menuitem"]', 'Edit');
  await sleep(700);
  await shot(p, '1-dialog');
  await p.keyboard.press('Escape');
  await sleep(400);
  await (await p.$$('.tile > a'))[5].focus();
  await p.keyboard.press('Delete');
  await sleep(700);
  await shot(p, '2-groups-toast');
  await p.click('.toolbar nav button:last-child');
  await sleep(700);
  const pages = ['Shortcuts', 'Search', 'Clock', 'Keyboard', 'Motion', 'Sync', 'Privacy', 'Updates'];
  for (const [i, n] of pages.entries()) {
    await byText(p, '.settings nav button', n);
    await sleep(500);
    await shot(p, `${i + 3}-${n.toLowerCase()}`);
  }
  await s.close();
}
async function empty() {
  const s = await launch({ size: [1440, 860] });
  const p = await s.page();
  await sleep(1800);
  await shot(p, '0-empty');
  const q = await s.page(URLS.popup);
  await q.setViewport({ width: 560, height: 480 });
  await sleep(700);
  await shot(q, '9-popup');
  await s.close();
}
await Promise.all([filled(), empty()]);
console.log('done');
