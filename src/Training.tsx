import { useEffect, useMemo, useRef, useState } from 'react';
import { lettersFor, pairById } from './model';
import type { Attempt, Pair, Piece, Progress } from './model';
import { chosenMnemonic, duePairs, makeChoices, nextPair, scopedPairs, shuffle } from './studyLogic';
import type { Scope } from './studyLogic';
import MnemonicImage from './MnemonicImage';
import { imageKey } from './imageStore';
import { MarkedText, PairMark, paintFor } from './stickers';

type Mode = 'blitz' | 'review' | 'reverse';
type RecordAnswer = (answer: Attempt, quality: number) => void;
type SessionSpec = { mode: Mode; scope: Scope; piece: Piece; generation: number };

function Session({ mode, scope, piece, progress, onRecord, active, generatedKeys }: {
  mode: Mode; scope: Scope; piece: Piece; progress: Progress; onRecord: RecordAnswer; active: boolean; generatedKeys: Set<string>;
}) {
  const pool = useMemo(() => scopedPairs(scope, piece), [scope, piece]);
  const [started, setStarted] = useState(mode !== 'blitz');
  const [pair, setPair] = useState<Pair | undefined>(() => nextPair(progress, mode === 'review', undefined, pool));
  const [choices, setChoices] = useState<Pair[]>(() => pair ? makeChoices(pair, progress, pool) : []);
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [remaining, setRemaining] = useState(30);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const elapsed = useRef(0);
  const activeSince = useRef<number | null>(null);
  const remainingMs = useRef(30_000);
  const deadline = useRef(0);
  const seen = useRef(new Set<number>());

  useEffect(() => {
    if (!active) return;
    activeSince.current = performance.now();
    return () => {
      if (activeSince.current !== null) elapsed.current += performance.now() - activeSince.current;
      activeSince.current = null;
    };
  }, [active]);

  useEffect(() => {
    if (mode !== 'blitz' || !started || finished || !active) return;
    deadline.current = Date.now() + remainingMs.current;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemaining(left);
      if (!left) setFinished(true);
    };
    const timer = window.setInterval(tick, 100);
    return () => {
      window.clearInterval(timer);
      remainingMs.current = Math.max(0, deadline.current - Date.now());
    };
  }, [mode, started, finished, active]);

  function advance() {
    if (pair) seen.current.add(pair.id);
    const available = pool.filter(p => !seen.current.has(p.id));
    const next = mode === 'review'
      ? shuffle(duePairs(progress, Date.now(), available))[0]
      : nextPair(progress, false, pair?.id, pool);
    if (!next) { setFinished(true); return; }
    setPair(next);
    setChoices(makeChoices(next, progress, pool));
    setRevealed(false);
    setFeedback('');
    elapsed.current = 0;
    activeSince.current = active ? performance.now() : null;
  }
  function answer(correct: boolean, quality: number) {
    if (!pair || feedback || !active || (mode === 'blitz' && Date.now() >= deadline.current)) return;
    const ms = Math.max(0, Math.round(elapsed.current + (activeSince.current === null ? 0 : performance.now() - activeSince.current)));
    onRecord({ pairId: pair.id, correct, ms, at: Date.now(), mode }, quality);
    setScore(old => ({ correct: old.correct + Number(correct), total: old.total + 1 }));
    setFeedback(correct ? 'Правильно!' : 'Повторіть правильну відповідь.');
  }
  if (!started) return <div className="study-card">
    <p className="eyebrow">БЛІЦ · 30 СЕКУНД</p>
    <h3>Готові до бліцу?</h3>
    <p className="muted">Обирайте мнемоніку для показаної пари.</p>
    <button className="primary" onClick={() => {
      remainingMs.current = 30_000; elapsed.current = 0; activeSince.current = performance.now(); setStarted(true);
    }}>Почати бліц</button>
  </div>;
  if (finished || !pair) return <div className="study-card">
    <p className="eyebrow">СЕСІЯ</p>
    <h3>{mode === 'review' ? 'На сьогодні все' : 'Сесію завершено'}</h3>
    <p className="muted">Правильних відповідей: {score.correct} із {score.total}.</p>
  </div>;

  const mnemonic = chosenMnemonic(pair, progress);
  return <div className="study-card">
    <div className="session-meta"><span>Відповіді {score.correct}/{score.total}</span>
      {mode === 'blitz' && <strong>{remaining} с</strong>}</div>
    <div className="card-prompt">
      <p className="eyebrow">{mode === 'reverse' ? 'ЯКА ЦЕ ПАРА?' : 'ПАРА'}</p>
      <h3 className="prompt">{mode === 'reverse'
        ? <MarkedText piece={pair.piece} l1={pair.l1} l2={pair.l2} text={mnemonic.text} marks={mnemonic.highlightIndices} />
        : <PairMark piece={pair.piece} text={pair.pair} size="large" />}</h3>
    </div>
    {mode === 'review' ? <>
      {!revealed ? <button className="primary" onClick={() => setRevealed(true)}>Показати мнемоніку</button> : <>
        <div className="review-answer">
          {(mnemonic.image || generatedKeys.has(imageKey(pair.id, mnemonic.slot))) &&
            <MnemonicImage mnemonic={mnemonic} pairId={pair.id} generated={generatedKeys.has(imageKey(pair.id, mnemonic.slot))} />}
          <h3><MarkedText piece={pair.piece} l1={pair.l1} l2={pair.l2} text={mnemonic.text} marks={mnemonic.highlightIndices} /></h3>
          <p className="formula">{pair.formula}</p>
        </div>
        {!feedback && <div className="rating-row">
          {[{ label: 'Не згадав', q: 0, tone: 'again' }, { label: 'Важко', q: 3, tone: 'hard' }, { label: 'Легко', q: 5, tone: 'easy' }].map(item =>
            <button className={'rating ' + item.tone} key={item.q} onClick={() => answer(item.q >= 3, item.q)}>{item.label}</button>)}
        </div>}
      </>}
    </> : <div className="choice-list">
      {choices.map(choice => <button className={mode === 'reverse' ? 'chip pair-chip' : 'chip'} key={choice.id} disabled={!!feedback}
        onClick={() => answer(choice.id === pair.id, choice.id === pair.id ? 5 : 0)}>
        {mode === 'reverse'
          ? <PairMark piece={choice.piece} text={choice.pair} />
          : <MarkedText piece={choice.piece} l1={choice.l1} l2={choice.l2} text={chosenMnemonic(choice, progress).text} marks={chosenMnemonic(choice, progress).highlightIndices} />}
      </button>)}
    </div>}
    {feedback && <><p role="status" className="muted">{feedback} {mnemonic.text} · <PairMark piece={pair.piece} text={pair.pair} size="compact" /></p>
      <button className="primary" onClick={advance}>Далі →</button></>}
  </div>;
}

