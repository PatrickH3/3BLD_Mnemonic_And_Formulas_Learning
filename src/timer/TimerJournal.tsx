import { useState } from 'react';
import type { Progress } from '../model';
import { SolutionView } from './BlindSheet';
import { parseScramble, scrambleCube } from './cube';
import { solveBlind } from './blindTrace';
import { formatTime, type Penalty, type TimerSolve } from './stats';
import { updateSolves, useSolves } from './solveStore';

export default function TimerJournal({ progress, onFavorite }: {
  progress: Progress;
  onFavorite: (pairId: number, slot: number) => void;
}) {
  const solves = useSolves();
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  function setPenalty(id: string, penalty: Penalty) {
    updateSolves(list => list.map(solve => solve.id === id ? { ...solve, penalty: solve.penalty === penalty ? 'ok' : penalty } : solve));
  }
  function removeSolve(id: string) {
    updateSolves(list => list.filter(solve => solve.id !== id));
    setOpenId(open => open === id ? null : open);
  }
  function ensureBlind(solve: TimerSolve) {
    if (solve.blind) return;
    try {
      const blind = solveBlind(scrambleCube(parseScramble(solve.scramble)));
      updateSolves(list => list.map(item => item.id === solve.id ? { ...item, blind } : item));
      setNote('');
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Не вдалося розібрати скрамбл.');
    }
  }

  return <section className="panel journal">
    <h2>Журнал</h2>
    <p className="muted">Кожна зупинка таймера зберігається тут разом зі скрамблом і розбором. Слова збірки лишаються в розділі «Журнал 3BLD».</p>
    {note && <p className="notice" role="status">{note}</p>}
    {solves.length === 0 && <p className="muted">Ще немає збірок. Зупини таймер, і спроба з’явиться сама.</p>}
    <div className="timer-history">
      {solves.map(solve => <article className="timer-row" key={solve.id}>
        <button type="button" className="timer-row-main" aria-expanded={openId === solve.id}
          onClick={() => setOpenId(open => open === solve.id ? null : solve.id)}>
          <strong>{label(solve)}</strong>
          <span>{new Date(solve.at).toLocaleString('uk')}</span>
        </button>
        {openId === solve.id && <>
          <p className="timer-row-scramble">{solve.scramble}</p>
          <div className="timer-actions">
            <button type="button" className="outline" onClick={() => setPenalty(solve.id, '+2')}>+2</button>
            <button type="button" className="outline" onClick={() => setPenalty(solve.id, 'dnf')}>DNF</button>
            <button type="button" className="outline danger" onClick={() => removeSolve(solve.id)}>Видалити</button>
          </div>
          {solve.blind
            ? <SolutionView solution={solve.blind} progress={progress} onFavorite={onFavorite} />
            : <button type="button" className="outline" onClick={() => ensureBlind(solve)}>Розібрати цей скрамбл</button>}
        </>}
      </article>)}
    </div>
  </section>;
}

function label(solve: TimerSolve): string {
  if (solve.penalty === 'dnf') return 'DNF';
  const text = formatTime(solve.penalty === '+2' ? solve.ms + 2000 : solve.ms);
  return solve.penalty === '+2' ? `${text}+` : text;
}
