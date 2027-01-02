import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CubeNet } from './CubeNet';
import { formatScramble, randomScramble, scrambleCube, type Move } from './cube';
import { formatTime, sessionStats, type Penalty } from './stats';
import { useTimer } from './useTimer';
import { BlindSheet, CompactTrace } from './BlindSheet';
import { solveBlind } from './blindTrace';
import { updateSolves, useSolves } from './solveStore';
import type { Progress } from '../model';

function solveId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function solveLabel(ms: number, penalty: Penalty): string {
  if (penalty === 'dnf') return 'DNF';
  const text = formatTime(penalty === '+2' ? ms + 2000 : ms);
  return penalty === '+2' ? `${text}+` : text;
}

export default function TimerScreen({ enabled, onRunning, progress, onFavorite, onOpenMenu, onOpenJournal }: {
  enabled: boolean;
  onRunning: (running: boolean) => void;
  progress: Progress;
  onFavorite: (pairId: number, word: string) => void;
  onOpenMenu: () => void;
  onOpenJournal: () => void;
}) {
  const solves = useSolves();
  const [history, setHistory] = useState<Move[][]>(() => [randomScramble()]);
  const [cursor, setCursor] = useState(0);
  const [copyNote, setCopyNote] = useState('');
  const [blindOpen, setBlindOpen] = useState(false);
  const [deck, setDeck] = useState<'controls' | 'net' | 'trace'>('controls');
  const timer = useTimer({ enabled: enabled && !blindOpen });
  const [loggedSerial, setLoggedSerial] = useState(0);
  const moves = history[cursor] ?? history[0] ?? [];
  const scramble = formatScramble(moves);
  const stats = sessionStats(solves);
  const latest = solves[0];
  const running = timer.phase === 'running';
  const timerBusy = running || timer.phase === 'holding' || timer.phase === 'ready';
  const trace = useMemo(() => {
    try {
      return { ok: true as const, solution: solveBlind(scrambleCube(moves)) };
    } catch (error) {
      return { ok: false as const, message: error instanceof Error ? error.message : 'Не вдалося розібрати скрамбл.' };
    }
  }, [moves]);

  useEffect(() => { onRunning(running); }, [running, onRunning]);
  if (timer.stopSerial !== loggedSerial) {
    setLoggedSerial(timer.stopSerial);
    if (timer.stopSerial > 0) {
      let blind: ReturnType<typeof solveBlind> | undefined;
      try { blind = solveBlind(scrambleCube(moves)); } catch { /* розбір не блокує запис часу */ }
      const solve = {
        id: solveId(),
        ms: timer.displayMs,
        penalty: 'ok' as const,
        scramble,
        at: Date.now(),
        ...(blind ? { blind } : {}),
      };
      updateSolves(list => [solve, ...list]);
      const next = [...history.slice(0, cursor + 1), randomScramble()].slice(-40);
      setHistory(next);
      setCursor(next.length - 1);
    }
  }

  function nextScramble() {
    const next = [...history.slice(0, cursor + 1), randomScramble()].slice(-40);
    setHistory(next);
    setCursor(next.length - 1);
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
    updateSolves(list => list.map(solve => solve.id === id ? { ...solve, penalty: solve.penalty === penalty ? 'ok' : penalty } : solve));
  }
  function removeSolve(id: string) {
    updateSolves(list => list.filter(solve => solve.id !== id));
  }

  const digits = timer.phase === 'stopped' && latest ? solveLabel(latest.ms, latest.penalty) : formatTime(timer.displayMs);
  const tone = timer.phase === 'holding' ? 'holding' : timer.phase === 'ready' ? 'ready' : '';

  return <section className={running ? 'timer-screen focus' : 'timer-screen'}>
    {!running && <header className="timer-bar">
      <button type="button" className="menu-button" aria-label="Меню" aria-expanded={false} onClick={onOpenMenu}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <p className="timer-scramble-text">{scramble}</p>
      <button type="button" className="menu-button" aria-label="Журнал" title="Журнал" onClick={onOpenJournal}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M8 6h11M8 12h11M8 18h7" />
          <path d="M5 6h.01M5 12h.01M5 18h.01" />
        </svg>
      </button>
    </header>}
    <div className={'timer-zone ' + tone} {...timer.zoneProps}>
      <p className={'timer-digits ' + tone}>{digits}</p>
    </div>
    {!running && <>
      {latest && timer.phase === 'stopped' && <div className="timer-actions">
        <button type="button" onClick={() => setPenalty(latest.id, '+2')}>+2</button>
        <button type="button" onClick={() => setPenalty(latest.id, 'dnf')}>DNF</button>
        <button type="button" className="danger" onClick={() => removeSolve(latest.id)}>Видалити</button>
      </div>}
      <div className="deck">
        <div className="deck-tabs" role="tablist" aria-label="Колода таймера">
          {([['controls', 'Керування'], ['net', 'Розгортка'], ['trace', 'Розбір']] as const).map(([id, label]) =>
            <button key={id} type="button" role="tab" aria-selected={deck === id} onClick={() => setDeck(id)}>{label}</button>)}
        </div>
        {deck === 'controls' && <div className="deck-panel" role="tabpanel">
          <div className="timer-toolbar" role="toolbar" aria-label="Скрамбл">
            <IconButton label="Новий скрамбл" onClick={nextScramble}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.2-5.5" /><path d="M20 4v5h-5" /></svg>
            </IconButton>
            <IconButton label={copyNote || 'Копіювати скрамбл'} onClick={() => void copyScramble()}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M5 15V5h10" /></svg>
            </IconButton>
            <IconButton label="Попередній скрамбл" disabled={cursor <= 0} onClick={() => setCursor(index => Math.max(0, index - 1))}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
            </IconButton>
            <IconButton label="Наступний скрамбл" disabled={cursor >= history.length - 1} onClick={() => setCursor(index => Math.min(history.length - 1, index + 1))}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6 15.5 12l-6 6" /></svg>
            </IconButton>
          </div>
          {copyNote && <p className="copy-note" role="status">{copyNote}</p>}
          <div className="timer-stats">
            <p>Збірок <strong>{stats.count}</strong></p>
            <p>Single <strong>{stats.single === null ? '—' : formatTime(stats.single)}</strong></p>
            <p>Mo3 <strong>{stats.mo3 === null ? '—' : formatTime(stats.mo3)}</strong></p>
            <p>Ao5 <strong>{stats.ao5 === null ? '—' : formatTime(stats.ao5)}</strong></p>
            <p>Ao12 <strong>{stats.ao12 === null ? '—' : formatTime(stats.ao12)}</strong></p>
          </div>
          {!timerBusy && <button type="button" className="icon-btn bld" aria-label="Blind Solution" onClick={() => setBlindOpen(true)}>BLD</button>}
        </div>}
        {deck === 'net' && <div className="deck-panel timer-net" role="tabpanel"><CubeNet state={scrambleCube(moves)} /></div>}
        {deck === 'trace' && <div className="deck-panel" role="tabpanel">
          {trace.ok ? <CompactTrace solution={trace.solution} progress={progress} /> : <p className="bld-note">{trace.message}</p>}
          {!timerBusy && <button type="button" className="outline deck-more" onClick={() => setBlindOpen(true)}>Показати весь розбір</button>}
        </div>}
      </div>
    </>}
    {blindOpen && !timerBusy && <BlindSheet moves={moves} progress={progress} onFavorite={onFavorite} onClose={() => setBlindOpen(false)} />}
  </section>;
}

function IconButton({ label, disabled, onClick, children }: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return <button type="button" className="icon-btn" aria-label={label} title={label} disabled={disabled} onClick={onClick}>{children}</button>;
}
