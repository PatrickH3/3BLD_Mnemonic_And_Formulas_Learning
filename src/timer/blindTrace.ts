import type { CubeState } from './cube';
import { applyMove, applyMoves, randomScramble, scrambleCube, solvedCube } from './cube';
import cornersData from '../../pairs-y2awmo.json';
import edgesData from '../../pairs-uf-edges.json';

type CubeFace = keyof CubeState;
type CubeSticker = CubeState[CubeFace][number];
type CubeMove = Parameters<typeof applyMove>[1];

export type BlindPair = {
  piece: 'edges' | 'corners';
  letters: string;
  stickers: string[];
  cycleBreak: boolean;
  parity: boolean;
  note: string;
  formula: string;
  mnemonics: string[];
};

export type Oriented = {
  piece: 'edges' | 'corners';
  slot: string;
  stickers: string[];
  turn: 'flip' | 'CW' | 'CCW';
};

export type BlindSolution = {
  edges: BlindPair[];
  corners: BlindPair[];
  parity: boolean;
  flips: Oriented[];
  twists: Oriented[];
  parityAlg: string;
};

type RawMnemonic = string | { text?: string };
type RawLetter = { letter: string; sticker: string };
type RawPair = {
  pair: string;
  l1?: string;
  l2?: string;
  s1?: string;
  s2?: string;
  formula?: string;
  mnemonics?: RawMnemonic[];
};
type RawDataset = {
  letters: RawLetter[];
  pairs: RawPair[];
};

type ParsedPairEntry = {
  pair: string;
  s1: string;
  s2: string;
  formula: string;
  mnemonics: string[];
};

type PieceDef = {
  slot: string;
  stickers: readonly string[];
};

type PieceInfo = {
  pieceIndex: number;
  orientation: number;
  stickers: readonly string[];
};

type TracedTarget = {
  sticker: string;
  cycleBreak: boolean;
};

const PARITY_ALG = "R U R' F' R U R' U' R' F R2 U' R' U'";

const EDGE_BUFFER_SLOT = 'UF';
const EDGE_PARITY_SLOT = 'UR';
const CORNER_BUFFER_SLOT = 'UFR';
const CORNER_PARITY_SLOT = 'UBR';

// Відомі 6 реберних формул із JSON, які не збігаються з циклом UF -> s1 -> s2.
const KNOWN_EDGE_FORMULA_MISMATCHES: ReadonlySet<string> = new Set<string>([
  'БЧ',
  'ПЖ',
  'СЖ',
  'ТЖ',
  'ТП',
  'ХЗ',
]);

const KOCIEMBA_FACES: readonly CubeFace[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE_OFFSETS: Readonly<Record<CubeFace, number>> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

const FACELET_NAMES: readonly string[] = KOCIEMBA_FACES.flatMap((face) =>
  Array.from({ length: 9 }, (_, i) => `${face}${i + 1}`),
);

const FACELET_INDEX: Readonly<Record<string, number>> = Object.fromEntries(
  FACELET_NAMES.map((name, idx) => [name, idx]),
);

// Геометрична відповідність назви стікера індексу в масиві Kociemba (U, R, F, D, L, B).
const STICKER_TO_FACELET: Readonly<Record<string, string>> = {
  // Кути
  UFR: 'U9',
  FUR: 'F3',
  RUF: 'R1',
  UBR: 'U3',
  BUR: 'B1',
  RUB: 'R3',
  UBL: 'U1',
  LUB: 'L1',
  BUL: 'B3',
  UFL: 'U7',
  FUL: 'F1',
  LUF: 'L3',
  DFL: 'D1',
  FDL: 'F7',
  LDF: 'L9',
  DBL: 'D7',
  LDB: 'L7',
  BDL: 'B9',
  DBR: 'D9',
  BDR: 'B7',
  RDB: 'R9',
  DFR: 'D3',
  RDF: 'R7',
  FDR: 'F9',
  // Ребра
  UF: 'U8',
  FU: 'F2',
  UB: 'U2',
  BU: 'B2',
  UR: 'U6',
  RU: 'R2',
  UL: 'U4',
  LU: 'L2',
  LB: 'L4',
  BL: 'B6',
  BR: 'B4',
  RB: 'R6',
  RF: 'R4',
  FR: 'F6',
  FL: 'F4',
  LF: 'L6',
  DB: 'D8',
  BD: 'B8',
  DR: 'D6',
  RD: 'R8',
  DF: 'D2',
  FD: 'F8',
  DL: 'D4',
  LD: 'L8',
};

const STICKER_INDEX: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(STICKER_TO_FACELET).map(([sticker, facelet]) => {
    const idx = FACELET_INDEX[facelet];
    if (idx === undefined) {
      throw new Error(`Unknown facelet "${facelet}" for sticker "${sticker}"`);
    }
    return [sticker, idx];
  }),
);

// Для кожного кута стікери впорядковані CW (погляд ззовні на кут), починаючи з U/D-стікера:
// turn: 'CW'  -> цикл stickers[0] -> stickers[1] -> stickers[2] -> stickers[0] (повертає U/D на місце);
// turn: 'CCW' -> цикл stickers[0] -> stickers[2] -> stickers[1] -> stickers[0].
const CORNER_DEFS: readonly PieceDef[] = [
  { slot: 'UFR', stickers: ['UFR', 'RUF', 'FUR'] }, // 0 = буфер
  { slot: 'UBR', stickers: ['UBR', 'BUR', 'RUB'] }, // 1 = ціль паритету
  { slot: 'UBL', stickers: ['UBL', 'LUB', 'BUL'] },
  { slot: 'UFL', stickers: ['UFL', 'FUL', 'LUF'] },
  { slot: 'DFR', stickers: ['DFR', 'FDR', 'RDF'] },
  { slot: 'DBR', stickers: ['DBR', 'RDB', 'BDR'] },
  { slot: 'DBL', stickers: ['DBL', 'BDL', 'LDB'] },
  { slot: 'DFL', stickers: ['DFL', 'LDF', 'FDL'] },
];

