import { useEffect, useMemo, useState } from 'react';
import { allMnemonics, favoriteWords, pairsFor, type Mnemonic, type Pair, type Progress } from '../model';
import { LetterFace, PairMark } from '../stickers';
import { scrambleCube, type Move } from './cube';
import { solveBlind } from './blindTrace';
import type { StoredBlind, StoredOrient, StoredTarget } from './stats';

type FavoriteToggle = (pairId: number, word: string) => void;

export function BlindSheet({ moves, progress, onFavorite, onClose }: {
  moves: Move[];
  progress: Progress;
  onFavorite: FavoriteToggle;
  onClose: () => void;
}) {
  const result = useMemo(() => {
    try {
      return { ok: true as const, solution: solveBlind(scrambleCube(moves)) };
    } catch (error) {
      return { ok: false as const, message: error instanceof Error ? error.message : 'Не вдалося розібрати скрамбл.' };
    }
  }, [moves]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return <div className="bld-backdrop" onClick={onClose}>
    <div className="bld-sheet" role="dialog" aria-modal="true" aria-labelledby="bld-title" onClick={event => event.stopPropagation()}>
      <header className="bld-head">
        <div>
          <p className="eyebrow">3-style</p>
          <h2 id="bld-title">Blind Solution</h2>
        </div>
        <button type="button" className="outline" onClick={onClose}>Закрити</button>
      </header>
      {result.ok
        ? <SolutionView solution={result.solution} progress={progress} onFavorite={onFavorite} />
        : <p className="bld-note">{result.message}</p>}
    </div>
  </div>;
}

export function SolutionView({ solution, progress, onFavorite }: {
  solution: StoredBlind;
  progress: Progress;
  onFavorite: FavoriteToggle;
}) {
  return <>
    <PieceBlock title="Ребра (UF)" piece="edges" buffer="UF" pairs={solution.edges} parityLabel={solution.parity ? 'Паритет → UR' : ''} progress={progress} onFavorite={onFavorite} />
    <PieceBlock title="Кути (UFR)" piece="corners" buffer="UFR" pairs={solution.corners} parityLabel={solution.parity ? 'Паритет → UBR' : ''} progress={progress} onFavorite={onFavorite} />
    {solution.parity && <section className="bld-block">
      <h3>Паритет</h3>
      <p className="bld-sub">Jb-perm (лямбда)</p>
      <code className="bld-formula">{solution.parityAlg}</code>
    </section>}
    {(solution.flips.length > 0 || solution.twists.length > 0) && <section className="bld-block">
      <h3>Фліпи / Твісти</h3>
      <ul className="bld-orient">
        {solution.flips.map(item => <li key={`flip-${item.slot}`}>{orientLabel(item)}</li>)}
        {solution.twists.map(item => <li key={`twist-${item.slot}`}>{orientLabel(item)}</li>)}
      </ul>
    </section>}
  </>;
}

export function CompactTrace({ solution, progress }: { solution: StoredBlind; progress: Progress }) {
  return <div className="trace-compact">
    <CompactPiece title="Ребра (UF)" piece="edges" pairs={solution.edges} progress={progress} />
    <CompactPiece title="Кути (UFR)" piece="corners" pairs={solution.corners} progress={progress} />
  </div>;
}

function CompactPiece({ title, piece, pairs, progress }: {
  title: string;
  piece: 'edges' | 'corners';
  pairs: StoredTarget[];
  progress: Progress;
}) {
  const rows = useMemo(() => traceRows(piece, pairs, progress), [piece, pairs, progress]);
  return <section className="trace-piece">
    <h3>{title}</h3>
    {rows.length === 0 && <span className="muted">Немає цілей</span>}
    {rows.length > 0 && <>
      <LetterLine piece={piece} rows={rows} />
      <WordLine rows={rows} />
    </>}
  </section>;
}

function PieceBlock({ title, piece, buffer, pairs, parityLabel, progress, onFavorite }: {
  title: string;
  piece: 'edges' | 'corners';
  buffer: string;
  pairs: StoredTarget[];
  parityLabel: string;
  progress: Progress;
  onFavorite: FavoriteToggle;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const rows = useMemo(() => traceRows(piece, pairs, progress), [piece, pairs, progress]);
  const opened = open === null ? undefined : rows[open];
  return <section className="bld-block">
    <div className="bld-block-head">
      <h3>{title}</h3>
      {parityLabel && <span className="bld-badge">{parityLabel}</span>}
    </div>
    {rows.length === 0 && <span className="muted">Немає цілей</span>}
    {rows.length > 0 && <>
      <LetterLine piece={piece} rows={rows} onOpen={index => setOpen(open === index ? null : index)} open={open} />
      <WordLine rows={rows} onOpen={index => setOpen(open === index ? null : index)} />
      {opened?.found && <Picker pairId={opened.found.id} options={opened.options}
        selected={favoriteWords(opened.found, progress)} onFavorite={onFavorite} />}
    </>}
    <div className="bld-cards">
      {pairs.map((pair, index) => <article className="bld-card" key={`${pair.letters}-${pair.stickers.join('-')}-${index}`}>
        <div className="bld-card-top">
          {pair.letters.length >= 2
            ? <PairMark piece={piece} text={pair.letters.slice(0, 2)} size="large" />
            : <LetterFace piece={piece} letter={pair.letters || '?'} />}
          <p className="bld-cycle">{cycleText(buffer, pair)}</p>
          {pair.cycleBreak && <span className="bld-badge">cycle break</span>}
          {pair.parity && <span className="bld-badge">parity</span>}
        </div>
        {pair.mnemonics.length > 0 && <ul className="bld-words">
          {pair.mnemonics.map((word, wordIndex) => {
            const row = rows[index];
            const match = row?.found ? row.options.find(item => item.text === word) : undefined;
            const chosen = Boolean(row?.found && match && favoriteWords(row.found, progress).includes(match.text));
            return <li key={`${word}-${wordIndex}`}>
              {row?.found && match
                ? <button type="button" className={chosen ? 'word-hit on' : 'word-hit'} aria-pressed={chosen}
                  onClick={() => onFavorite(row.found!.id, match.text)}><Star on={chosen} />{word}</button>
                : word}
            </li>;
          })}
        </ul>}
        {pair.formula
          ? <code className="bld-formula">{pair.formula}</code>
          : <p className="bld-missing">{pair.note || 'Формули для цієї пари немає.'}</p>}
        {pair.formula && pair.note && <p className="bld-note">{pair.note}</p>}
      </article>)}
    </div>
  </section>;
}

type TraceRow = {
  pair: StoredTarget;
  letters: string;
  found?: Pair;
  options: Mnemonic[];
  line: string;
  favorite: boolean;
};

function traceRows(piece: 'edges' | 'corners', pairs: StoredTarget[], progress: Progress): TraceRow[] {
  const catalog = new Map(pairsFor(piece).map(item => [item.pair, item]));
  return pairs.map(pair => {
    const letters = pair.letters.length >= 2 ? pair.letters.slice(0, 2) : '';
    const found = letters ? catalog.get(letters) : undefined;
    const options = found ? allMnemonics(found, progress) : [];
    const loved = found ? favoriteWords(found, progress) : [];
    const line = loved.length ? loved.join(', ') : options[0]?.text ?? '—';
    return { pair, letters, found, options, line, favorite: loved.length > 0 };
  });
}

function LetterLine({ piece, rows, onOpen, open }: {
  piece: 'edges' | 'corners';
  rows: TraceRow[];
  onOpen?: (index: number) => void;
  open?: number | null;
}) {
  return <div className="bld-letters">
    {rows.map((row, index) => <span className="bld-letter" key={`${row.pair.letters}-${index}`}>
      {index > 0 && <span className="bld-dot">·</span>}
      {row.found && row.options.length > 0 && onOpen ? <button type="button" className="bld-pair-hit" aria-expanded={open === index}
        onClick={() => onOpen(index)}>
        <PairMark piece={piece} text={row.letters} size="compact" star={row.favorite} />
      </button> : row.letters
        ? <PairMark piece={piece} text={row.letters} size="compact" star={row.favorite} />
        : <LetterFace piece={piece} letter={row.pair.letters || '?'} />}
    </span>)}
  </div>;
}

function WordLine({ rows, onOpen }: { rows: TraceRow[]; onOpen?: (index: number) => void }) {
  return <div className="bld-wordline">
    {rows.map((row, index) => <span className="bld-letter" key={`word-${row.pair.letters}-${index}`}>
      {index > 0 && <span className="bld-dot">·</span>}
      {row.found && row.line !== '—' && onOpen
        ? <button type="button" className={row.favorite ? 'bld-picked fav' : 'bld-picked'} onClick={() => onOpen(index)}>{row.line}</button>
        : <span className={row.favorite ? 'bld-picked fav' : 'muted'}>{row.line}</span>}
    </span>)}
  </div>;
}

function Picker({ pairId, options, selected, onFavorite }: {
  pairId: number;
  options: Mnemonic[];
  selected: string[];
  onFavorite: FavoriteToggle;
}) {
  return <div className="bld-pick">
    {options.map(mnemonic => {
      const on = selected.includes(mnemonic.text);
      return <button type="button" key={mnemonic.slot} className={on ? 'bld-choice on' : 'bld-choice'} aria-pressed={on}
        onClick={() => onFavorite(pairId, mnemonic.text)}>
        <Star on={on} />{mnemonic.text}
      </button>;
    })}
  </div>;
}

function Star({ on }: { on: boolean }) {
  return <span className={on ? 'star on' : 'star'} aria-hidden="true">{on ? '★' : '☆'}</span>;
}

function cycleText(buffer: string, pair: StoredTarget): string {
  const [first, second] = pair.stickers;
  if (first && second) return `${buffer} → ${first} → ${second}`;
  return first ?? buffer;
}

function orientLabel(item: StoredOrient): string {
  if (item.turn === 'flip') return `Ребро ${item.slot} (${item.stickers.join(' / ')}) перевернуте`;
  const way = item.turn === 'CW' ? 'за годинниковою' : 'проти годинникової';
  return `Кут ${item.slot} (${item.stickers.join(' / ')}) — ${item.turn}, ${way}`;
}
