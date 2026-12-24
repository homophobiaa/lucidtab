import { describe, expect, it } from 'vitest';
import { fuzzy, matchItem } from '../src/core/fuzzy';
import { type Page, rank, steady } from '../src/core/rank';
import { fromBackup, merge, migrate, sanitize, shareable, toBackup, validRecord } from '../src/core/records';
import { DEFAULTS, isValid, KEYS, LOOK_KEYS } from '../src/core/schema';
import { arrange, reslot } from '../src/core/tiles';
import { asAddress, isTemporary, pageKey, shortTitle } from '../src/core/url';
import { identify, isStartPage } from '../src/core/which';

const DAY = 864e5;
const NOW = 1_800_000_000_000;
const page = (url: string, days: number[], title = '', perDay = 1): Page => ({
  url,
  title,
  visits: days.length * perDay,
  typed: 0,
  last: NOW - Math.min(...days) * DAY,
  times: days.flatMap((d) => Array.from({ length: perDay }, (_, i) => NOW - d * DAY - i * 1000)),
});
const span = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('schema', () => {
  it('has valid defaults', () => {
    for (const k of KEYS) expect(isValid(k, DEFAULTS[k]), k).toBe(true);
  });
  it('rejects malformed values', () => {
    expect(isValid('scCount', 9999)).toBe(false);
    expect(isValid('seCustomUrl', 'javascript:alert(%s)')).toBe(false);
    expect(isValid('wxPlace', { name: 'x', lat: 200, lon: 0 })).toBe(false);
    expect(isValid('accent', 'red;background:url(x)')).toBe(false);
  });
});

describe('records', () => {
  const a = { 's.mode': { v: 'dark', t: 5 }, 'h.x.com': { v: 'X', t: 1 } };
  const b = { 's.mode': { v: 'light', t: 9 }, 's.clock': { v: false, t: 2 } };
  it('merges per record, newest wins, in any order', () => {
    const ab = merge(a, b).doc;
    expect(ab).toEqual(merge(b, a).doc);
    expect(ab['s.mode']?.v).toBe('light');
    expect(Object.keys(ab)).toHaveLength(3);
    expect(merge(ab, b).changed).toEqual([]);
  });
  it('breaks ties the same way on both sides', () => {
    const x = { 's.mode': { v: 'dark', t: 5 } };
    const y = { 's.mode': { v: 'light', t: 5 } };
    expect(merge(x, y).doc).toEqual(merge(y, x).doc);
  });
  it('lets a deletion travel', () => {
    expect(merge(a, { 'h.x.com': { v: null, t: 3 } }).doc['h.x.com']?.v).toBeNull();
  });
  it('drops unknown, invalid and dangerous records', () => {
    const doc = sanitize(
      {
        's.nope': { v: 1, t: 1 },
        's.scCount': { v: -4, t: 1 },
        'p.a': { v: { url: 'javascript:alert(1)', title: 'x', slot: 0 }, t: 1 },
        'p.b': { v: { url: 'https://ok.dev', title: 'ok', slot: 0 }, t: 1 },
        'p.c': { v: { url: 'https://ok.dev', title: 'ok', slot: 0, icon: 'https://evil/x.png' }, t: 1 },
        __proto__x: { v: 1, t: 1 },
      },
      NOW,
    );
    expect(Object.keys(doc)).toEqual(['p.b']);
  });
  it('clamps clocks from the future and forgets old deletions', () => {
    const d = sanitize({ 's.mode': { v: 'dark', t: NOW * 2 }, 'h.a': { v: null, t: 1 } }, NOW);
    expect(d['s.mode']?.t).toBe(NOW + DAY);
    expect(d['h.a']).toBeUndefined();
  });
  it('keeps device settings on the device', () => {
    expect(shareable({ 's.seSuggest': { v: 'bing', t: 1 }, 's.mode': { v: 'dark', t: 1 } })).toEqual({
      's.mode': { v: 'dark', t: 1 },
    });
  });
  it('round-trips a backup and refuses foreign files', () => {
    const doc = { 's.mode': { v: 'dark', t: 5 } };
    expect(fromBackup(JSON.stringify(toBackup(doc))).doc).toEqual(doc);
    expect(() => fromBackup('{')).toThrow(/JSON/);
    expect(() => fromBackup('{"app":"Other"}')).toThrow(/not a LucidTab/);
    expect(() => fromBackup('{"app":"LucidTab","version":99,"records":{}}')).toThrow(/newer/);
  });
  it('runs migrations in order', () => {
    const steps = {
      1: (d: object) => ({ ...d, b: { v: 1, t: 1 } }),
      2: (d: object) => ({ ...d, c: { v: Object.keys(d).length, t: 1 } }),
    };
    expect(migrate({}, 1, steps as never, 3)).toEqual({ b: { v: 1, t: 1 }, c: { v: 1, t: 1 } });
  });
});