const EDGE_DEFS: readonly PieceDef[] = [
  { slot: 'UF', stickers: ['UF', 'FU'] }, // 0 = буфер
  { slot: 'UR', stickers: ['UR', 'RU'] }, // 1 = ціль паритету
  { slot: 'UB', stickers: ['UB', 'BU'] },
  { slot: 'UL', stickers: ['UL', 'LU'] },
  { slot: 'FR', stickers: ['FR', 'RF'] },
  { slot: 'FL', stickers: ['FL', 'LF'] },
  { slot: 'BR', stickers: ['BR', 'RB'] },
  { slot: 'BL', stickers: ['BL', 'LB'] },
  { slot: 'DF', stickers: ['DF', 'FD'] },
  { slot: 'DR', stickers: ['DR', 'RD'] },
  { slot: 'DB', stickers: ['DB', 'BD'] },
  { slot: 'DL', stickers: ['DL', 'LD'] },
];

function buildPieceKey(chars: readonly string[]): string {
  return [...chars].sort().join('');
}

function buildPieceByKey(
  defs: readonly PieceDef[],
): ReadonlyMap<string, { index: number; stickers: readonly string[] }> {
  const map = new Map<string, { index: number; stickers: readonly string[] }>();
  defs.forEach((def, index) => {
    const key = buildPieceKey(def.stickers.map((s) => s.charAt(0)));
    map.set(key, { index, stickers: def.stickers });
  });
  return map;
}

function buildStickerInfo(defs: readonly PieceDef[]): ReadonlyMap<string, PieceInfo> {
  const map = new Map<string, PieceInfo>();
  defs.forEach((def, pieceIndex) => {
    def.stickers.forEach((sticker, orientation) => {
      map.set(sticker, { pieceIndex, orientation, stickers: def.stickers });
    });
  });
  return map;
}

const CORNER_BY_KEY = buildPieceByKey(CORNER_DEFS);
const EDGE_BY_KEY = buildPieceByKey(EDGE_DEFS);
const CORNER_STICKER_INFO = buildStickerInfo(CORNER_DEFS);
const EDGE_STICKER_INFO = buildStickerInfo(EDGE_DEFS);

// Kociemba FaceletMove: next[dest] = cur[src], де dest = perm[src].
function parseFaceletMove(spec: string): readonly number[] {
  return spec.split(',').map((raw) => {
    const token = raw.trim();
    const idx = FACELET_INDEX[token];
    if (idx === undefined) {
      throw new Error(`Invalid Kociemba facelet "${token}"`);
    }
    return idx;
  });
}

function composePerm(p1: readonly number[], p2: readonly number[]): readonly number[] {
  const out = new Array<number>(54);
  for (let i = 0; i < 54; i += 1) {
    const mid = p1[i];
    if (mid === undefined) throw new Error(`Missing permutation index ${i}`);
    const dst = p2[mid];
    if (dst === undefined) throw new Error(`Missing permutation index ${mid}`);
    out[i] = dst;
  }
  return out;
}

function invertPerm(p: readonly number[]): readonly number[] {
  const inv = new Array<number>(54);
  for (let src = 0; src < 54; src += 1) {
    const dst = p[src];
    if (dst === undefined) throw new Error(`Missing permutation index ${src}`);
    inv[dst] = src;
  }
  return inv;
}

function makeCyclePerm(cycles: ReadonlyArray<readonly string[]>): readonly number[] {
  const p = Array.from({ length: 54 }, (_, i) => i);
  for (const cycle of cycles) {
    for (let i = 0; i < cycle.length; i += 1) {
      const fromName = cycle[i];
      const toName = cycle[(i + 1) % cycle.length];
      if (fromName === undefined || toName === undefined) {
        throw new Error('Invalid cycle definition');
      }
      const fromIdx = FACELET_INDEX[fromName];
      const toIdx = FACELET_INDEX[toName];
      if (fromIdx === undefined || toIdx === undefined) {
        throw new Error(`Invalid facelet in cycle: ${fromName} -> ${toName}`);
      }
      p[fromIdx] = toIdx;
    }
  }
  return p;
}

const U_PERM = parseFaceletMove(
  'U3,U6,U9,U2,U5,U8,U1,U4,U7,F1,F2,F3,R4,R5,R6,R7,R8,R9,L1,L2,L3,F4,F5,F6,F7,F8,F9,D1,D2,D3,D4,D5,D6,D7,D8,D9,B1,B2,B3,L4,L5,L6,L7,L8,L9,R1,R2,R3,B4,B5,B6,B7,B8,B9',
);
const R_PERM = parseFaceletMove(
  'U1,U2,B7,U4,U5,B4,U7,U8,B1,R3,R6,R9,R2,R5,R8,R1,R4,R7,F1,F2,U3,F4,F5,U6,F7,F8,U9,D1,D2,F3,D4,D5,F6,D7,D8,F9,L1,L2,L3,L4,L5,L6,L7,L8,L9,D9,B2,B3,D6,B5,B6,D3,B8,B9',
);
const F_PERM = parseFaceletMove(
  'U1,U2,U3,U4,U5,U6,R1,R4,R7,D3,R2,R3,D2,R5,R6,D1,R8,R9,F3,F6,F9,F2,F5,F8,F1,F4,F7,L3,L6,L9,D4,D5,D6,D7,D8,D9,L1,L2,U9,L4,L5,U8,L7,L8,U7,B1,B2,B3,B4,B5,B6,B7,B8,B9',
);
const D_PERM = parseFaceletMove(
  'U1,U2,U3,U4,U5,U6,U7,U8,U9,R1,R2,R3,R4,R5,R6,B7,B8,B9,F1,F2,F3,F4,F5,F6,R7,R8,R9,D3,D6,D9,D2,D5,D8,D1,D4,D7,L1,L2,L3,L4,L5,L6,F7,F8,F9,B1,B2,B3,B4,B5,B6,L7,L8,L9',
);
const L_PERM = parseFaceletMove(
  'F1,U2,U3,F4,U5,U6,F7,U8,U9,R1,R2,R3,R4,R5,R6,R7,R8,R9,D1,F2,F3,D4,F5,F6,D7,F8,F9,B9,D2,D3,B6,D5,D6,B3,D8,D9,L3,L6,L9,L2,L5,L8,L1,L4,L7,B1,B2,U7,B4,B5,U4,B7,B8,U1',
);
const B_PERM = parseFaceletMove(
  'L7,L4,L1,U4,U5,U6,U7,U8,U9,R1,R2,U1,R4,R5,U2,R7,R8,U3,F1,F2,F3,F4,F5,F6,F7,F8,F9,D1,D2,D3,D4,D5,D6,R9,R6,R3,D7,L2,L3,D8,L5,L6,D9,L8,L9,B3,B6,B9,B2,B5,B8,B1,B4,B7',
);

