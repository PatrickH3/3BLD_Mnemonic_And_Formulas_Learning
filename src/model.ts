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
  reviews?: Record<string, Review>;
  attempts?: Attempt[];
};
export type Review = { interval: number; ease: number; reps: number; due: number };
export type Attempt = { pairId: number; correct: boolean; ms: number; at: number; mode: 'blitz' | 'review' | 'reverse' };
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
  const reviews: Record<string, Review> = {};
  if (obj.reviews !== undefined) {
    if (!obj.reviews || typeof obj.reviews !== 'object' || Array.isArray(obj.reviews)) throw new Error('Некоректні повторення.');
    for (const [id, value] of Object.entries(obj.reviews)) {
      const r = value as Partial<Review> | null;
      if (!pairById.has(Number(id)) || String(Number(id)) !== id || !r ||
        !Number.isInteger(r.interval) || r.interval! < 0 || !Number.isFinite(r.ease) || r.ease! < 1.3 ||
        !Number.isInteger(r.reps) || r.reps! < 0 || !Number.isFinite(r.due) || r.due! < 0) throw new Error('Некоректний запис повторення.');
      reviews[id] = { interval: r.interval!, ease: r.ease!, reps: r.reps!, due: r.due! };
    }
  }
  const attempts: Attempt[] = [];
  if (obj.attempts !== undefined) {
    if (!Array.isArray(obj.attempts)) throw new Error('Некоректна статистика.');
    for (const a of obj.attempts) {
      if (!a || !pairById.has(a.pairId) || typeof a.correct !== 'boolean' || !Number.isFinite(a.ms) || a.ms < 0 ||
        !Number.isFinite(a.at) || a.at < 0 || !['blitz', 'review', 'reverse'].includes(a.mode)) throw new Error('Некоректна відповідь.');
      attempts.push({ pairId: a.pairId, correct: a.correct, ms: a.ms, at: a.at, mode: a.mode });
    }
  }
  return { version: 1, favorites, lastPairId: obj.lastPairId as number | null, reviews, attempts: attempts.slice(-2000) };
}
export function loadProgress(): Progress {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? parseProgress(JSON.parse(saved)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

