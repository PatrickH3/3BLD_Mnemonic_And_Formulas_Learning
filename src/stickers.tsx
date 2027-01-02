import type { CSSProperties } from 'react';
import type { Piece } from './model';
import { cornerLetters, edgeLetters } from './model';

export type Face = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const faceOrder: Face[] = ['U', 'D', 'F', 'B', 'R', 'L'];

type Paint = { bg: string; fg: string; ink: string };

// Western scheme: white top, yellow bottom, green front, blue back, red right, orange left.
const facePaint: Record<Face, Paint> = {
  U: { bg: '#f4f7fb', fg: '#17202b', ink: '#f4f7fb' },
  D: { bg: '#f5c400', fg: '#1b1600', ink: '#f5c400' },
  F: { bg: '#009b48', fg: '#ffffff', ink: '#3dce7a' },
  B: { bg: '#0051ba', fg: '#ffffff', ink: '#7eb3ff' },
  R: { bg: '#c41e3a', fg: '#ffffff', ink: '#ff7b8c' },
  L: { bg: '#ff6a00', fg: '#1b1006', ink: '#ff9348' },
};

const faces = new Set<string>(faceOrder);

function faceOf(sticker: string): Face | null {
  const face = sticker[0] ?? '';
  return faces.has(face) ? face as Face : null;
}

const faceByLetter: Record<Piece, Map<string, Face>> = {
  corners: new Map(cornerLetters.flatMap(item => {
    const face = faceOf(item.sticker);
    return face ? [[item.letter, face] as const] : [];
  })),
  edges: new Map(edgeLetters.flatMap(item => {
    const face = faceOf(item.sticker);
    return face ? [[item.letter, face] as const] : [];
  })),
};

export function paintFor(piece: Piece, letter: string): Paint {
  const face = faceByLetter[piece].get(letter);
  return face ? facePaint[face] : { bg: '#223044', fg: '#e6eef7', ink: '#80ddc3' };
}

export function lettersByColor<T extends { letter: string }>(piece: Piece, letters: T[]): T[][] {
  return faceOrder
    .map(face => letters.filter(item => faceByLetter[piece].get(item.letter) === face))
    .filter(row => row.length > 0);
}

export function letterStyle(piece: Piece, letter: string): CSSProperties {
  const paint = paintFor(piece, letter);
  return { background: paint.bg, color: paint.fg, borderColor: 'transparent' };
}

export function LetterFace({ piece, letter }: { piece: Piece; letter: string }) {
  const paint = paintFor(piece, letter);
  return <span className="letter-face" style={{ background: paint.bg, color: paint.fg }}>{letter}</span>;
}

export function PairMark({ piece, text, star, size = 'regular' }: {
  piece: Piece; text: string; star?: boolean; size?: 'regular' | 'large' | 'compact';
}) {
  const chars = Array.from(text);
  const left = paintFor(piece, chars[0] ?? '');
  const right = paintFor(piece, chars[1] ?? '');
  return <span className={'pair-mark ' + size}>
    <span style={{ background: left.bg, color: left.fg }}>{chars[0]}</span>
    <span style={{ background: right.bg, color: right.fg }}>{chars[1]}</span>
    {star && <i className="pair-star" aria-hidden="true">★</i>}
  </span>;
}

export function MarkedText({ piece, l1, l2, text, marks }: {
  piece: Piece; l1: string; l2: string; text: string; marks: number[];
}) {
  const [first, second] = marks;
  return <>{Array.from(text).map((char, index) => {
    if (index !== first && index !== second) return <span key={index}>{char}</span>;
    const paint = paintFor(piece, index === first ? l1 : l2);
    return <strong key={index} style={{ color: paint.ink }}>{char}</strong>;
  })}</>;
}