const BASE_FACE_PERMS: Readonly<Record<CubeFace, readonly number[]>> = {
  U: U_PERM,
  R: R_PERM,
  F: F_PERM,
  D: D_PERM,
  L: L_PERM,
  B: B_PERM,
};

// M як L, E як D, S як F.
const M_PERM = makeCyclePerm([
  ['U2', 'F2', 'D2', 'B8'],
  ['U5', 'F5', 'D5', 'B5'],
  ['U8', 'F8', 'D8', 'B2'],
]);
const E_PERM = makeCyclePerm([
  ['F4', 'R4', 'B4', 'L4'],
  ['F5', 'R5', 'B5', 'L5'],
  ['F6', 'R6', 'B6', 'L6'],
]);
const S_PERM = makeCyclePerm([
  ['U4', 'R2', 'D6', 'L8'],
  ['U5', 'R5', 'D5', 'L5'],
  ['U6', 'R8', 'D4', 'L2'],
]);

// Широкі: r = R M', l = L M, u = U E', d = D E, f = F S, b = B S'.
const r_PERM = composePerm(R_PERM, invertPerm(M_PERM));
const l_PERM = composePerm(L_PERM, M_PERM);
const u_PERM = composePerm(U_PERM, invertPerm(E_PERM));
const d_PERM = composePerm(D_PERM, E_PERM);
const f_PERM = composePerm(F_PERM, S_PERM);
const b_PERM = composePerm(B_PERM, invertPerm(S_PERM));

const x_PERM = composePerm(r_PERM, invertPerm(L_PERM));
const y_PERM = composePerm(u_PERM, invertPerm(D_PERM));
const z_PERM = composePerm(f_PERM, invertPerm(B_PERM));

const MOVE_PERMS: Readonly<Record<string, readonly number[]>> = {
  U: U_PERM,
  R: R_PERM,
  F: F_PERM,
  D: D_PERM,
  L: L_PERM,
  B: B_PERM,
  M: M_PERM,
  E: E_PERM,
  S: S_PERM,
  r: r_PERM,
  l: l_PERM,
  u: u_PERM,
  d: d_PERM,
  f: f_PERM,
  b: b_PERM,
  Rw: r_PERM,
  Lw: l_PERM,
  Uw: u_PERM,
  Dw: d_PERM,
  Fw: f_PERM,
  Bw: b_PERM,
  x: x_PERM,
  y: y_PERM,
  z: z_PERM,
};

type AlgMove = { symbol: string; turns: 1 | 2 | 3 };

const MOVE_CHAR_SET = new Set<string>('URFDLBMESrludfbxyz'.split(''));
const WIDE_CAPABLE_SET = new Set<string>('URFDLB'.split(''));

function normalizeAlgText(raw: string): string {
  return raw
    .replace(/[\u2032\u2019\u2018\u0060]/g, "'")
    .replace(/\uff1a/g, ':')
    .replace(/\u00a0/g, ' ');
}

function invertAlgSeq(seq: readonly AlgMove[]): AlgMove[] {
  const out: AlgMove[] = [];
  for (let i = seq.length - 1; i >= 0; i -= 1) {
    const move = seq[i];
    if (move === undefined) continue;
    const invTurns = ((4 - move.turns) % 4) as 1 | 2 | 3;
    out.push({ symbol: move.symbol, turns: invTurns });
  }
  return out;
}

function parseFormula(raw: string): AlgMove[] {
  const text = normalizeAlgText(raw);
  const len = text.length;
  let pos = 0;

  const skipWs = () => {
    while (pos < len && /\s/.test(text.charAt(pos))) {
      pos += 1;
    }
  };

  const readModifier = (): { repeat: number; invert: boolean } => {
    const two = text.slice(pos, pos + 2);
    if (two === "2'" || two === "'2") {
      pos += 2;
      return { repeat: 2, invert: true };
    }
    if (two === "3'" || two === "'3") {
      pos += 2;
      return { repeat: 3, invert: true };
    }
    const ch = text.charAt(pos);
    if (ch === '2') {
      pos += 1;
      return { repeat: 2, invert: false };
    }
    if (ch === '3') {
      pos += 1;
      return { repeat: 3, invert: false };
    }
    if (ch === "'") {
      pos += 1;
      return { repeat: 1, invert: true };
    }
    return { repeat: 1, invert: false };
  };

  const applyModifier = (
    seq: readonly AlgMove[],
    mod: { repeat: number; invert: boolean },
  ): AlgMove[] => {
    const repeated: AlgMove[] = [];
    for (let i = 0; i < mod.repeat; i += 1) {
      repeated.push(...seq);
    }
    return mod.invert ? invertAlgSeq(repeated) : repeated;
  };

  const parseExpr = (stopChars: string): AlgMove[] => {
    const seq: AlgMove[] = [];
    while (true) {
      skipWs();
      if (pos >= len) break;
      const ch = text.charAt(pos);
      if (stopChars.includes(ch)) break;

      if (ch === '[') {
        pos += 1;
        const inner = parseBracket();
        skipWs();
        if (pos >= len || text.charAt(pos) !== ']') {
          throw new Error(`Missing ']' in formula: "${raw}"`);
        }
        pos += 1;
        seq.push(...applyModifier(inner, readModifier()));
      } else if (ch === '(') {
        pos += 1;
        const inner = parseExpr(')');
        skipWs();
        if (pos >= len || text.charAt(pos) !== ')') {
          throw new Error(`Missing ')' in formula: "${raw}"`);
        }
        pos += 1;
        seq.push(...applyModifier(inner, readModifier()));
      } else if (MOVE_CHAR_SET.has(ch)) {
        let symbol = ch;
        pos += 1;
        if (WIDE_CAPABLE_SET.has(ch) && pos < len && text.charAt(pos) === 'w') {
          symbol = `${ch}w`;
          pos += 1;
        }
        const mod = readModifier();
        const mod4 = mod.repeat % 4;
        const turns = mod.invert ? (4 - mod4) % 4 : mod4;
        if (turns === 1 || turns === 2 || turns === 3) {
          seq.push({ symbol, turns });
        }
      } else {
        throw new Error(`Unexpected token "${ch}" at index ${pos} in formula: "${raw}"`);
      }
    }
    return seq;
  };

  const parseBracket = (): AlgMove[] => {
    const first = parseExpr(':,]');
    skipWs();
    const sep = text.charAt(pos);
    if (sep === ':') {
      pos += 1;
      const second = parseBracket();
      return [...first, ...second, ...invertAlgSeq(first)];
    }
    if (sep === ',') {
      pos += 1;
      const second = parseExpr(']');
      return [...first, ...second, ...invertAlgSeq(first), ...invertAlgSeq(second)];
    }
    return first;
  };

  const result = parseExpr('');
  skipWs();
  if (pos !== len) {
    throw new Error(`Unexpected trailing character "${text.charAt(pos)}" in formula: "${raw}"`);
  }
  return result;
}

