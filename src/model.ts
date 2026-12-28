import raw from '../pairs-y2awmo.json';

export type Mnemonic = {
  slot: number;
  kind: string;
  text: string;
  highlightIndices: number[];
  image: string;
  description?: string;
  category?: string;
};
export type Pair = {
  id: number;
  pair: string;
  slug: string;
  l1: string;
  l2: string;
  s1: string;
  s2: string;
  formula: string;
  algType: string;
  mnemonics: Mnemonic[];
};
export const pairs: Pair[] = raw.pairs;
export const letters = raw.letters;
export const pairById = new Map(pairs.map(pair => [pair.id, pair]));
export type Progress = {
  version: 1;
  favorites: Record<string, number>;
  lastPairId: number | null;
};
export const emptyProgress = (): Progress => ({ version: 1, favorites: {}, lastPairId: null });
export const storageKey = 'ufr-3style-progress-v1';
export function parseProgress(value: unknown): Progress {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Некоректний файл прогресу.');
  const obj = value as Record<string, unknown>;
  if (obj.version !== 1 || !obj.favorites || typeof obj.favorites !== 'object' || Array.isArray(obj.favorites)) {
    throw new Error('Непідтримуваний формат резервної копії.');
  }
  const favorites: Record<string, number> = {};
  for (const [id, slot] of Object.entries(obj.favorites)) {
    const pair = pairById.get(Number(id));
    if (!pair || String(pair.id) !== id || typeof slot !== 'number' || !pair.mnemonics.some(m => m.slot === slot)) {
      throw new Error('Резервна копія містить невідому пару або слот.');
    }
    favorites[id] = slot;
  }
  if (obj.lastPairId !== null && (typeof obj.lastPairId !== 'number' || !pairById.has(obj.lastPairId))) {
    throw new Error('Некоректна остання пара.');
  }
  return { version: 1, favorites, lastPairId: obj.lastPairId as number | null };
}
export function loadProgress(): Progress {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? parseProgress(JSON.parse(saved)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

