import { useEffect, useState } from 'react';
import { CubeNet } from './CubeNet';
import { formatScramble, randomScramble, scrambleCube, type Move } from './cube';
import { formatTime, sessionStats, type Penalty, type TimerSolve } from './stats';
import { useTimer } from './useTimer';
import { BlindSheet } from './BlindSheet';
import type { Progress } from '../model';

const storageKey = 'ufr-3style-timer-v1';

function loadSolves(): TimerSolve[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: unknown; solves?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.solves)) return [];
    return parsed.solves.flatMap(item => {
      if (!item || typeof item !== 'object') return [];
      const row = item as TimerSolve;
      if (typeof row.id !== 'string' || typeof row.ms !== 'number' || typeof row.scramble !== 'string' || typeof row.at !== 'number') return [];
      if (row.penalty !== 'ok' && row.penalty !== '+2' && row.penalty !== 'dnf') return [];
      return [row];
    }).slice(0, 500);
  } catch {
    return [];
  }
}

function solveId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function solveLabel(solve: TimerSolve): string {
  if (solve.penalty === 'dnf') return 'DNF';
  const text = formatTime(solve.penalty === '+2' ? solve.ms + 2000 : solve.ms);
  return solve.penalty === '+2' ? `${text}+` : text;
}

export default function TimerScreen({ enabled, onRunning, progress, onFavorite }: {
  enabled: boolean;
  onRunning: (running: boolean) => void;
  progress: Progress;
  onFavorite: (pairId: number, slot: number) => void;
}) {
  const [solves, setSolves] = useState<TimerSolve[]>(loadSolves);
  const [moves, setMoves] = useState<Move[]>(() => randomScramble());
  const [previous, setPrevious] = useState<Move[][]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [copyNote, setCopyNote] = useState('');
  const [blindOpen, setBlindOpen] = useState(false);
  const timer = useTimer({ enabled: enabled && !blindOpen });
  const [loggedSerial, setLoggedSerial] = useState(0);
  const scramble = formatScramble(moves);
  const stats = sessionStats(solves);
  const latest = solves[0];
  const running = timer.phase === 'running';
  const timerBusy = running || timer.phase === 'holding' || timer.phase === 'ready';

  useEffect(() => { onRunning(running); }, [running, onRunning]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ version: 1, solves })); } catch { /* пристрій може відхилити запис */ }
  }, [solves]);
  if (timer.stopSerial !== loggedSerial) {
    setLoggedSerial(timer.stopSerial);
    if (timer.stopSerial > 0) {
      const solve: TimerSolve = { id: solveId(), ms: timer.displayMs, penalty: 'ok', scramble, at: Date.now() };
      setSolves(list => [solve, ...list].slice(0, 500));
      setPrevious(stack => [moves, ...stack].slice(0, 30));
      setMoves(randomScramble());
      setOpenId(solve.id);
    }
  }

  function nextScramble() {
    setPrevious(stack => [moves, ...stack].slice(0, 30));
    setMoves(randomScramble());
  }
  function showPrevious() {
    const last = previous[0];
    if (!last) return;
    setPrevious(stack => stack.slice(1));
    setMoves(last);
  }
  async function copyScramble() {
    try {
      await navigator.clipboard.writeText(scramble);
      setCopyNote('Скопійовано');
    } catch {
      setCopyNote('Не вдалося скопіювати');
    }
    window.setTimeout(() => setCopyNote(''), 1200);
  }
  function setPenalty(id: string, penalty: Penalty) {
    setSolves(list => list.map(solve => solve.id === id ? { ...solve, penalty: solve.penalty === penalty ? 'ok' : penalty } : solve));
  }
  function removeSolve(id: string) {
    setSolves(list => list.filter(solve => solve.id !== id));
    setOpenId(open => open === id ? null : open);
  }

  const digits = timer.phase === 'stopped' && latest ? solveLabel(latest) : formatTime(timer.displayMs);
  const tone = timer.phase === 'holding' ? 'holding' : timer.phase === 'ready' ? 'ready' : '';

  return <section className={running ? 'timer-screen focus' : 'timer-screen'}>
    {!running && <div className="timer-scramble">
      <p>{scramble}</p>
      <div className="timer-actions">
        <button type="button" className="outline" onClick={nextScramble}>Новий скрамбл</button>
        <button type="button" className="outline" onClick={() => void copyScramble()}>{copyNote || 'Копіювати'}</button>
        <button type="button" className="outline" onClick={showPrevious} disabled={!previous.length}>Попередній</button>
        {!timerBusy && <button type="button" className="outline" aria-label="Blind Solution" onClick={() => setBlindOpen(true)}>BLD</button>}
      </div>
    </div>}
    <div className={'timer-zone ' + tone} {...timer.zoneProps}>
      <p className={'timer-digits ' + tone}>{digits}</p>
    </div>
    {!running && latest && timer.phase === 'stopped' && <div className="timer-actions">
      <button type="button" className="outline" onClick={() => setPenalty(latest.id, '+2')}>+2</button>
      <button type="button" className="outline" onClick={() => setPenalty(latest.id, 'dnf')}>DNF</button>
      <button type="button" className="outline danger" onClick={() => removeSolve(latest.id)}>Видалити</button>
    </div>}
    {!running && <>
      <div className="timer-net"><CubeNet state={scrambleCube(moves)} /></div>
      <div className="timer-stats">
        <p>Збірки <strong>{stats.count}</strong></p>
        <p>Single <strong>{stats.single === null ? '—' : formatTime(stats.single)}</strong></p>
        <p>Mo3 <strong>{stats.mo3 === null ? '—' : formatTime(stats.mo3)}</strong></p>
        <p>Ao5 <strong>{stats.ao5 === null ? '—' : formatTime(stats.ao5)}</strong></p>
        <p>Ao12 <strong>{stats.ao12 === null ? '—' : formatTime(stats.ao12)}</strong></p>
      </div>
      {solves.length > 0 && <div className="timer-history">
        {solves.map(solve => <div className="timer-row" key={solve.id}>
          <button type="button" className="timer-row-main" aria-expanded={openId === solve.id}
            onClick={() => setOpenId(open => open === solve.id ? null : solve.id)}>
            <strong>{solveLabel(solve)}</strong>
            <span>{new Date(solve.at).toLocaleString('uk')}</span>
          </button>
          {openId === solve.id && <>
            <p className="timer-row-scramble">{solve.scramble}</p>
            <div className="timer-actions">
              <button type="button" className="outline" onClick={() => setPenalty(solve.id, '+2')}>+2</button>
              <button type="button" className="outline" onClick={() => setPenalty(solve.id, 'dnf')}>DNF</button>
              <button type="button" className="outline danger" onClick={() => removeSolve(solve.id)}>Видалити</button>
            </div>
          </>}
        </div>)}
      </div>}
    </>}
    {blindOpen && !timerBusy && <BlindSheet moves={moves} progress={progress} onFavorite={onFavorite} onClose={() => setBlindOpen(false)} />}
  </section>;
}
