/**
 * The page's half of updating. The Windows updater replaces files in the extension folder; the browser keeps
 * running the old version until the extension reloads. Reloading closes our own pages, so it happens
 * when none are open, or when the user asks, in which case the tabs are put back.
 */
import { signal } from '@preact/signals';

export interface UpdaterStatus {
  checked: string;
  result: 'current' | 'updated' | 'error';
  message?: string;
  version?: string;
}
export const running =
  typeof chrome !== 'undefined' && chrome.runtime?.id ? chrome.runtime.getManifest().version : 'dev';
export const onDisk = signal(running);
export const updater = signal<UpdaterStatus | null>(null);
export const pending = () => onDisk.value !== running;

const readJson = async <T>(file: string): Promise<T | null> => {
  try {
    const r = await fetch(`/${file}?${Date.now()}`, { cache: 'no-store' });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
};
export async function checkDisk(): Promise<void> {
  if (running === 'dev') return;
  const [m, s] = await Promise.all([
    readJson<{ version: string }>('manifest.json'),
    readJson<UpdaterStatus>('updater-status.json'),
  ]);
  if (m?.version) onDisk.value = m.version;
  updater.value = s;
}
/** Tells the worker this page is leaving, so that it may reload once no LucidTab page is left. */
export function announceLeaving(auto: () => boolean): void {
  addEventListener('pagehide', () => {
    if (pending() && auto()) void chrome.runtime.sendMessage({ type: 'maybe-reload' }).catch(() => {});
  });
}
export const applyNow = () => chrome.runtime.sendMessage({ type: 'reload-now' });

export interface Release {
  version: string;
  url: string;
  notes: string;
}
/** Only on request: the installed updater does the regular checks. */
export async function latestRelease(): Promise<Release> {
  const r = await fetch('https://api.github.com/repos/homophobiaa/lucidtab/releases/latest', {
    credentials: 'omit',
    signal: AbortSignal.timeout(9000),
  });
  if (r.status === 403 || r.status === 429)
    throw new Error('GitHub is limiting requests from this network. Try again later.');
  if (!r.ok) throw new Error('GitHub could not be reached.');
  const d = await r.json();
  return { version: String(d.tag_name).replace(/^v/, ''), url: d.html_url, notes: d.body ?? '' };
}
export function newer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}
