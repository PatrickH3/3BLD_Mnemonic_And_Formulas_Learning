import { allMnemonics, favoriteWords, lettersFor, pairsFor } from './model';
import type { Pair, Piece, Progress, Review } from './model';

const DAY = 86_400_000;
export function schedule(previous: Review | undefined, quality: number, now: number): Review {
  const old = previous ?? { interval: 0, ease: 2.5, reps: 0, due: now };
  const ease = Math.max(1.3, old.ease + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  const reps = quality < 3 ? 0 : old.reps + 1;
  const interval = quality < 3 ? 0 : reps === 1 ? 1 : reps === 2 ? 6 : Math.round(old.interval * ease);
  return { interval, ease, reps, due: now + (interval === 0 ? 600_000 : interval * DAY) };
}

export type Scope = { kind: 'all' } | { kind: 'letter'; letter: string } | { kind: 'range'; from: string; to: string };
export function scopedPairs(scope: Scope, piece: Piece = 'corners'): Pair[] {
  const catalog = pairsFor(piece);
  const alphabet = lettersFor(piece);
  if (scope.kind === 'all') return catalog;
  if (scope.kind === 'letter') return catalog.filter(p => p.l1 === scope.letter);
  const start = alphabet.findIndex(l => l.letter === scope.from);
  const end = alphabet.findIndex(l => l.letter === scope.to);
  if (start < 0 || end < 0) return [];
  const allowed = new Set(alphabet.slice(Math.min(start, end), Math.max(start, end) + 1).map(l => l.letter));
  return catalog.filter(p => allowed.has(p.l1));
}
export function duePairs(progress: Progress, now: number, pool: Pair[] = pairsFor('corners')): Pair[] {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return pool.filter(p => !progress.reviews?.[p.id] || progress.reviews[p.id].due <= end.getTime())
    .sort((a, b) => (progress.reviews?.[a.id]?.due ?? 0) - (progress.reviews?.[b.id]?.due ?? 0));
}
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function nextPair(progress: Progress, review: boolean, previous?: number, scope: Pair[] = pairsFor('corners')): Pair | undefined {
  const pool = review ? duePairs(progress, Date.now(), scope) : scope;
  return shuffle(pool.filter(p => p.id !== previous))[0] ?? (pool.length === 1 ? pool[0] : undefined);
}
export function chosenMnemonic(pair: Pair, progress: Progress) {
  const options = allMnemonics(pair, progress);
  const first = favoriteWords(pair, progress)[0];
  return options.find(item => item.text === first) ?? options[0];
}
export function makeChoices(pair: Pair, progress: Progress, pool: Pair[] = pairsFor(pair.piece)): Pair[] {
  const target = chosenMnemonic(pair, progress).text.toLocaleLowerCase('uk');
  const candidates = shuffle(pool.filter(p => p.id !== pair.id &&
    !allMnemonics(p, progress).some(m => m.text.toLocaleLowerCase('uk') === target)));
  const choices: Pair[] = [pair];
  const used = new Set([target]);
  for (const candidate of candidates) {
    const text = chosenMnemonic(candidate, progress).text.toLocaleLowerCase('uk');
    if (used.has(text)) continue;
    used.add(text);
    choices.push(candidate);
    if (choices.length === 4) break;
  }
  return shuffle(choices);
}

