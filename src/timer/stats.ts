export type Penalty = 'ok' | '+2' | 'dnf';

export type StoredTarget = {
  letters: string;
  stickers: string[];
  cycleBreak: boolean;
  parity: boolean;
  note: string;
  formula: string;
  mnemonics: string[];
};

export type StoredOrient = {
  piece: 'edges' | 'corners';
  slot: string;
  stickers: string[];
  turn: 'flip' | 'CW' | 'CCW';
};

/** Знімок Blind Solution на момент зупинки таймера. */
export type StoredBlind = {
  edges: StoredTarget[];
  corners: StoredTarget[];
  parity: boolean;
  flips: StoredOrient[];
  twists: StoredOrient[];
  parityAlg: string;
};

export type TimerSolve = {
  id: string;
  ms: number; // чистий час, без +2
  penalty: Penalty;
  scramble: string;
  at: number; // Date.now()
  blind?: StoredBlind;
};

export type SessionStats = {
  count: number;
  single: number | null; // PB сесії, найкращий effectiveMs, DNF не рахується
  mo3: number | null; // середнє останніх 3, без відкидання
  ao5: number | null; // останні 5
  ao12: number | null; // останні 12
};

export function effectiveMs(solve: TimerSolve): number | null {
  if (solve.penalty === 'dnf') return null;
  const base = solve.ms < 0 ? 0 : solve.ms;
  return solve.penalty === '+2' ? base + 2000 : base;
}

export function formatTime(ms: number): string {
  const safeMs = ms < 0 ? 0 : ms;
  const totalCentiseconds = Math.floor(safeMs / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);

  const cc = String(centiseconds).padStart(2, '0');
  if (minutes > 0) {
    const ss = String(seconds).padStart(2, '0');
    return `${minutes}:${ss}.${cc}`;
  }
  return `${seconds}.${cc}`;
}

function calcMo3(solves: TimerSolve[]): number | null {
  if (solves.length < 3) return null;
  let sum = 0;
  for (let i = 0; i < 3; i += 1) {
    const solve = solves[i];
    if (solve === undefined) return null;
    const eff = effectiveMs(solve);
    if (eff === null) return null;
    sum += eff;
  }
  return Math.round(sum / 3);
}

function calcTrimmedAverage(solves: TimerSolve[], size: 5 | 12): number | null {
  if (solves.length < size) return null;

  const numeric: number[] = [];
  let dnfCount = 0;

  for (let i = 0; i < size; i += 1) {
    const solve = solves[i];
    if (solve === undefined) return null;
    const eff = effectiveMs(solve);
    if (eff === null) {
      dnfCount += 1;
      if (dnfCount >= 2) return null;
    } else {
      numeric.push(eff);
    }
  }

  numeric.sort((a, b) => a - b);

  // Відкидаємо 1 найкращий (numeric[0]) і 1 найгірший (DNF, якщо був, або останній елемент numeric).
  const trimmedEnd = dnfCount === 1 ? numeric.length : numeric.length - 1;
  const count = trimmedEnd - 1;
  if (count <= 0) return null;

  let sum = 0;
  for (let i = 1; i < trimmedEnd; i += 1) {
    const value = numeric[i];
    if (value === undefined) return null;
    sum += value;
  }

  return Math.round(sum / count);
}

export function sessionStats(solves: TimerSolve[]): SessionStats {
  let single: number | null = null;
  for (const solve of solves) {
    const eff = effectiveMs(solve);
    if (eff !== null && (single === null || eff < single)) {
      single = eff;
    }
  }

  return {
    count: solves.length,
    single,
    mo3: calcMo3(solves),
    ao5: calcTrimmedAverage(solves, 5),
    ao12: calcTrimmedAverage(solves, 12),
  };
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`selfTestStats failed: ${message}`);
  }
}

function makeSolve(id: string, ms: number, penalty: Penalty = 'ok'): TimerSolve {
  return { id, ms, penalty, scramble: '', at: 0 };
}