function applyPermOnce<T>(arr: readonly T[], perm: readonly number[]): T[] {
  const next = new Array<T>(54);
  for (let src = 0; src < 54; src += 1) {
    const dst = perm[src];
    const value = arr[src];
    if (dst === undefined || value === undefined) {
      throw new Error(`Invalid facelet index ${src}`);
    }
    next[dst] = value;
  }
  return next;
}

function applyAlgMoves<T>(arr: readonly T[], moves: readonly AlgMove[]): T[] {
  let cur: T[] = [...arr];
  for (const move of moves) {
    const perm = MOVE_PERMS[move.symbol];
    if (!perm) {
      throw new Error(`Unsupported move symbol "${move.symbol}"`);
    }
    for (let t = 0; t < move.turns; t += 1) {
      cur = applyPermOnce(cur, perm);
    }
  }
  return cur;
}

function extractMnemonics(raw?: readonly RawMnemonic[]): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      if (item.length > 0) out.push(item);
    } else if (item && typeof item.text === 'string' && item.text.length > 0) {
      out.push(item.text);
    }
  }
  return out;
}

function loadDatasetMaps(
  raw: RawDataset,
  label: string,
): {
  letterBySticker: ReadonlyMap<string, string>;
  stickerByLetter: ReadonlyMap<string, string>;
  pairMap: ReadonlyMap<string, ParsedPairEntry>;
} {
  const letterBySticker = new Map<string, string>();
  const stickerByLetter = new Map<string, string>();
  for (const entry of raw.letters) {
    if (typeof entry.letter !== 'string' || typeof entry.sticker !== 'string') {
      throw new Error(`Invalid letter entry in ${label}`);
    }
    letterBySticker.set(entry.sticker, entry.letter);
    stickerByLetter.set(entry.letter, entry.sticker);
  }

  const pairMap = new Map<string, ParsedPairEntry>();
  for (const entry of raw.pairs) {
    if (typeof entry.pair !== 'string') {
      throw new Error(`Invalid pair entry in ${label}`);
    }
    const l1 = typeof entry.l1 === 'string' ? entry.l1 : entry.pair.slice(0, 1);
    const l2 = typeof entry.l2 === 'string' ? entry.l2 : entry.pair.slice(1, 2);
    const s1 =
      typeof entry.s1 === 'string' ? entry.s1 : (stickerByLetter.get(l1) ?? '');
    const s2 =
      typeof entry.s2 === 'string' ? entry.s2 : (stickerByLetter.get(l2) ?? '');
    pairMap.set(entry.pair, {
      pair: entry.pair,
      s1,
      s2,
      formula: typeof entry.formula === 'string' ? entry.formula : '',
      mnemonics: extractMnemonics(entry.mnemonics),
    });
  }

  return { letterBySticker, stickerByLetter, pairMap };
}

const CORNER_MAPS = loadDatasetMaps(cornersData as unknown as RawDataset, 'pairs-y2awmo.json');
const EDGE_MAPS = loadDatasetMaps(edgesData as unknown as RawDataset, 'pairs-uf-edges.json');

const PARITY_MOVES: readonly AlgMove[] = parseFormula(PARITY_ALG);

function cubeStateToColors(state: CubeState): CubeSticker[] {
  const colors = new Array<CubeSticker>(54);
  for (const face of KOCIEMBA_FACES) {
    const faceStickers = state[face];
    if (faceStickers.length !== 9) {
      throw new Error(`Face "${face}" must have 9 stickers, got ${faceStickers.length}`);
    }
    const offset = FACE_OFFSETS[face];
    for (let i = 0; i < 9; i += 1) {
      const sticker = faceStickers[i];
      if (sticker === undefined) {
        throw new Error(`Missing sticker at ${face}[${i}]`);
      }
      colors[offset + i] = sticker;
    }
  }
  return colors;
}

function getStickerIdx(sticker: string): number {
  const idx = STICKER_INDEX[sticker];
  if (idx === undefined) {
    throw new Error(`Unknown sticker "${sticker}"`);
  }
  return idx;
}

function colorAt(colors: readonly CubeSticker[], sticker: string): CubeSticker {
  const color = colors[getStickerIdx(sticker)];
  if (color === undefined) {
    throw new Error(`Missing color for sticker "${sticker}"`);
  }
  return color;
}

function getPieceTarget(
  colors: readonly CubeSticker[],
  sticker: string,
  stickerInfoMap: ReadonlyMap<string, PieceInfo>,
  byKey: ReadonlyMap<string, { index: number; stickers: readonly string[] }>,
): { homeIndex: number; targetSticker: string } {
  const info = stickerInfoMap.get(sticker);
  if (!info) {
    throw new Error(`Unknown piece sticker "${sticker}"`);
  }
  const slotColors = info.stickers.map((s) => colorAt(colors, s));
  const key = buildPieceKey(slotColors);
  const home = byKey.get(key);
  if (!home) {
    throw new Error(
      `Invalid cube state: unrecognized piece colors "${key}" at ${info.stickers[0]}`,
    );
  }
  const targetColor = slotColors[info.orientation];
  if (targetColor === undefined) {
    throw new Error(`Missing sticker orientation ${info.orientation} at "${sticker}"`);
  }
  const targetSticker = home.stickers.find((s) => s.charAt(0) === targetColor);
  if (targetSticker === undefined) {
    throw new Error(`Invalid piece orientation at "${sticker}" for color "${targetColor}"`);
  }
  return { homeIndex: home.index, targetSticker };
}