describe('urls', () => {
  it('tells addresses from searches', () => {
    for (const s of [
      'github.com',
      'localhost:3000',
      '192.168.1.1/admin',
      'https://a.b/c?d',
      'edge://settings',
      'поща.бг',
      'nas:8080',
      'foo.html/x',
    ])
      expect(asAddress(s), s).not.toBeNull();
    for (const s of [
      'github',
      'what is a.b',
      'node.js',
      'index.html',
      '3.14',
      'javascript:alert(1)',
      'c++',
      '999.1.1.1',
      'user@mail.com',
    ])
      expect(asAddress(s), s).toBeNull();
    expect(asAddress('localhost:3000')).toBe('http://localhost:3000/');
    expect(asAddress('github.com')).toBe('https://github.com/');
  });
  it('recognises the same page', () => {
    const k = pageKey('https://www.shop.com/a/?utm_source=x&b=1');
    expect(k).toBe('shop.com/a?b=1');
    expect(pageKey('http://shop.com/a?b=1#top')).toBe(k);
    expect(pageKey('https://mail.x.com/#/inbox')).not.toBe(pageKey('https://mail.x.com/'));
  });
  it('filters temporary pages', () => {
    for (const u of [
      'https://accounts.google.com/x',
      'https://a.com/login?next=1',
      'https://www.google.com/search?q=x',
      'https://a.com/cb?code=123',
      'https://a.com/setup.exe',
      'chrome://settings',
    ])
      expect(isTemporary(u), u).toBe(true);
    for (const u of ['https://github.com/a/b', 'https://www.google.com/', 'https://authors.com/'])
      expect(isTemporary(u), u).toBe(false);
  });
  it('shortens titles', () => {
    expect(shortTitle('GitHub · Build and ship software', 'https://github.com/')).toBe('GitHub');
    expect(shortTitle('(12) YouTube', 'https://www.youtube.com/')).toBe('YouTube');
    expect(shortTitle('Quarterly plan - Google Docs', 'https://docs.google.com/document/d/1')).toBe(
      'Quarterly plan',
    );
    expect(shortTitle('Netflix United Kingdom – Watch online', 'https://www.netflix.com/')).toBe('Netflix');
    expect(shortTitle('Welcome to Python.org', 'https://www.python.org/')).toBe('Python');
    expect(shortTitle('Are.na', 'https://www.are.na/')).toBe('Are.na');
    expect(shortTitle('Hacker News', 'https://news.ycombinator.com/')).toBe('Hacker News');
    expect(shortTitle('Just a moment...', 'https://stackoverflow.com/')).toBe('Stackoverflow');
    expect(shortTitle('403 Forbidden', 'https://www.imdb.com/')).toBe('Imdb');
    expect(shortTitle('', 'https://news.ycombinator.com/')).toBe('Ycombinator');
    expect(shortTitle('Новини от България и света', 'https://www.dnevnik.bg/')).toBe('Dnevnik');
  });
});

describe('ranking', () => {
  it('prefers habits over bursts', () => {
    const r = rank([page('https://burst.com/', [0], '', 40), page('https://habit.com/', span(12))], [], NOW);
    expect(r[0]?.url).toContain('habit');
  });
  it('lets old favourites fade', () => {
    const old = span(20).map((d) => d + 60);
    const r = rank([page('https://old.com/', old), page('https://new.com/', span(5))], [], NOW);
    expect(r[0]?.url).toContain('new.com');
  });
  it('groups a site, and gives a habitual page its own place', () => {
    const r = rank(
      [
        page('https://www.git.dev/', span(10), 'Git'),
        page('https://git.dev/me/app', span(9), 'app'),
        page('https://git.dev/x', [1]),
        page('https://git.dev/y', [2]),
      ],
      [],
      NOW,
    );
    expect(r.map((s) => s.key)).toEqual(['git.dev', 'git.dev/me/app']);
  });
  it('merges http, www and tracking variants', () => {
    const r = rank([page('http://a.com/', [1]), page('https://www.a.com/?utm_source=q', [0])], [], NOW);
    expect(r).toHaveLength(1);
    expect(r[0]?.url).toMatch(/^https/);
  });
  it('works from the browser list alone', () => {
    const r = rank([], [{ url: 'https://office.com/', title: 'Office' }], NOW);
    expect(r[0]?.title).toBe('Office');
  });
  it('holds positions until clearly overtaken', () => {
    const s = (key: string, score: number) => ({ key, score, url: '', title: '' });
    expect(steady([s('b', 11), s('a', 10)], ['a', 'b']).map((x) => x.key)).toEqual(['a', 'b']);
    expect(steady([s('b', 20), s('a', 10)], ['a', 'b']).map((x) => x.key)).toEqual(['b', 'a']);
    expect(steady([s('c', 99), s('a', 10)], ['a', 'b']).map((x) => x.key)).toEqual(['c', 'a']);
  });
});