function scopeKey(scope: Scope) {
  return scope.kind === 'all' ? 'all' : scope.kind === 'letter' ? 'letter:' + scope.letter : 'range:' + scope.from + ':' + scope.to;
}

export default function Training({ progress, onRecord, active, resetEvent, generatedKeys }: {
  progress: Progress; onRecord: RecordAnswer; active: boolean;
  resetEvent: { scope: string; piece: Piece; serial: number } | null; generatedKeys: Set<string>;
}) {
  const [piece, setPiece] = useState<Piece>('corners');
  const alphabet = lettersFor(piece);
  const [mode, setMode] = useState<Mode>('review');
  const [kind, setKind] = useState<Scope['kind']>('letter');
  const [from, setFrom] = useState(alphabet[0].letter);
  const [to, setTo] = useState(alphabet[alphabet.length - 1].letter);
  const [sessions, setSessions] = useState<Record<string, SessionSpec>>({
    ['corners:review:letter:' + alphabet[0].letter]: {
      mode: 'review', scope: { kind: 'letter', letter: alphabet[0].letter }, piece: 'corners', generation: 0,
    },
  });
  useEffect(() => {
    if (!resetEvent) return;
    setSessions(old => Object.fromEntries(Object.entries(old).filter(([, spec]) => {
      if (spec.piece !== resetEvent.piece) return true;
      if (resetEvent.scope === 'all') return false;
      return !scopedPairs(spec.scope, spec.piece).some(p => p.l1 === resetEvent.scope);
    })));
  }, [resetEvent]);
  const scope: Scope = kind === 'all' ? { kind } : kind === 'letter' ? { kind, letter: from } : { kind, from, to };
  const key = piece + ':' + mode + ':' + scopeKey(scope);
  const pool = scopedPairs(scope, piece);
  const ids = new Set(pool.map(p => p.id));
  const attempts = (progress.attempts ?? []).filter(a => ids.has(a.pairId));
  const correct = attempts.filter(a => a.correct).length;
  const slow = [...attempts].sort((a, b) => b.ms - a.ms).slice(0, 5);

  function start() {
    setSessions(old => ({ ...old, [key]: { mode, scope, piece, generation: (old[key]?.generation ?? -1) + 1 } }));
  }
  function choosePiece(next: Piece) {
    const nextLetters = lettersFor(next);
    setPiece(next);
    setKind('letter');
    setFrom(nextLetters[0].letter);
    setTo(nextLetters[nextLetters.length - 1].letter);
  }
  return <section className="practice-layout">
    <div className="panel practice-controls">
      <p className="eyebrow">ТРЕНУВАННЯ</p><h2>Практика</h2>
      <div className="segmented duo" aria-label="Кути чи ребра">
        {([{ id: 'corners', label: 'Кути' }, { id: 'edges', label: 'Ребра' }] as const).map(item =>
          <button className={piece === item.id ? 'active' : ''} aria-pressed={piece === item.id}
            key={item.id} onClick={() => choosePiece(item.id)}>{item.label}</button>)}
      </div>
      <div className="segmented" aria-label="Режим практики">
        {([{ id: 'review', label: 'Повторення' }, { id: 'blitz', label: 'Бліц' }, { id: 'reverse', label: 'Реверс' }] as const).map(m =>
          <button className={mode === m.id ? 'active' : ''} aria-pressed={mode === m.id}
            key={m.id} onClick={() => setMode(m.id)}>{m.label}</button>)}
      </div>
      <label className="field-label">Розділ
        <select value={kind} onChange={e => setKind(e.target.value as Scope['kind'])}>
          <option value="letter">Одна літера</option><option value="range">Діапазон</option><option value="all">Усі літери</option>
        </select>
      </label>
      {kind !== 'all' && <div className="scope-fields">
        <label className="field-label">{kind === 'range' ? 'Від' : 'Літера'}
          <select value={from} onChange={e => setFrom(e.target.value)} style={{ color: paintFor(piece, from).ink, borderColor: paintFor(piece, from).bg }}>{alphabet.map(l => <option key={l.letter}>{l.letter}</option>)}</select>
        </label>
        {kind === 'range' && <label className="field-label">До
          <select value={to} onChange={e => setTo(e.target.value)} style={{ color: paintFor(piece, to).ink, borderColor: paintFor(piece, to).bg }}>{alphabet.map(l => <option key={l.letter}>{l.letter}</option>)}</select>
        </label>}
      </div>}
    </div>
    <div className="session-area">
      {Object.entries(sessions).map(([id, spec]) => <div hidden={id !== key} key={id + ':' + spec.generation}>
        <Session mode={spec.mode} scope={spec.scope} piece={spec.piece} progress={progress} onRecord={onRecord}
          generatedKeys={generatedKeys} active={active && id === key} />
      </div>)}
      {!sessions[key] && <div className="study-card"><h3>Нова сесія</h3><p className="muted">Обрано карток: {pool.length}</p>
        <button className="primary" onClick={start}>Почати сесію</button></div>}
      {sessions[key] && <button className="text-button" onClick={start}>↻ Нова сесія</button>}
    </div>
    <details className="panel stats">
      <summary>Статистика</summary>
      <div className="stats-content">
        <p>На повторення сьогодні <strong>{duePairs(progress, Date.now(), pool).length}</strong></p>
        <p>Відповідей <strong>{attempts.length}</strong></p>
        <p>Правильних <strong>{correct}</strong></p>
        <p>Точність <strong>{attempts.length ? Math.round(correct / attempts.length * 100) : 0}%</strong></p>
        {slow.length > 0 && <><h3>Найповільніші відповіді</h3>{slow.map((a, i) =>
          <p key={i}>{pairById.get(a.pairId)?.pair ?? a.pairId} <strong>{(a.ms / 1000).toFixed(1)} с</strong></p>)}</>}
      </div>
    </details>
  </section>;
}