function traceTargets(
  colors: readonly CubeSticker[],
  defs: readonly PieceDef[],
  stickerInfoMap: ReadonlyMap<string, PieceInfo>,
  byKey: ReadonlyMap<string, { index: number; stickers: readonly string[] }>,
  bufferIndex: number,
): TracedTarget[] {
  const n = defs.length;
  const visited = new Array<boolean>(n).fill(false);
  visited[bufferIndex] = true;

  // Деталь на своєму місці (зібрана або фліп/твіст на місці) не ставиться в цикл.
  for (let i = 0; i < n; i += 1) {
    if (i === bufferIndex) continue;
    const def = defs[i];
    const primary = def?.stickers[0];
    if (!def || primary === undefined) continue;
    const { homeIndex } = getPieceTarget(colors, primary, stickerInfoMap, byKey);
    if (homeIndex === i) {
      visited[i] = true;
    }
  }

  const targets: TracedTarget[] = [];
  const bufferDef = defs[bufferIndex];
  const bufferPrimary = bufferDef?.stickers[0];
  if (!bufferDef || bufferPrimary === undefined) {
    throw new Error('Missing buffer piece definition');
  }

  let current = getPieceTarget(colors, bufferPrimary, stickerInfoMap, byKey);
  let guard = 0;
  while (current.homeIndex !== bufferIndex) {
    guard += 1;
    if (guard > n * 3) {
      throw new Error('Infinite loop detected while tracing buffer cycle');
    }
    targets.push({ sticker: current.targetSticker, cycleBreak: false });
    visited[current.homeIndex] = true;
    current = getPieceTarget(colors, current.targetSticker, stickerInfoMap, byKey);
  }

  while (true) {
    const breakIndex = visited.findIndex((done) => !done);
    if (breakIndex === -1) break;
    const breakDef = defs[breakIndex];
    const breakPrimary = breakDef?.stickers[0];
    if (!breakDef || breakPrimary === undefined) break;

    targets.push({ sticker: breakPrimary, cycleBreak: true });
    let next = getPieceTarget(colors, breakPrimary, stickerInfoMap, byKey);
    let breakGuard = 0;
    while (true) {
      breakGuard += 1;
      if (breakGuard > n * 3) {
        throw new Error('Infinite loop detected during cycle break tracing');
      }
      targets.push({ sticker: next.targetSticker, cycleBreak: false });
      visited[next.homeIndex] = true;
      if (next.homeIndex === breakIndex) break;
      next = getPieceTarget(colors, next.targetSticker, stickerInfoMap, byKey);
    }
  }

  return targets;
}

function applyThreeCycle<T>(
  state: readonly T[],
  bufferSticker: string,
  s1: string,
  s2: string,
  infoMap: ReadonlyMap<string, PieceInfo>,
): T[] {
  const bufInfo = infoMap.get(bufferSticker);
  const info1 = infoMap.get(s1);
  const info2 = infoMap.get(s2);
  if (!bufInfo || !info1 || !info2) {
    throw new Error(`Invalid stickers in 3-cycle: ${bufferSticker} -> ${s1} -> ${s2}`);
  }
  if (
    bufInfo.pieceIndex === info1.pieceIndex ||
    info1.pieceIndex === info2.pieceIndex ||
    bufInfo.pieceIndex === info2.pieceIndex
  ) {
    throw new Error(`3-cycle cannot touch the same piece twice: ${bufferSticker} -> ${s1} -> ${s2}`);
  }

  const k = bufInfo.stickers.length;
  const next = [...state];
  for (let j = 0; j < k; j += 1) {
    const sb = bufInfo.stickers[(bufInfo.orientation + j) % k];
    const st1 = info1.stickers[(info1.orientation + j) % k];
    const st2 = info2.stickers[(info2.orientation + j) % k];
    if (sb === undefined || st1 === undefined || st2 === undefined) {
      throw new Error('Corrupted piece definition in 3-cycle');
    }
    const ib = getStickerIdx(sb);
    const i1 = getStickerIdx(st1);
    const i2 = getStickerIdx(st2);
    const vb = state[ib];
    const v1 = state[i1];
    const v2 = state[i2];
    if (vb === undefined || v1 === undefined || v2 === undefined) {
      throw new Error('Missing facelet value in 3-cycle');
    }
    next[i1] = vb;
    next[i2] = v1;
    next[ib] = v2;
  }
  return next;
}

function applyFlip(colors: readonly CubeSticker[], stickers: readonly string[]): CubeSticker[] {
  const s0 = stickers[0];
  const s1 = stickers[1];
  if (s0 === undefined || s1 === undefined) {
    throw new Error('Flip requires 2 stickers');
  }
  const i0 = getStickerIdx(s0);
  const i1 = getStickerIdx(s1);
  const next = [...colors];
  const v0 = colors[i0];
  const v1 = colors[i1];
  if (v0 === undefined || v1 === undefined) {
    throw new Error('Missing sticker color for flip');
  }
  next[i0] = v1;
  next[i1] = v0;
  return next;
}

function applyTwist(
  colors: readonly CubeSticker[],
  stickers: readonly string[],
  turn: 'CW' | 'CCW',
): CubeSticker[] {
  const s0 = stickers[0];
  const s1 = stickers[1];
  const s2 = stickers[2];
  if (s0 === undefined || s1 === undefined || s2 === undefined) {
    throw new Error('Twist requires 3 stickers');
  }
  const i0 = getStickerIdx(s0);
  const i1 = getStickerIdx(s1);
  const i2 = getStickerIdx(s2);
  const next = [...colors];
  const v0 = colors[i0];
  const v1 = colors[i1];
  const v2 = colors[i2];
  if (v0 === undefined || v1 === undefined || v2 === undefined) {
    throw new Error('Missing sticker color for twist');
  }
  if (turn === 'CW') {
    next[i1] = v0;
    next[i2] = v1;
    next[i0] = v2;
  } else {
    next[i2] = v0;
    next[i1] = v2;
    next[i0] = v1;
  }
  return next;
}