describe('tiles', () => {
  const auto = ['a', 'b', 'c', 'd'].map((k) => ({ key: `${k}.com`, url: `https://${k}.com/`, title: k }));
  const none = () => false;
  const pin = (url: string, slot: number, group?: string) => ({ url, title: 'p', slot, group });
  it('leads with pins and keeps the rest automatic', () => {
    const t = arrange({ x: pin('https://c.com', 0) }, auto, { count: 3, order: 'auto', hidden: none });
    expect(t.map((x) => x.url)).toEqual(['https://c.com', 'https://a.com/', 'https://b.com/']);
  });
  it('holds manual slots while others flow around', () => {
    const t = arrange({ x: pin('https://z.com', 2) }, auto, { count: 4, order: 'manual', hidden: none });
    expect(t.map((x) => x.key)).toEqual(['a.com', 'b.com', 'pin:x', 'c.com']);
  });
  it('never drops a pin that sits past the end', () => {
    const t = arrange({ x: pin('https://z.com', 40) }, auto, { count: 3, order: 'manual', hidden: none });
    expect(t.map((x) => x.key)).toEqual(['a.com', 'b.com', 'pin:x']);
  });
  it('backfills hidden sites', () => {
    const t = arrange({}, auto, { count: 2, order: 'auto', hidden: (k) => k === 'a.com' });
    expect(t.map((x) => x.key)).toEqual(['b.com', 'c.com']);
  });
  it('separates groups', () => {
    const pins = { x: pin('https://z.com', 0, 'work'), y: pin('https://y.com', 0) };
    expect(arrange(pins, auto, { count: 9, order: 'auto', hidden: none, group: 'work' })).toHaveLength(1);
  });
  it('computes slots after a drop', () => {
    const t = arrange({ x: pin('https://z.com', 0) }, auto, { count: 4, order: 'manual', hidden: none });
    expect(reslot(t, t[3]!, 1, 'n')).toEqual({ x: 0, n: 1 });
  });
});

describe('fuzzy', () => {
  it('matches and ranks', () => {
    expect(fuzzy('gh', 'GitHub')).not.toBeNull();
    expect(fuzzy('xyz', 'GitHub')).toBeNull();
    expect(fuzzy('git', 'GitHub')!.score).toBeGreaterThan(fuzzy('git', 'Legit')!.score);
    expect(matchItem('repo lucid', 'LucidTab', 'github.com/x/repo')).not.toBeNull();
  });
});

describe('which browser', () => {
  const UA = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
  it.each([
    ['Edge', `${UA} Edg/159.0`, ['Microsoft Edge', 'Chromium'], false],
    ['Chrome', UA, ['Google Chrome', 'Chromium'], false],
    ['Brave', UA, ['Brave', 'Chromium'], true],
    ['Opera', `${UA} OPR/142.0`, ['Opera', 'Chromium'], false],
    ['Opera GX', `${UA} OPR/142.0`, ['Opera GX', 'Chromium'], false],
    ['Vivaldi', UA, ['Vivaldi', 'Chromium'], false],
    ['', UA, ['Chromium'], false],
  ])('recognises %s', (name, ua, brands, brave) => {
    expect(identify(ua, brands, brave).name).toBe(name);
  });
  it('recognises Vivaldi in disguise', () => {
    expect(identify(UA, ['Google Chrome', 'Chromium'], false, true).name).toBe('Vivaldi');
  });
  it('never puts a wrong name in a sentence', () => {
    expect(identify(UA, ['Chromium']).subject).toBe('Your browser');
  });
  it('takes only fresh start pages in Opera', () => {
    expect(['chrome://startpageshared/', 'chrome://startpage/', 'opera://startpage'].every(isStartPage)).toBe(
      true,
    );
    expect(['chrome://startpage/#', 'https://startpage.com/', undefined].some(isStartPage)).toBe(false);
  });
});

describe('saved looks', () => {
  const look = { name: 'Work', at: 1, s: { preset: 'editorial' } };
  it('accepts a look and its removal, and nothing malformed', () => {
    expect(validRecord('l.a', { v: look, t: 1 })).toBe(true);
    expect(validRecord('l.a', { v: null, t: 1 })).toBe(true);
    for (const v of [
      { ...look, name: '' },
      { ...look, name: 'x'.repeat(41) },
      { ...look, s: [] },
      { ...look, at: '1' },
      { ...look, s: { x: 'y'.repeat(4000) } },
    ])
      expect(validRecord('l.a', { v, t: 1 })).toBe(false);
  });
  it('keeps settings of a newer version in the record', () => {
    const v = { ...look, s: { preset: 'lucid', later: 1 } };
    expect(sanitize({ 'l.a': { v, t: 1 } })['l.a']?.v).toEqual(v);
  });
  it('covers looks but not eyesight or shortcuts', () => {
    expect(LOOK_KEYS).toContain('bgLivePull');
    expect(LOOK_KEYS).toContain('grain');
    for (const k of ['textScale', 'scCount', 'saveBattery']) expect(LOOK_KEYS).not.toContain(k);
  });
});
