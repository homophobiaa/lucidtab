/**
 * Optional sync through a folder the user already syncs (OneDrive, Dropbox, a network share). A
 * fallback for computers where the browser does not sync data of unpacked extensions. One small JSON file,
 * same records and merge as browser sync, no service of our own.
 */
import { signal } from '@preact/signals';
import { dropFile, getFile, putFile } from './db';
import { type Doc, fromBackup, merge, shareable, toBackup } from './records';
import { absorb, doc, onLocalChange } from './state';

const FILE = 'lucidtab-sync.json';
type Dir = FileSystemDirectoryHandle & {
  queryPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
};
export const folder = signal<{
  name: string;
  state: 'off' | 'ok' | 'ask' | 'error';
  message?: string;
  at?: number;
}>({
  name: '',
  state: 'off',
});
let dir: Dir | undefined;

export async function exchange(d: FileSystemDirectoryHandle): Promise<void> {
  const file = await d.getFileHandle(FILE, { create: true });
  const raw = await (await file.getFile()).text();
  let theirs: Doc = {};
  if (raw.trim()) {
    const parsed = JSON.parse(raw);
    // Deletions matter here, so keep them although a plain backup leaves them out.
    theirs = fromBackup(JSON.stringify(parsed)).doc;
  }
  absorb(theirs);
  const { changed } = merge(theirs, shareable(doc.value));
  if (changed.length || !raw.trim()) {
    const w = await file.createWritable();
    await w.write(JSON.stringify({ ...toBackup({}), records: shareable(doc.value) }, null, 1));
    await w.close();
  }
}

async function run(): Promise<void> {
  if (!dir) return;
  try {
    await exchange(dir);
    folder.value = { name: dir.name, state: 'ok', at: Date.now() };
  } catch (e) {
    folder.value = { name: dir.name, state: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

let timer = 0;
export async function connectFolder(): Promise<void> {
  onLocalChange(() => {
    clearTimeout(timer);
    if (folder.value.state === 'ok') timer = window.setTimeout(run, 1500);
  });
  dir = await getFile<Dir>('sync-folder').catch(() => undefined);
  if (!dir) return;
  const p = (await dir.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
  if (p === 'granted') await run();
  else folder.value = { name: dir.name, state: 'ask' };
}
export async function chooseFolder(): Promise<void> {
  const w = window as unknown as { showDirectoryPicker(o: object): Promise<Dir> };
  dir = await w.showDirectoryPicker({ id: 'lucidtab-sync', mode: 'readwrite', startIn: 'documents' });
  await putFile('sync-folder', dir);
  await run();
}
export async function reconnectFolder(): Promise<void> {
  if (dir && (await dir.requestPermission?.({ mode: 'readwrite' })) === 'granted') await run();
}
export async function forgetFolder(): Promise<void> {
  dir = undefined;
  await dropFile('sync-folder');
  folder.value = { name: '', state: 'off' };
}
