import cornersRaw from '../pairs-y2awmo.json';
import edgesRaw from '../pairs-uf-edges.json';

// Edge source ids are 1..440, same range as corners. Stored ids are shifted so
// existing corner progress, favorites and images keep working.
export const EDGE_ID_OFFSET = 100_000;
export type Piece = 'corners' | 'edges';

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
  piece: Piece;
};
export type Letter = { letter: string; sticker: string };

type RawPair = Omit<Pair, 'piece'>;

function catalog(rawPairs: RawPair[], piece: Piece): Pair[] {
  const shift = piece === 'edges' ? EDGE_ID_OFFSET : 0;
  return rawPairs.map(pair => ({
    id: pair.id + shift,
    pair: pair.pair,
    slug: pair.slug,
    l1: pair.l1,
    l2: pair.l2,
    s1: pair.s1,
    s2: pair.s2,
    formula: pair.formula,
    algType: pair.algType,
    mnemonics: pair.mnemonics,
    piece,
  }));
}

export const cornerPairs = catalog(cornersRaw.pairs as RawPair[], 'corners');
export const edgePairs = catalog(edgesRaw.pairs as RawPair[], 'edges');
export const pairs: Pair[] = [...cornerPairs, ...edgePairs];
export const cornerLetters = cornersRaw.letters as Letter[];
export const edgeLetters = edgesRaw.letters as Letter[];
/** Corner alphabet. Prefer lettersFor() when the screen can show edges. */
export const letters = cornerLetters;
export const pairById = new Map(pairs.map(pair => [pair.id, pair]));
export function lettersFor(piece: Piece): Letter[] {
  return piece === 'edges' ? edgeLetters : cornerLetters;
}
export function pairsFor(piece: Piece): Pair[] {
  return piece === 'edges' ? edgePairs : cornerPairs;
}
export type Progress = {
  version: 1;
  /** Pair id → favorite words. Corner ids and edge ids never share a key. */
  favorites: Record<string, string[]>;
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
export function favoriteWords(pair: Pair, progress: Progress): string[] {
  const saved = progress.favorites[String(pair.id)];
  if (!saved?.length) return [];
  const known = new Set(allMnemonics(pair, progress).map(item => item.text));
  return saved.filter(word => known.has(word));
}
export function toggleFavorite(progress: Progress, id: number, word: string): Progress {
  const key = String(id);
  const current = progress.favorites[key] ?? [];
  const next = current.includes(word) ? current.filter(item => item !== word) : [...current, word];
  const favorites = { ...progress.favorites };
  if (next.length === 0) delete favorites[key];
  else favorites[key] = next;
  return { ...progress, favorites, lastPairId: id };
}
export function resetProgress(progress: Progress, scope: string, piece?: Piece): Progress {
  const keep = (id: number) => {
    const pair = pairById.get(id);
    if (!pair) return true;
    if (piece && pair.piece !== piece) return true;
    return scope !== 'all' && pair.l1 !== scope;
  };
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
  const favorites: Record<string, string[]> = {};
  for (const [id, value] of Object.entries(obj.favorites)) {
    const pair = pairById.get(Number(id));
    if (!pair || String(pair.id) !== id) throw new Error('Резервна копія містить невідому пару або слот.');
    const words = favoriteWordsFrom(value, [...pair.mnemonics, ...(custom[id] ?? [])]);
    if (words.length) favorites[id] = words;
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
function favoriteWordsFrom(value: unknown, known: Mnemonic[]): string[] {
  const bySlot = new Map(known.map(item => [item.slot, item.text]));
  const texts = new Set(known.map(item => item.text));
  const raw = typeof value === 'number' ? [bySlot.get(value)] : typeof value === 'string' ? [value] : value;
  if (!Array.isArray(raw)) throw new Error('Резервна копія містить невідому пару або слот.');
  const words: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') throw new Error('Резервна копія містить невідому пару або слот.');
    const text = item.trim();
    if (!text || text.length > 100 || !texts.has(text)) throw new Error('Резервна копія містить невідому пару або слот.');
    if (!words.includes(text)) words.push(text);
  }
  return words;
}
export function loadProgress(): Progress {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? parseProgress(JSON.parse(saved)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