function buildBlindPair(
  piece: 'edges' | 'corners',
  s1: string,
  s2: string,
  cycleBreak: boolean,
  parity: boolean,
): BlindPair {
  const maps = piece === 'edges' ? EDGE_MAPS : CORNER_MAPS;
  const l1 = maps.letterBySticker.get(s1);
  const l2 = maps.letterBySticker.get(s2);
  const letters = `${l1 ?? '?'}${l2 ?? '?'}`;
  const entry = maps.pairMap.get(letters);

  if (!entry) {
    return {
      piece,
      letters,
      stickers: [s1, s2],
      cycleBreak,
      parity,
      note: `Пари «${letters}» (${s1} → ${s2}) немає у файлі JSON.`,
      formula: '',
      mnemonics: [],
    };
  }

  let note = '';
  if (piece === 'edges' && KNOWN_EDGE_FORMULA_MISMATCHES.has(letters)) {
    note =
      'Увага: напрямок формули в JSON не збігається з циклом UF → s1 → s2 — перевірте перед виконанням.';
  }

  return {
    piece,
    letters,
    stickers: [s1, s2],
    cycleBreak,
    parity,
    note,
    formula: entry.formula,
    mnemonics: [...entry.mnemonics],
  };
}

function pairTargets(
  piece: 'edges' | 'corners',
  targets: readonly TracedTarget[],
  parity: boolean,
  paritySlot: string,
  infoMap: ReadonlyMap<string, PieceInfo>,
): BlindPair[] {
  const maps = piece === 'edges' ? EDGE_MAPS : CORNER_MAPS;
  const parityInfo = infoMap.get(paritySlot);
  if (!parityInfo) {
    throw new Error(`Missing parity slot definition for "${paritySlot}"`);
  }

  const work = [...targets];
  let specialNotePair: BlindPair | null = null;
  let lastIsParityPair = false;

  if (parity) {
    const last = work[work.length - 1];
    if (!last) {
      throw new Error(`Expected non-empty targets for parity (${piece})`);
    }
    const lastInfo = infoMap.get(last.sticker);
    if (!lastInfo) {
      throw new Error(`Unknown target sticker "${last.sticker}"`);
    }

    if (lastInfo.pieceIndex === parityInfo.pieceIndex) {
      work.pop();
      if (last.sticker !== paritySlot) {
        const letter = maps.letterBySticker.get(last.sticker) ?? '?';
        const orientWord = piece === 'edges' ? 'фліп' : 'твіст';
        specialNotePair = {
          piece,
          letters: letter,
          stickers: [last.sticker],
          cycleBreak: last.cycleBreak,
          parity: true,
          note: `Остання непарна ціль — інший стікер деталі ${paritySlot} (${last.sticker}). 3-цикл не створюється; після Jb-perm потрібен ${orientWord} (див. «${piece === 'edges' ? 'Фліпи' : 'Твісти'}»).`,
          formula: '',
          mnemonics: [],
        };
      }
    } else {
      work.push({ sticker: paritySlot, cycleBreak: false });
      lastIsParityPair = true;
    }
  }

  const pairs: BlindPair[] = [];
  for (let i = 0; i < work.length; i += 2) {
    const first = work[i];
    const second = work[i + 1];
    if (!first || !second) {
      throw new Error(`Unpaired target remaining for ${piece}`);
    }
    const isParity = lastIsParityPair && i + 2 === work.length;
    pairs.push(
      buildBlindPair(
        piece,
        first.sticker,
        second.sticker,
        first.cycleBreak || second.cycleBreak,
        isParity,
      ),
    );
  }

  if (specialNotePair) {
    pairs.push(specialNotePair);
  }

  return pairs;
}

