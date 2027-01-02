export type Face = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export type Sticker = Face;
export type Move = { face: Face; turns: 1 | 2 | 3 }; // 1 = за годинниковою, 2 = 180°, 3 = '
export type CubeState = Record<Face, Sticker[]>; // рівно 9 стікерів

const KOCIEMBA_FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const ALL_FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'R', 'L'];
const ALL_TURNS: readonly (1 | 2 | 3)[] = [1, 2, 3];

const FACE_OFFSETS: Readonly<Record<Face, number>> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

const OPPOSITE_FACE: Readonly<Record<Face, Face>> = {
  U: 'D',
  D: 'U',
  F: 'B',
  B: 'F',
  R: 'L',
  L: 'R',
};

const MOVE_TOKEN_RE = /^([UDFBLR])(['2]?)$/;
const LABEL_RE = /^([URFDLB])([1-9])$/;

// Kociemba FaceletMove: значення за індексом src — індекс dest, КУДИ переїжджає стікер.
function parseFaceletMove(spec: string): readonly number[] {
  const tokens = spec.split(',').map((token) => token.trim());
  if (tokens.length !== 54) {
    throw new Error(`Expected 54 facelet entries, got ${tokens.length}`);
  }

  return tokens.map((token) => {
    const match = LABEL_RE.exec(token);
    if (!match) {
      throw new Error(`Invalid facelet label: "${token}"`);
    }
    const face = match[1] as Face;
    const pos = Number(match[2]);
    return FACE_OFFSETS[face] + (pos - 1);
  });
}

const FACELET_MOVES: Readonly<Record<Face, readonly number[]>> = {
  U: parseFaceletMove(
    'U3,U6,U9,U2,U5,U8,U1,U4,U7,F1,F2,F3,R4,R5,R6,R7,R8,R9,L1,L2,L3,F4,F5,F6,F7,F8,F9,D1,D2,D3,D4,D5,D6,D7,D8,D9,B1,B2,B3,L4,L5,L6,L7,L8,L9,R1,R2,R3,B4,B5,B6,B7,B8,B9',
  ),
  R: parseFaceletMove(
    'U1,U2,B7,U4,U5,B4,U7,U8,B1,R3,R6,R9,R2,R5,R8,R1,R4,R7,F1,F2,U3,F4,F5,U6,F7,F8,U9,D1,D2,F3,D4,D5,F6,D7,D8,F9,L1,L2,L3,L4,L5,L6,L7,L8,L9,D9,B2,B3,D6,B5,B6,D3,B8,B9',
  ),
  F: parseFaceletMove(
    'U1,U2,U3,U4,U5,U6,R1,R4,R7,D3,R2,R3,D2,R5,R6,D1,R8,R9,F3,F6,F9,F2,F5,F8,F1,F4,F7,L3,L6,L9,D4,D5,D6,D7,D8,D9,L1,L2,U9,L4,L5,U8,L7,L8,U7,B1,B2,B3,B4,B5,B6,B7,B8,B9',
  ),
  D: parseFaceletMove(
    'U1,U2,U3,U4,U5,U6,U7,U8,U9,R1,R2,R3,R4,R5,R6,B7,B8,B9,F1,F2,F3,F4,F5,F6,R7,R8,R9,D3,D6,D9,D2,D5,D8,D1,D4,D7,L1,L2,L3,L4,L5,L6,F7,F8,F9,B1,B2,B3,B4,B5,B6,L7,L8,L9',
  ),
  L: parseFaceletMove(
    'F1,U2,U3,F4,U5,U6,F7,U8,U9,R1,R2,R3,R4,R5,R6,R7,R8,R9,D1,F2,F3,D4,F5,F6,D7,F8,F9,B9,D2,D3,B6,D5,D6,B3,D8,D9,L3,L6,L9,L2,L5,L8,L1,L4,L7,B1,B2,U7,B4,B5,U4,B7,B8,U1',
  ),
  B: parseFaceletMove(
    'L7,L4,L1,U4,U5,U6,U7,U8,U9,R1,R2,U1,R4,R5,U2,R7,R8,U3,F1,F2,F3,F4,F5,F6,F7,F8,F9,D1,D2,D3,D4,D5,D6,R9,R6,R3,D7,L2,L3,D8,L5,L6,D9,L8,L9,B3,B6,B9,B2,B5,B8,B1,B4,B7',
  ),
};

function toFacelets(state: CubeState): Sticker[] {
  const facelets: Sticker[] = new Array<Sticker>(54);
  for (const face of KOCIEMBA_FACES) {
    const stickers = state[face];
    if (stickers.length !== 9) {
      throw new Error(`Face "${face}" must have exactly 9 stickers, got ${stickers.length}`);
    }
    const offset = FACE_OFFSETS[face];
    for (let i = 0; i < 9; i += 1) {
      const sticker = stickers[i];
      if (sticker === undefined) {
        throw new Error(`Missing sticker at ${face}[${i}]`);
      }
      facelets[offset + i] = sticker;
    }
  }
  return facelets;
}

function fromFacelets(facelets: readonly Sticker[]): CubeState {
  return {
    U: facelets.slice(FACE_OFFSETS.U, FACE_OFFSETS.U + 9),
    D: facelets.slice(FACE_OFFSETS.D, FACE_OFFSETS.D + 9),
    F: facelets.slice(FACE_OFFSETS.F, FACE_OFFSETS.F + 9),
    B: facelets.slice(FACE_OFFSETS.B, FACE_OFFSETS.B + 9),
    R: facelets.slice(FACE_OFFSETS.R, FACE_OFFSETS.R + 9),
    L: facelets.slice(FACE_OFFSETS.L, FACE_OFFSETS.L + 9),
  };
}

function applyQuarterTurn(facelets: readonly Sticker[], face: Face): Sticker[] {
  const perm = FACELET_MOVES[face];
  const next: Sticker[] = new Array<Sticker>(54);
  for (let src = 0; src < 54; src += 1) {
    const dest = perm[src];
    const sticker = facelets[src];
    if (dest === undefined || sticker === undefined) {
      throw new Error(`Invalid facelet index ${src} for move ${face}`);
    }
    next[dest] = sticker;
  }
  return next;
}

export function solvedCube(): CubeState {
  return {
    U: Array<Sticker>(9).fill('U'),
    D: Array<Sticker>(9).fill('D'),
    F: Array<Sticker>(9).fill('F'),
    B: Array<Sticker>(9).fill('B'),
    R: Array<Sticker>(9).fill('R'),
    L: Array<Sticker>(9).fill('L'),
  };
}

export function applyMove(state: CubeState, move: Move): CubeState {
  let facelets = toFacelets(state);
  for (let t = 0; t < move.turns; t += 1) {
    facelets = applyQuarterTurn(facelets, move.face);
  }
  return fromFacelets(facelets);
}

export function applyMoves(state: CubeState, moves: Move[]): CubeState {
  let facelets = toFacelets(state);
  for (const move of moves) {
    for (let t = 0; t < move.turns; t += 1) {
      facelets = applyQuarterTurn(facelets, move.face);
    }
  }
  return fromFacelets(facelets);
}

export function parseScramble(text: string): Move[] {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    throw new Error('Scramble string must not be empty');
  }

  const tokens = trimmed.split(/\s+/);
  const moves: Move[] = [];
  let prevFace: Face | null = null;

  for (const token of tokens) {
    const match = MOVE_TOKEN_RE.exec(token);
    if (!match) {
      throw new Error(`Invalid move token: "${token}"`);
    }

    const face = match[1] as Face;
    const suffix = match[2];

    if (prevFace === face) {
      throw new Error(`Consecutive moves on the same face are not allowed: "${token}"`);
    }

    const turns: 1 | 2 | 3 = suffix === '2' ? 2 : suffix === "'" ? 3 : 1;
    moves.push({ face, turns });
    prevFace = face;
  }

  return moves;
}

export function formatMove(move: Move): string {
  if (move.turns === 2) return `${move.face}2`;
  if (move.turns === 3) return `${move.face}'`;
  return move.face;
}

export function formatScramble(moves: Move[]): string {
  return moves.map(formatMove).join(' ');
}

function pickIndex(count: number, random: () => number): number {
  const raw = Math.floor(random() * count);
  if (raw < 0) return 0;
  if (raw >= count) return count - 1;
  return raw;
}

export function randomScramble(length = 20, random: () => number = Math.random): Move[] {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error(`Scramble length must be a non-negative integer, got ${length}`);
  }

  const moves: Move[] = [];
  let prevFace: Face | null = null;

  for (let i = 0; i < length; i += 1) {
    let candidates: readonly Face[] = ALL_FACES;
    if (prevFace !== null) {
      const blocked = prevFace;
      candidates = ALL_FACES.filter(next => next !== blocked && next !== OPPOSITE_FACE[blocked]);
    }

    const face = candidates[pickIndex(candidates.length, random)];
    const turns = ALL_TURNS[pickIndex(ALL_TURNS.length, random)];
    if (face === undefined || turns === undefined) {
      throw new Error('Failed to select next scramble move');
    }

    moves.push({ face, turns });
    prevFace = face;
  }

  return moves;
}

