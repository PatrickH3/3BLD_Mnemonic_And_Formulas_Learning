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
  custom?: Record<string, Mnemonic[]>;
  solveWords?: Record<string, string[]>;
};
export type Review = { interval: number; ease: number; reps: number; due: number };
export type Attempt = { pairId: number; correct: boolean; ms: number; at: number; mode: 'blitz' | 'review' | 'reverse' };
export const emptyProgress = (): Progress => ({ version: 1, favorites: {}, lastPairId: null });
export const storageKey = 'ufr-3style-progress-v1';
export function customMnemonic(pair: Pair, text: string, slot: number): Mnemonic {
  const clean = text.trim().normalize('NFC');
  if (!clean || clean.length > 80 || !Number.isInteger(slot) || slot < 5) throw new Error('Введіть слово до 80 символів.');
  const chars = Array.from(clean);
  const first = chars.findIndex(c => c.toLocaleUpperCase('uk') === pair.l1);
  const second = chars.findIndex((c, i) => i > first && c.toLocaleUpperCase('uk') === pair.l2);
  if (first < 0 || second < 0) throw new Error(`Слово має містити «${pair.l1}» і потім «${pair.l2}».`);
  return { slot, kind: 'custom', text: clean, highlightIndices: [first, second], image: '' };
}
export function allMnemonics(pair: Pair, progress: Progress): Mnemonic[] {
  return [...pair.mnemonics, ...(progress.custom?.[pair.id] ?? [])];
}
export function resetProgress(progress: Progress, scope: string): Progress {
  const keep = (id: number) => scope !== 'all' && pairById.get(id)?.l1 !== scope;
  return {
    ...progress,
    reviews: Object.fromEntries(Object.entries(progress.reviews ?? {}).filter(([id]) => keep(Number(id)))),
    attempts: (progress.attempts ?? []).filter(a => keep(a.pairId)),
  };
}
export function parseProgress(value: unknown): Progress {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Некоректний файл прогресу.');
  const obj = value as Record<string, unknown>;
  if (obj.version !== 1 || !obj.favorites || typeof obj.favorites !== 'object' || Array.isArray(obj.favorites)) {
    throw new Error('Непідтримуваний формат резервної копії.');
  }
  const custom: Record<string, Mnemonic[]> = {};
  if (obj.custom !== undefined) {
    if (!obj.custom || typeof obj.custom !== 'object' || Array.isArray(obj.custom)) throw new Error('Некоректні власні мнемоніки.');
    for (const [id, list] of Object.entries(obj.custom)) {
      const pair = pairById.get(Number(id));
      if (!pair || String(pair.id) !== id || !Array.isArray(list)) throw new Error('Некоректна власна мнемоніка.');
      const slots = new Set<number>();
      custom[id] = list.map(item => {
        if (!item || typeof item.text !== 'string' || slots.has(item.slot)) throw new Error('Некоректна власна мнемоніка.');
        const m = customMnemonic(pair, item.text, item.slot);
        slots.add(m.slot);
        return m;
      });
    }
  }
  const favorites: Record<string, number> = {};
  for (const [id, slot] of Object.entries(obj.favorites)) {
    const pair = pairById.get(Number(id));
    if (!pair || String(pair.id) !== id || typeof slot !== 'number' || ![...pair.mnemonics, ...(custom[id] ?? [])].some(m => m.slot === slot)) {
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
  const solveWords: Record<string, string[]> = {};
  if (obj.solveWords !== undefined) {
    if (!obj.solveWords || typeof obj.solveWords !== 'object' || Array.isArray(obj.solveWords)) throw new Error('Некоректні слова скрамблів.');
    for (const [key, value] of Object.entries(obj.solveWords)) {
      if (!/^(edges|corners):[А-ЯІЇЄҐ]{2}$/u.test(key) || !Array.isArray(value) || value.length > 50 ||
        !value.every(w => typeof w === 'string' && w.trim().length > 0 && w.length <= 100))
        throw new Error('Некоректне слово скрамблу.');
      solveWords[key] = value.map(w => w.trim());
    }
  }
  return { version: 1, favorites, lastPairId: obj.lastPairId as number | null, reviews, attempts: attempts.slice(-2000), custom, solveWords };
}
export function loadProgress(): Progress {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? parseProgress(JSON.parse(saved)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

