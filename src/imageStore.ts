import { allMnemonics, pairById } from './model';
import type { Progress } from './model';

const DB = 'ufr-3style-images';
const STORE = 'images';
export const imageKey = (pairId: number, slot: number) => `${pairId}:${slot}`;
const imageData = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Не вдалося відкрити сховище картинок.'));
    request.onblocked = () => reject(new Error('Сховище картинок зайняте.'));
  });
}

async function readStore<T>(operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = operation(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Не вдалося прочитати картинки.'));
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(new Error('Помилка сховища картинок.')); };
  });
}

async function writeStore(operation: (store: IDBObjectStore) => void): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    try { operation(tx.objectStore(STORE)); }
    catch (error) { tx.abort(); db.close(); reject(error); return; }
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); reject(new Error('Не вдалося зберегти картинки. Перевірте вільне місце.')); };
  });
}

export async function getImage(key: string): Promise<string | undefined> {
  return readStore(store => store.get(key) as IDBRequest<string | undefined>);
}
export async function imageKeys(): Promise<string[]> {
  return (await readStore(store => store.getAllKeys())).filter((key): key is string => typeof key === 'string');
}
export async function saveImage(key: string, data: string): Promise<void> {
  if (!imageData.test(data) || data.length > 4_000_000) throw new Error('Некоректне зображення.');
  await writeStore(store => { store.put(data, key); });
}
export async function deleteImage(key: string): Promise<void> {
  await writeStore(store => { store.delete(key); });
}
export async function exportImages(): Promise<Record<string, string>> {
  const keys = await imageKeys();
  const values = await Promise.all(keys.map(key => getImage(key)));
  return Object.fromEntries(keys.flatMap((key, i) => values[i] ? [[key, values[i]!]] : []));
}
export function parseImages(value: unknown, progress: Progress): Record<string, string> {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Некоректні картинки у копії.');
  const result: Record<string, string> = {};
  for (const [key, data] of Object.entries(value)) {
    const match = /^(\d+):(\d+)$/.exec(key);
    const pair = match ? pairById.get(Number(match[1])) : undefined;
    if (!match || !pair || imageKey(pair.id, Number(match[2])) !== key ||
      !allMnemonics(pair, progress).some(m => m.slot === Number(match[2])) ||
      typeof data !== 'string' || data.length > 4_000_000 || !imageData.test(data)) throw new Error('Некоректна картинка у копії.');
    result[key] = data;
  }
  return result;
}
export async function replaceImages(images: Record<string, string>): Promise<void> {
  await writeStore(store => {
    store.clear();
    for (const [key, data] of Object.entries(images)) store.put(data, key);
  });
}

