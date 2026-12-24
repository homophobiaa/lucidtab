/** Small promise wrapper over IndexedDB for files that do not fit elsewhere: images, video, handles. */
let db: Promise<IDBDatabase> | undefined;
const connect = () =>
  (db ??= new Promise((ok, no) => {
    const r = indexedDB.open('lucidtab', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
const run = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await connect();
  return new Promise((ok, no) => {
    const tx = d.transaction('files', mode);
    const r = fn(tx.objectStore('files'));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = tx.onabort = () => no(tx.error ?? r.error);
  });
};
export const getFile = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key));
export const putFile = (key: string, v: unknown) => run('readwrite', (s) => s.put(v, key));
export const dropFile = (key: string) => run('readwrite', (s) => s.delete(key));