export function solveBlind(state: CubeState): BlindSolution {
  const colors = cubeStateToColors(state);

  const edgeTargets = traceTargets(colors, EDGE_DEFS, EDGE_STICKER_INFO, EDGE_BY_KEY, 0);
  const cornerTargets = traceTargets(colors, CORNER_DEFS, CORNER_STICKER_INFO, CORNER_BY_KEY, 0);

  if (edgeTargets.length % 2 !== cornerTargets.length % 2) {
    throw new Error(
      `Invalid cube state: edge parity (${edgeTargets.length}) !== corner parity (${cornerTargets.length})`,
    );
  }

  const parity = edgeTargets.length % 2 === 1;
  const edges = pairTargets('edges', edgeTargets, parity, EDGE_PARITY_SLOT, EDGE_STICKER_INFO);
  const corners = pairTargets(
    'corners',
    cornerTargets,
    parity,
    CORNER_PARITY_SLOT,
    CORNER_STICKER_INFO,
  );

  // Симулюємо всі 3-цикли (+ Jb-perm при паритеті), щоб точно зафіксувати всі фліпи й твісти,
  // включно з буфером та спецвипадком UR/UBR.
  let sim: CubeSticker[] = [...colors];
  for (const pair of edges) {
    if (pair.stickers.length === 2) {
      const s1 = pair.stickers[0];
      const s2 = pair.stickers[1];
      if (s1 !== undefined && s2 !== undefined) {
        sim = applyThreeCycle(sim, EDGE_BUFFER_SLOT, s1, s2, EDGE_STICKER_INFO);
      }
    }
  }
  for (const pair of corners) {
    if (pair.stickers.length === 2) {
      const s1 = pair.stickers[0];
      const s2 = pair.stickers[1];
      if (s1 !== undefined && s2 !== undefined) {
        sim = applyThreeCycle(sim, CORNER_BUFFER_SLOT, s1, s2, CORNER_STICKER_INFO);
      }
    }
  }
  if (parity) {
    sim = applyAlgMoves(sim, PARITY_MOVES);
  }

  const flips: Oriented[] = [];
  for (const def of EDGE_DEFS) {
    const s0 = def.stickers[0];
    const s1 = def.stickers[1];
    if (s0 === undefined || s1 === undefined) continue;
    const c0 = colorAt(sim, s0);
    const c1 = colorAt(sim, s1);
    if (buildPieceKey([c0, c1]) !== buildPieceKey([s0.charAt(0), s1.charAt(0)])) {
      throw new Error(`Edge ${def.slot} did not return to its home slot after cycles + parity`);
    }
    if (c0 !== s0.charAt(0)) {
      flips.push({
        piece: 'edges',
        slot: def.slot,
        stickers: [...def.stickers],
        turn: 'flip',
      });
    }
  }

  const twists: Oriented[] = [];
  for (const def of CORNER_DEFS) {
    const s0 = def.stickers[0];
    const s1 = def.stickers[1];
    const s2 = def.stickers[2];
    if (s0 === undefined || s1 === undefined || s2 === undefined) continue;
    const c0 = colorAt(sim, s0);
    const c1 = colorAt(sim, s1);
    const c2 = colorAt(sim, s2);
    if (
      buildPieceKey([c0, c1, c2]) !== buildPieceKey([s0.charAt(0), s1.charAt(0), s2.charAt(0)])
    ) {
      throw new Error(`Corner ${def.slot} did not return to its home slot after cycles + parity`);
    }
    const udColor = s0.charAt(0);
    if (c1 === udColor) {
      // U/D-колір стоїть на CW-позиції (stickers[1]) -> для збирання крутимо CCW (1 -> 0).
      twists.push({
        piece: 'corners',
        slot: def.slot,
        stickers: [...def.stickers],
        turn: 'CCW',
      });
    } else if (c2 === udColor) {
      // U/D-колір стоїть на CCW-позиції (stickers[2]) -> для збирання крутимо CW (2 -> 0).
      twists.push({
        piece: 'corners',
        slot: def.slot,
        stickers: [...def.stickers],
        turn: 'CW',
      });
    }
  }

  return {
    edges,
    corners,
    parity,
    flips,
    twists,
    parityAlg: parity ? PARITY_ALG : '',
  };
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`selfTestBlindTrace failed: ${message}`);
  }
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function verifySolutionOnCube(state: CubeState, label: string): BlindSolution {
  const sol = solveBlind(state);
  let sim = cubeStateToColors(state);
  const solvedColors = cubeStateToColors(solvedCube());

  for (const pair of sol.edges) {
    if (pair.stickers.length === 2) {
      const s1 = pair.stickers[0];
      const s2 = pair.stickers[1];
      if (s1 !== undefined && s2 !== undefined) {
        sim = applyThreeCycle(sim, EDGE_BUFFER_SLOT, s1, s2, EDGE_STICKER_INFO);
      }
    }
  }
  for (const pair of sol.corners) {
    if (pair.stickers.length === 2) {
      const s1 = pair.stickers[0];
      const s2 = pair.stickers[1];
      if (s1 !== undefined && s2 !== undefined) {
        sim = applyThreeCycle(sim, CORNER_BUFFER_SLOT, s1, s2, CORNER_STICKER_INFO);
      }
    }
  }
  if (sol.parity) {
    assert(sol.parityAlg === PARITY_ALG, `${label}: unexpected parityAlg`);
    sim = applyAlgMoves(sim, parseFormula(sol.parityAlg));
  }

  // Перевіряємо, що кожна деталь стоїть у своєму слоті до фліпів/твістів.
  for (const def of EDGE_DEFS) {
    const expected = buildPieceKey(def.stickers.map((s) => s.charAt(0)));
    const actual = buildPieceKey(def.stickers.map((s) => colorAt(sim, s)));
    assert(actual === expected, `${label}: edge ${def.slot} not in home slot`);
  }
  for (const def of CORNER_DEFS) {
    const expected = buildPieceKey(def.stickers.map((s) => s.charAt(0)));
    const actual = buildPieceKey(def.stickers.map((s) => colorAt(sim, s)));
    assert(actual === expected, `${label}: corner ${def.slot} not in home slot`);
  }

  // Застосовуємо записані фліпи та твісти.
  for (const flip of sol.flips) {
    sim = applyFlip(sim, flip.stickers);
  }
  for (const twist of sol.twists) {
    if (twist.turn !== 'CW' && twist.turn !== 'CCW') {
      throw new Error(`selfTestBlindTrace failed: ${label}: invalid twist turn`);
    }
    sim = applyTwist(sim, twist.stickers, twist.turn);
  }

  // Повністю зібраний куб включно з центрами.
  assert(sim.length === 54, `${label}: invalid facelet length`);
  for (let i = 0; i < 54; i += 1) {
    assert(
      sim[i] === solvedColors[i],
      `${label}: sticker ${FACELET_NAMES[i]} is ${sim[i]}, expected ${solvedColors[i]}`,
    );
  }

  return sol;
}

function parseAlgToOuterMoves(raw: string): CubeMove[] {
  return parseFormula(raw).map((m) => {
    if (
      m.symbol !== 'U' &&
      m.symbol !== 'D' &&
      m.symbol !== 'F' &&
      m.symbol !== 'B' &&
      m.symbol !== 'R' &&
      m.symbol !== 'L'
    ) {
      throw new Error(`Expected outer move, got "${m.symbol}"`);
    }
    return { face: m.symbol, turns: m.turns };
  });
}

function checkFormulaDirection(
  label: string,
  bufferSticker: string,
  s1: string,
  s2: string,
  formula: string,
): void {
  const identity = Array.from({ length: 54 }, (_, i) => i);
  const parsed = parseFormula(formula);
  const after = applyAlgMoves(identity, parsed);
  const bufIdx = getStickerIdx(bufferSticker);
  const idx1 = getStickerIdx(s1);
  const idx2 = getStickerIdx(s2);
  assert(
    after[idx1] === bufIdx,
    `${label}: formula "${formula}" did not move buffer ${bufferSticker} to ${s1}`,
  );
  assert(
    after[idx2] === idx1,
    `${label}: formula "${formula}" did not move ${s1} to ${s2}`,
  );
}

function testCubeStateWithColors(colors: readonly CubeSticker[]): CubeState {
  return {
    U: colors.slice(FACE_OFFSETS.U, FACE_OFFSETS.U + 9),
    R: colors.slice(FACE_OFFSETS.R, FACE_OFFSETS.R + 9),
    F: colors.slice(FACE_OFFSETS.F, FACE_OFFSETS.F + 9),
    D: colors.slice(FACE_OFFSETS.D, FACE_OFFSETS.D + 9),
    L: colors.slice(FACE_OFFSETS.L, FACE_OFFSETS.L + 9),
    B: colors.slice(FACE_OFFSETS.B, FACE_OFFSETS.B + 9),
  };
}

