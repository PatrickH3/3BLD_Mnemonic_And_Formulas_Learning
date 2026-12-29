import { allMnemonics, pairs } from './model';
import type { Progress } from './model';

export type Scope = 'edges' | 'corners' | 'all';
export type Piece = 'edges' | 'corners';
export type Story = { id: string; scope: Scope; text: string; words: string[]; prompt?: string; image?: string };
export type Solve = {
  id: string; date: string; scramble: string; time: string; result: '' | 'OK' | 'DNF';
  edges: string; corners: string; selections: Record<string, string>;
  stories: Story[]; primaryStoryId: string | null;
};
export type PairRow = { key: string; pair: string; options: string[]; selected: string; formula?: string; algType?: string };
const pairMap = new Map(pairs.map(p => [p.pair.toLocaleUpperCase('uk'), p]));

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}
export function newSolve(): Solve {
  return { id: newId(), date: new Date().toISOString(), scramble: '', time: '', result: '',
    edges: '', corners: '', selections: {}, stories: [], primaryStoryId: null };
}
const latinLetters: Record<string, string> = {
  A: 'А', B: 'Б', V: 'В', G: 'Г', H: 'Г', D: 'Д', E: 'Е', Z: 'З', Y: 'И', I: 'І',
  J: 'Й', K: 'К', L: 'Л', M: 'М', N: 'Н', O: 'О', P: 'П', R: 'Р', S: 'С',
  T: 'Т', U: 'У', F: 'Ф', X: 'Х', C: 'Ц', Q: 'К', W: 'В',
};
export function parsePairs(input: string): { pairs: string[]; parity: string; invalid: string } {
  const normalized = Array.from(input.normalize('NFC').toLocaleUpperCase('uk'), ch => latinLetters[ch] ?? ch).join('');
  const letters = Array.from(normalized).filter(c => /[А-ЯІЇЄҐ]/u.test(c));
  const invalid = Array.from(normalized).filter(c => !/[А-ЯІЇЄҐ\s,–—-]/u.test(c)).join('');
  const result: string[] = [];
  for (let i = 0; i + 1 < letters.length; i += 2) result.push(letters[i] + letters[i + 1]);
  return { pairs: result, parity: letters.length % 2 ? letters[letters.length - 1] : '', invalid };
}
export function validMnemonicWord(pair: string, word: string): boolean {
  const chars = Array.from(word.trim().toLocaleUpperCase('uk'));
  const first = chars.indexOf(pair[0]);
  return word.trim().length >= 3 && word.trim().length <= 100 && first >= 0 &&
    chars.findIndex((ch, index) => index > first && ch === pair[1]) >= 0;
}

