import type { JSX } from 'react';
import type { CubeState, Face, Sticker } from './cube';

const STICKER_COLORS: Readonly<Record<Sticker, string>> = {
  U: '#f4f7fb',
  D: '#f5c400',
  F: '#009b48',
  B: '#0051ba',
  R: '#c41e3a',
  L: '#ff6a00',
};

const FACE_LAYOUT: ReadonlyArray<{ face: Face; col: number; row: number }> = [
  { face: 'U', col: 1, row: 0 },
  { face: 'L', col: 0, row: 1 },
  { face: 'F', col: 1, row: 1 },
  { face: 'R', col: 2, row: 1 },
  { face: 'B', col: 3, row: 1 },
  { face: 'D', col: 1, row: 2 },
];

const STICKER_SIZE = 20;
const STICKER_GAP = 2;
const STICKER_RADIUS = 3;
const FACE_SIZE = STICKER_SIZE * 3 + STICKER_GAP * 2;
const FACE_GAP = 6;
const PADDING = 2;

const VIEW_WIDTH = FACE_SIZE * 4 + FACE_GAP * 3 + PADDING * 2;
const VIEW_HEIGHT = FACE_SIZE * 3 + FACE_GAP * 2 + PADDING * 2;
const VIEW_BOX = `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`;

export function CubeNet({
  state,
  className,
}: {
  state: CubeState;
  className?: string;
}): JSX.Element {
  return (
    <svg
      viewBox={VIEW_BOX}
      width="100%"
      style={{ height: 'auto', display: 'block' }}
      className={className}
      aria-hidden="true"
    >
      {FACE_LAYOUT.map(({ face, col, row }) => {
        const faceX = PADDING + col * (FACE_SIZE + FACE_GAP);
        const faceY = PADDING + row * (FACE_SIZE + FACE_GAP);
        const stickers = state[face];

        return (
          <g key={face}>
            {stickers.map((sticker, index) => {
              const sx = index % 3;
              const sy = Math.floor(index / 3);
              const x = faceX + sx * (STICKER_SIZE + STICKER_GAP);
              const y = faceY + sy * (STICKER_SIZE + STICKER_GAP);

              return (
                <rect
                  key={index}
                  x={x}
                  y={y}
                  width={STICKER_SIZE}
                  height={STICKER_SIZE}
                  rx={STICKER_RADIUS}
                  ry={STICKER_RADIUS}
                  fill={STICKER_COLORS[sticker]}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
