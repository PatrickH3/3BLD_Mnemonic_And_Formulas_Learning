import { useEffect, useRef, useState } from 'react';
import { pairById } from './model';
import type { Attempt, Pair, Progress } from './model';
import { chosenMnemonic, duePairs, makeChoices, nextPair, shuffle } from './studyLogic';

type Mode = 'blitz' | 'review' | 'reverse';
type RecordAnswer = (answer: Attempt, quality: number) => void;

function Session({ mode, progress, onRecord }: { mode: Mode; progress: Progress; onRecord: RecordAnswer }) {
  const [started, setStarted] = useState(mode !== 'blitz');
  const [pair, setPair] = useState<Pair | undefined>(() => nextPair(progress, mode === 'review'));
  const [choices, setChoices] = useState<Pair[]>(() => pair ? makeChoices(pair, progress) : []);
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [remaining, setRemaining] = useState(30);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const startedAt = useRef(performance.now());
  const deadline = useRef(0);
  const seen = useRef(new Set<number>());

  useEffect(() => {
    if (mode !== 'blitz' || !started || finished) return;
    const tick = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemaining(left);
      if (!left) setFinished(true);
    }, 100);
    return () => window.clearInterval(tick);
  }, [mode, started, finished]);

  function advance() {
    if (pair) seen.current.add(pair.id);
    const next = mode === 'review'
      ? shuffle(duePairs(progress, Date.now()).filter(p => !seen.current.has(p.id)))[0]
      : nextPair(progress, false, pair?.id);
    if (!next) { setFinished(true); return; }
    setPair(next);
    setChoices(makeChoices(next, progress));
    setRevealed(false);
    setFeedback('');
    startedAt.current = performance.now();
  }
  function answer(correct: boolean, quality: number) {
    if (!pair || feedback || (mode === 'blitz' && Date.now() >= deadline.current)) return;
    const ms = Math.max(0, Math.round(performance.now() - startedAt.current));
    onRecord({ pairId: pair.id, correct, ms, at: Date.now(), mode }, quality);
    setScore(old => ({ correct: old.correct + Number(correct), total: old.total + 1 }));
    setFeedback(correct ? 'Правильно!' : 'Спробуйте запам’ятати правильну відповідь.');
  }
  if (!started) return <div className="training-content">
    <p>За 30 секунд обирайте мнемоніку для показаної пари.</p>
    <button className="primary" onClick={() => { deadline.current = Date.now() + 30_000; startedAt.current = performance.now(); setStarted(true); }}>Почати бліц</button>
  </div>;
  if (finished || !pair) return <div className="training-content">
    <h3>{mode === 'review' ? 'Повторення завершено' : 'Сесію завершено'}</h3>
    <p>Правильних відповідей: {score.correct} із {score.total}.</p>
  </div>;

  return <div className="training-content">
    <div className="session-meta"><span>Відповіді {score.correct}/{score.total}</span>
      {mode === 'blitz' && <strong>Залишилось {remaining} с</strong>}</div>
    <p className="eyebrow">{mode === 'reverse' ? 'ЯКА ЦЕ ПАРА?' : 'ПАРА'}</p>
    <h3 className="prompt">{mode === 'reverse' ? chosenMnemonic(pair, progress).text : pair.pair}</h3>
    {mode === 'review' ? <>
      {!revealed ? <button className="primary" onClick={() => setRevealed(true)}>Показати мнемоніку</button> : <>
        <p>{chosenMnemonic(pair, progress).text}</p><p className="formula">{pair.formula}</p>
        {!feedback && <div className="actions">
          {[{ label: 'Не згадав', q: 0 }, { label: 'Важко', q: 3 }, { label: 'Легко', q: 5 }].map(item =>
            <button className="outline" key={item.q} onClick={() => answer(item.q >= 3, item.q)}>{item.label}</button>)}
        </div>}
      </>}
    </> : <div className="choice-list">
      {choices.map(choice => <button className="chip" key={choice.id} disabled={!!feedback}
        onClick={() => answer(choice.id === pair.id, choice.id === pair.id ? 5 : 0)}>
        {mode === 'reverse' ? choice.pair : chosenMnemonic(choice, progress).text}
      </button>)}
    </div>}
    {feedback && <><p role="status">{feedback} {chosenMnemonic(pair, progress).text} · {pair.pair}</p>
      <button className="primary" onClick={advance}>Далі →</button></>}
  </div>;
}

export default function Training({ progress, onRecord }: { progress: Progress; onRecord: RecordAnswer }) {
  const [mode, setMode] = useState<Mode>('review');
  const [session, setSession] = useState(0);
  const attempts = progress.attempts ?? [];
  const correct = attempts.filter(a => a.correct).length;
  const slow = [...attempts].sort((a, b) => b.ms - a.ms).slice(0, 5);
  return <section className="panel">
    <p className="eyebrow">ТРЕНУВАННЯ</p><h2>Практика</h2>
    <div className="actions mode-buttons">
      {([{ id: 'review', label: 'На повторення' }, { id: 'blitz', label: 'Бліц' }, { id: 'reverse', label: 'Реверс' }] as const).map(m =>
        <button className={mode === m.id ? 'chip active' : 'chip'} aria-pressed={mode === m.id}
          key={m.id} onClick={() => { setMode(m.id); setSession(s => s + 1); }}>{m.label}</button>)}
    </div>
    <Session key={mode + session} mode={mode} progress={progress} onRecord={onRecord} />
    <button className="outline" onClick={() => setSession(s => s + 1)}>Нова сесія</button>
    <section className="stats">
      <h2>Статистика</h2>
      <p>На повторення сьогодні: {duePairs(progress, Date.now()).length}</p>
      <p>Відповідей: {attempts.length} · Правильних: {correct}</p>
      <p>Точність: {attempts.length ? Math.round(correct / attempts.length * 100) : 0}%</p>
      {slow.length > 0 && <><h3>Найповільніші відповіді</h3>
        {slow.map((a, i) => <p key={i}>{pairById.get(a.pairId)?.pair ?? a.pairId} · {(a.ms / 1000).toFixed(1)} с</p>)}</>}
    </section>
  </section>;
}