export function scrambleCube(moves: Move[]): CubeState {
  return applyMoves(solvedCube(), moves);
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`selfTestCube failed: ${message}`);
  }
}

function cubesEqual(a: CubeState, b: CubeState): boolean {
  for (const face of ALL_FACES) {
    const faceA = a[face];
    const faceB = b[face];
    if (faceA.length !== 9 || faceB.length !== 9) return false;
    for (let i = 0; i < 9; i += 1) {
      if (faceA[i] !== faceB[i]) return false;
    }
  }
  return true;
}

function assertValidInvariants(state: CubeState, label: string): void {
  const counts: Record<Sticker, number> = { U: 0, D: 0, F: 0, B: 0, R: 0, L: 0 };
  for (const face of ALL_FACES) {
    const stickers = state[face];
    assert(stickers.length === 9, `${label}: face ${face} length !== 9`);
    assert(stickers[4] === face, `${label}: center of face ${face} moved`);
    for (const sticker of stickers) {
      counts[sticker] += 1;
    }
  }
  for (const color of ALL_FACES) {
    assert(counts[color] === 9, `${label}: color ${color} count is ${counts[color]}, expected 9`);
  }
}

function assertThrowsError(fn: () => unknown, label: string): void {
  let threw = false;
  try {
    fn();
  } catch (err) {
    threw = err instanceof Error;
  }
  assert(threw, `${label}: expected Error to be thrown`);
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function selfTestCube(): void {
  // 1. Кожна таблиця перестановки — бієкція на 0..53
  for (const face of ALL_FACES) {
    const perm = FACELET_MOVES[face];
    assert(perm.length === 54, `permutation ${face} length !== 54`);
    const seen = new Set<number>(perm);
    assert(seen.size === 54, `permutation ${face} is not a bijection`);
    for (const idx of perm) {
      assert(idx >= 0 && idx < 54, `permutation ${face} out of range: ${idx}`);
    }
  }

  const solved = solvedCube();
  assertValidInvariants(solved, 'solvedCube');

  // 2. Немутованість applyMove та базові інваріанти для всіх граней
  const snapshot = solvedCube();
  const afterU = applyMove(snapshot, { face: 'U', turns: 1 });
  assert(cubesEqual(snapshot, solved), 'applyMove mutated input state');
  assert(!cubesEqual(afterU, solved), 'U move did not change cube');
  assertValidInvariants(afterU, 'after U');

  for (const face of ALL_FACES) {
    // Чотири однакові ходи повертають зібраний куб
    let cur = solvedCube();
    for (let i = 1; i <= 4; i += 1) {
      cur = applyMove(cur, { face, turns: 1 });
      assertValidInvariants(cur, `${face} x${i}`);
    }
    assert(cubesEqual(cur, solved), `4 x ${face} did not return to solved state`);

    // Хід + зворотний хід повертають зібраний куб
    const inversePairs: ReadonlyArray<readonly [1 | 2 | 3, 1 | 2 | 3]> = [
      [1, 3],
      [2, 2],
      [3, 1],
    ];
    for (const [t1, t2] of inversePairs) {
      const moved = applyMove(solved, { face, turns: t1 });
      const restored = applyMove(moved, { face, turns: t2 });
      assert(
        cubesEqual(restored, solved),
        `${formatMove({ face, turns: t1 })} + ${formatMove({ face, turns: t2 })} did not restore cube`,
      );
    }

    // X2 === два X, X' === три X
    const doubleDirect = applyMove(solved, { face, turns: 2 });
    const doubleRepeated = applyMoves(solved, [
      { face, turns: 1 },
      { face, turns: 1 },
    ]);
    assert(cubesEqual(doubleDirect, doubleRepeated), `${face}2 !== ${face} ${face}`);

    const primeDirect = applyMove(solved, { face, turns: 3 });
    const primeRepeated = applyMoves(solved, [
      { face, turns: 1 },
      { face, turns: 1 },
      { face, turns: 1 },
    ]);
    assert(cubesEqual(primeDirect, primeRepeated), `${face}' !== ${face} ${face} ${face}`);
  }

  // Явні перевірки U2 = U + U та R' = R + R + R через parseScramble
  assert(
    cubesEqual(
      scrambleCube(parseScramble('U2')),
      applyMoves(solved, [
        { face: 'U', turns: 1 },
        { face: 'U', turns: 1 },
      ]),
    ),
    'parseScramble("U2") !== two U moves',
  );
  assert(
    cubesEqual(
      scrambleCube(parseScramble("R'")),
      applyMoves(solved, [
        { face: 'R', turns: 1 },
        { face: 'R', turns: 1 },
        { face: 'R', turns: 1 },
      ]),
    ),
    'parseScramble("R\'") !== three R moves',
  );

  // 3. Перехресна узгодженість граней (групові тотожності 3x3)
  const sexyMove = parseScramble("R U R' U'");
  let sexyState = solvedCube();
  for (let i = 0; i < 6; i += 1) {
    sexyState = applyMoves(sexyState, sexyMove);
    assertValidInvariants(sexyState, `(R U R' U')^${i + 1}`);
  }
  assert(cubesEqual(sexyState, solved), "(R U R' U')^6 did not return to solved state");

  const adjacentPairs: ReadonlyArray<readonly [Face, Face]> = [
    ['R', 'U'],
    ['F', 'R'],
    ['D', 'F'],
    ['L', 'D'],
    ['B', 'L'],
  ];
  for (const [f1, f2] of adjacentPairs) {
    const pair: Move[] = [
      { face: f1, turns: 1 },
      { face: f2, turns: 1 },
    ];
    let pairState = solvedCube();
    for (let i = 0; i < 105; i += 1) {
      pairState = applyMoves(pairState, pair);
    }
    assert(cubesEqual(pairState, solved), `(${f1} ${f2})^105 did not return to solved state`);
  }

  // 4. randomScramble + parseScramble(formatScramble(moves)) === moves
  const seeded = createSeededRandom(42);
  const scramble = randomScramble(20, seeded);
  assert(scramble.length === 20, `randomScramble(20) returned ${scramble.length} moves`);
  for (let i = 1; i < scramble.length; i += 1) {
    const prev = scramble[i - 1];
    const curr = scramble[i];
    assert(prev !== undefined && curr !== undefined, 'scramble contains undefined move');
    assert(curr.face !== prev.face, `consecutive same face ${curr.face} at index ${i}`);
    assert(
      curr.face !== OPPOSITE_FACE[prev.face],
      `consecutive opposite faces ${prev.face}/${curr.face} at index ${i}`,
    );
  }
  assertValidInvariants(scrambleCube(scramble), 'randomScramble(20)');

  const reparsed = parseScramble(formatScramble(scramble));
  assert(reparsed.length === scramble.length, 'parseScramble/formatScramble length mismatch');
  for (let i = 0; i < scramble.length; i += 1) {
    const a = scramble[i];
    const b = reparsed[i];
    assert(
      a !== undefined && b !== undefined && a.face === b.face && a.turns === b.turns,
      `parseScramble/formatScramble mismatch at index ${i}`,
    );
  }

  // 5. Невалідні вхідні рядки мають кидати Error
  assertThrowsError(() => parseScramble(''), 'parseScramble("")');
  assertThrowsError(() => parseScramble('   '), 'parseScramble("   ")');
  assertThrowsError(() => parseScramble('U3'), 'parseScramble("U3")');
  assertThrowsError(() => parseScramble('Uw'), 'parseScramble("Uw")');
  assertThrowsError(() => parseScramble('U U'), 'parseScramble("U U")');
}