export function selfTestBlindTrace(): void {
  // 0. Узгодженість із ./cube для всіх 6 базових граней.
  const solved = solvedCube();
  const solvedColors = cubeStateToColors(solved);
  for (const face of KOCIEMBA_FACES) {
    const viaCube = cubeStateToColors(applyMove(solved, { face, turns: 1 }));
    const viaPerm = applyPermOnce(solvedColors, BASE_FACE_PERMS[face]);
    for (let i = 0; i < 54; i += 1) {
      assert(
        viaCube[i] === viaPerm[i],
        `BASE_FACE_PERMS[${face}] disagrees with ./cube at ${FACELET_NAMES[i]}`,
      );
    }
  }

  // 1. На зібраному кубі solveBlind дає порожні списки.
  const solvedSol = solveBlind(solved);
  assert(solvedSol.edges.length === 0, 'solved cube edges must be empty');
  assert(solvedSol.corners.length === 0, 'solved cube corners must be empty');
  assert(solvedSol.flips.length === 0, 'solved cube flips must be empty');
  assert(solvedSol.twists.length === 0, 'solved cube twists must be empty');
  assert(!solvedSol.parity, 'solved cube parity must be false');
  assert(solvedSol.parityAlg === '', 'solved cube parityAlg must be empty');

  // 2. Усі кутові пари та всі реберні (крім 6 відомих розбіжностей).
  assert(CORNER_MAPS.pairMap.size > 0, 'corners JSON pairs must not be empty');
  for (const [pairKey, entry] of CORNER_MAPS.pairMap.entries()) {
    assert(entry.s1.length > 0 && entry.s2.length > 0, `corner pair ${pairKey} missing stickers`);
    checkFormulaDirection(
      `corner ${pairKey} (${entry.s1}->${entry.s2})`,
      CORNER_BUFFER_SLOT,
      entry.s1,
      entry.s2,
      entry.formula,
    );
  }

  assert(EDGE_MAPS.pairMap.size > 0, 'edges JSON pairs must not be empty');
  for (const [pairKey, entry] of EDGE_MAPS.pairMap.entries()) {
    if (KNOWN_EDGE_FORMULA_MISMATCHES.has(pairKey)) continue;
    assert(entry.s1.length > 0 && entry.s2.length > 0, `edge pair ${pairKey} missing stickers`);
    checkFormulaDirection(
      `edge ${pairKey} (${entry.s1}->${entry.s2})`,
      EDGE_BUFFER_SLOT,
      entry.s1,
      entry.s2,
      entry.formula,
    );
  }

  // 3. 40 випадкових скрамблів із перевіркою наявності паритету, парності, фліпу, твісту й переривання циклу.
  const rng = createSeededRandom(20270102);
  let sawParity = false;
  let sawEven = false;
  let sawFlip = false;
  let sawTwist = false;
  let sawCycleBreak = false;

  for (let i = 0; i < 40; i += 1) {
    const scramble = randomScramble(20, rng);
    const state = scrambleCube(scramble);
    const sol = verifySolutionOnCube(state, `randomScramble #${i + 1}`);
    if (sol.parity) sawParity = true;
    else sawEven = true;
    if (sol.flips.length > 0) sawFlip = true;
    if (sol.twists.length > 0) sawTwist = true;
    if (sol.edges.some((p) => p.cycleBreak) || sol.corners.some((p) => p.cycleBreak)) {
      sawCycleBreak = true;
    }
  }

  assert(sawParity, 'random scrambles did not include a parity case');
  assert(sawEven, 'random scrambles did not include an even (non-parity) case');
  assert(sawFlip, 'random scrambles did not include a flip case');
  assert(sawTwist, 'random scrambles did not include a twist case');
  assert(sawCycleBreak, 'random scrambles did not include a cycle break case');

  // 4. Jb-perm на зібраному кубі міняє місцями саме UF<->UR і UFR<->UBR (решта 44 стікери на місці).
  const jbIdentity = applyAlgMoves(
    Array.from({ length: 54 }, (_, i) => i),
    parseFormula(PARITY_ALG),
  );
  const expectedJbSwaps = new Map<string, string>([
    ['U8', 'U6'],
    ['U6', 'U8'],
    ['F2', 'R2'],
    ['R2', 'F2'],
    ['U9', 'U3'],
    ['U3', 'U9'],
    ['F3', 'R3'],
    ['R3', 'F3'],
    ['R1', 'B1'],
    ['B1', 'R1'],
  ]);
  for (let i = 0; i < 54; i += 1) {
    const name = FACELET_NAMES[i];
    if (name === undefined) continue;
    const expectedName = expectedJbSwaps.get(name) ?? name;
    const actualName = FACELET_NAMES[jbIdentity[i] ?? -1];
    assert(
      actualName === expectedName,
      `Jb-perm moved ${actualName} to ${name}, expected ${expectedName}`,
    );
  }

  // Спецвипадки паритету: чистий Jb-perm, Jb + фліп UR/UF, Jb + твіст UBR/UFR.
  const jbState = applyMoves(solved, parseAlgToOuterMoves(PARITY_ALG));
  const jbSol = verifySolutionOnCube(jbState, 'pure Jb-perm');
  assert(jbSol.parity, 'Jb-perm must have parity');
  assert(jbSol.edges.length === 0, 'pure Jb-perm must not emit extra edge 3-cycle');
  assert(jbSol.corners.length === 0, 'pure Jb-perm must not emit extra corner 3-cycle');

  const jbFlipped = testCubeStateWithColors(
    applyFlip(applyFlip(cubeStateToColors(jbState), ['UF', 'FU']), ['UR', 'RU']),
  );
  const jbFlipSol = verifySolutionOnCube(jbFlipped, 'Jb-perm + flip(UF, UR)');
  assert(
    jbFlipSol.edges.some((p) => p.stickers.length === 1 && p.stickers[0] === 'RU' && p.note.length > 0),
    'expected RU note',
  );
  assert(jbFlipSol.flips.some((f) => f.slot === 'UR'), 'expected UR in flips');

  const jbTwisted = testCubeStateWithColors(
    applyTwist(
      applyTwist(cubeStateToColors(jbState), ['UFR', 'RUF', 'FUR'], 'CW'),
      ['UBR', 'BUR', 'RUB'],
      'CCW',
    ),
  );
  const jbTwistSol = verifySolutionOnCube(jbTwisted, 'Jb-perm + twist(UFR, UBR)');
  assert(
    jbTwistSol.corners.some(
      (p) => p.stickers.length === 1 && (p.stickers[0] === 'BUR' || p.stickers[0] === 'RUB') && p.note.length > 0,
    ),
    'expected UBR twist note',
  );
  assert(jbTwistSol.twists.some((t) => t.slot === 'UBR'), 'expected UBR in twists');
}