export function pairRows(piece: Piece, input: string, progress: Progress, selections: Record<string, string>): PairRow[] {
  return parsePairs(input).pairs.map((pair, index) => {
    const key = piece + ':' + index;
    const found = piece === 'corners' ? pairMap.get(pair) : undefined;
    const all = found ? allMnemonics(found, progress) : [];
    const favorite = found ? progress.favorites[found.id] : undefined;
    const sorted = [...all].sort((a, b) =>
      Number(b.slot === favorite) - Number(a.slot === favorite) ||
      Number(b.kind === 'custom') - Number(a.kind === 'custom'));
    const base = [...new Set(sorted.map(m => m.text))].slice(0, 4);
    const custom = progress.solveWords?.[piece + ':' + pair] ?? [];
    const saved = selections[key];
    const options = [...new Set([...base, ...custom, ...(!found && saved ? [saved] : [])])];
    const selected = saved && options.includes(saved) ? saved : options[0] ?? '';
    return { key, pair, options, selected, ...(found ? { formula: found.formula, algType: found.algType } : {}) };
  });
}
export function storyRows(scope: Scope, edges: PairRow[], corners: PairRow[]): PairRow[] {
  return scope === 'edges' ? edges : scope === 'corners' ? corners : [...edges, ...corners];
}
export function validateStoryWords(text: string, words: string[], rows: PairRow[]): boolean {
  if (!text.trim() || words.length !== rows.length || !rows.length) return false;
  let pos = 0;
  const lower = text.toLocaleLowerCase('uk');
  for (let i = 0; i < words.length; i++) {
    const word = words[i].trim();
    if (!word || !rows[i].selected || word.toLocaleLowerCase('uk') !== rows[i].selected.toLocaleLowerCase('uk')) return false;
    const at = lower.indexOf(word.toLocaleLowerCase('uk'), pos);
    if (at < 0) return false;
    pos = at + word.length;
  }
  return true;
}
function isObject(v: unknown): v is Record<string, unknown> { return !!v && typeof v === 'object' && !Array.isArray(v); }
function stringField(v: unknown, max: number): string {
  if (typeof v !== 'string' || v.length > max) throw new Error('Некоректний запис скрамблу.');
  return v;
}
export function parseSolves(value: unknown): Solve[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 2000) throw new Error('Некоректний список скрамблів.');
  const ids = new Set<string>();
  return value.map(raw => {
    if (!isObject(raw)) throw new Error('Некоректний скрамбл.');
    const id = stringField(raw.id, 100);
    const date = stringField(raw.date, 40);
    if (!id || ids.has(id) || !Number.isFinite(Date.parse(date))) throw new Error('Некоректна дата або ID скрамблу.');
    ids.add(id);
    if (!['', 'OK', 'DNF'].includes(String(raw.result)) || !isObject(raw.selections) ||
        !Array.isArray(raw.stories) || raw.stories.length > 30) throw new Error('Некоректні дані скрамблу.');
    const selections: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw.selections)) {
      if (!/^(edges|corners):\d+$/.test(k)) throw new Error('Некоректний вибір мнемоніки.');
      selections[k] = stringField(v, 100);
    }
    const storyIds = new Set<string>();
    const stories: Story[] = raw.stories.map(s => {
      if (!isObject(s) || !['edges', 'corners', 'all'].includes(String(s.scope)) || !Array.isArray(s.words))
        throw new Error('Некоректна історія.');
      const sid = stringField(s.id, 100);
      if (!sid || storyIds.has(sid) || s.words.length > 500) throw new Error('Некоректний ID історії.');
      storyIds.add(sid);
      const image = s.image === undefined ? undefined : stringField(s.image, 4_000_000);
      if (image && !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))
        throw new Error('Некоректна картинка історії.');
      return { id: sid, scope: s.scope as Scope, text: stringField(s.text, 12000),
        words: s.words.map(w => stringField(w, 100)),
        ...(s.prompt === undefined ? {} : { prompt: stringField(s.prompt, 2048) }),
        ...(image ? { image } : {}) };
    });
    const primary = raw.primaryStoryId === null ? null : stringField(raw.primaryStoryId, 100);
    if (primary !== null && !storyIds.has(primary)) throw new Error('Некоректна основна історія.');
    return { id, date, scramble: stringField(raw.scramble, 10000), time: stringField(raw.time, 100),
      result: raw.result as Solve['result'], edges: stringField(raw.edges, 5000), corners: stringField(raw.corners, 5000),
      selections, stories, primaryStoryId: primary };
  });
}

const DB = 'ufr-3style-solves';
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('solves', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => reject(new Error('Не вдалося відкрити сховище скрамблів.'));
  });
}
async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => T): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('solves', mode);
    let result: T;
    try { result = operation(tx.objectStore('solves')); }
    catch (e) { tx.abort(); db.close(); reject(e); return; }
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(new Error('Не вдалося зберегти скрамбли.')); };
  });
}
export async function loadSolves(): Promise<Solve[]> {
  const req = await transact('readonly', store => store.getAll());
  return parseSolves(req.result).sort((a, b) => b.date.localeCompare(a.date));
}
export async function saveSolve(solve: Solve): Promise<void> {
  const checked = parseSolves([solve])[0];
  await transact('readwrite', store => store.put(checked));
}
export async function deleteSolve(id: string): Promise<void> {
  await transact('readwrite', store => store.delete(id));
}
export async function replaceSolves(solves: Solve[]): Promise<void> {
  const checked = parseSolves(solves);
  await transact('readwrite', store => { store.clear(); for (const solve of checked) store.put(solve); });
}