export function selfTestStats(): void {
  // 1. formatTime
  assert(formatTime(7000) === '7.00', 'formatTime(7000) should be 7.00');
  assert(formatTime(12349) === '12.34', 'formatTime(12349) should truncate to 12.34');
  assert(formatTime(59999) === '59.99', 'formatTime(59999) should be 59.99');
  assert(formatTime(60000) === '1:00.00', 'formatTime(60000) should be 1:00.00');
  assert(formatTime(62309) === '1:02.30', 'formatTime(62309) should be 1:02.30');
  assert(formatTime(50) === '0.05', 'formatTime(50) should be 0.05');

  // 2. +2 на 10.00 гірший за 11.50 і кращий за 13.00
  const plus2 = effectiveMs(makeSolve('p2', 10000, '+2'));
  const s1150 = effectiveMs(makeSolve('a', 11500, 'ok'));
  const s1300 = effectiveMs(makeSolve('b', 13000, 'ok'));
  if (plus2 === null || s1150 === null || s1300 === null) {
    throw new Error('selfTestStats failed: non-DNF effectiveMs must not be null');
  }
  assert(plus2 === 12000, '+2 on 10000ms must equal 12000ms');
  assert(plus2 > s1150 && plus2 < s1300, '+2 on 10.00 must be worse than 11.50 and better than 13.00');

  // Перевірка +2 у складі Ao5 (найкращий 9.00 і найгірший 13.00 відкидаються; 10.00+2=12.00 залишається)
  const ao5WithPlus2 = sessionStats([
    makeSolve('1', 10000, '+2'), // 12000
    makeSolve('2', 11500),
    makeSolve('3', 13000), // відкидається як найгірший
    makeSolve('4', 9000), // відкидається як найкращий
    makeSolve('5', 11000),
  ]);
  assert(ao5WithPlus2.ao5 === Math.round((11000 + 11500 + 12000) / 3), 'Ao5 with +2 mismatch');

  // 3. Один DNF в Ao5 відкидається
  const ao5OneDnf = sessionStats([
    makeSolve('1', 10000), // відкидається як найкращий
    makeSolve('2', 12000),
    makeSolve('3', 9999, 'dnf'), // відкидається як найгірший
    makeSolve('4', 11000),
    makeSolve('5', 13000),
  ]);
  assert(ao5OneDnf.count === 5, 'count must include DNF');
  assert(ao5OneDnf.ao5 === Math.round((11000 + 12000 + 13000) / 3), 'one DNF in Ao5 must be dropped');
  assert(ao5OneDnf.mo3 === null, 'Mo3 with DNF must be null');
  assert(ao5OneDnf.single === 10000, 'PB must ignore DNF');

  // 4. Два DNF в Ao5 дають null
  const ao5TwoDnf = sessionStats([
    makeSolve('1', 10000),
    makeSolve('2', 8000, 'dnf'),
    makeSolve('3', 12000),
    makeSolve('4', 9000, 'dnf'),
    makeSolve('5', 11000),
  ]);
  assert(ao5TwoDnf.count === 5, 'count with 2 DNFs must be 5');
  assert(ao5TwoDnf.ao5 === null, 'two DNFs in Ao5 must return null');

  // 5. Менше ніж 5 збірок -> ao5 null; менше ніж 3 -> mo3 null; менше ніж 12 -> ao12 null
  const fourSolves = sessionStats([
    makeSolve('1', 10001),
    makeSolve('2', 10002),
    makeSolve('3', 10002),
    makeSolve('4', 15000),
  ]);
  assert(fourSolves.count === 4, 'count for 4 solves must be 4');
  assert(fourSolves.ao5 === null, 'fewer than 5 solves must yield ao5 = null');
  assert(fourSolves.ao12 === null, 'fewer than 12 solves must yield ao12 = null');
  assert(fourSolves.mo3 === 10002, 'mo3 must average newest 3 solves and round only at the end');

  // 6. PB ігнорує DNF (у тому числі швидший сирий ms із DNF, та всі DNF)
  const pbTest = sessionStats([
    makeSolve('1', 5000, 'dnf'),
    makeSolve('2', 12000, '+2'), // 14000
    makeSolve('3', 13000, 'ok'),
  ]);
  assert(pbTest.single === 13000, 'PB must ignore DNF and use effectiveMs for +2');

  const allDnf = sessionStats([makeSolve('1', 9000, 'dnf'), makeSolve('2', 10000, 'dnf')]);
  assert(allDnf.single === null, 'PB for all-DNF session must be null');
  assert(allDnf.count === 2, 'count for all-DNF session must be 2');

  // 7. Ao12 з одним DNF і двома DNF
  const twelveBase: TimerSolve[] = [
    makeSolve('1', 10000), // best -> dropped when 1 DNF
    makeSolve('2', 11000),
    makeSolve('3', 11000),
    makeSolve('4', 11000),
    makeSolve('5', 11000),
    makeSolve('6', 11000),
    makeSolve('7', 11000),
    makeSolve('8', 11000),
    makeSolve('9', 11000),
    makeSolve('10', 11000),
    makeSolve('11', 11000),
    makeSolve('12', 20000, 'dnf'), // worst -> dropped
  ];
  assert(sessionStats(twelveBase).ao12 === 11000, 'Ao12 with 1 DNF must drop DNF and best');

  const twelveTwoDnf = [...twelveBase];
  twelveTwoDnf[1] = makeSolve('2', 11000, 'dnf');
  assert(sessionStats(twelveTwoDnf).ao12 === null, 'Ao12 with 2 DNFs must return null');
}
