import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type TimerPhase = 'idle' | 'holding' | 'ready' | 'running' | 'stopped';

const DEFAULT_HOLD_MS = 350;

function isSpaceKey(event: KeyboardEvent): boolean {
  return event.code === 'Space' || event.key === ' ';
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useTimer(options?: { holdMs?: number; enabled?: boolean }): {
  phase: TimerPhase;
  displayMs: number;
  stopSerial: number; // +1 кожен раз, коли біг зупинився
  zoneProps: {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: React.PointerEvent<HTMLElement>) => void;
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => void;
  };
  reset: () => void; // знову idle, displayMs = 0, stopSerial не чіпати
} {
  const holdMs = Math.max(0, options?.holdMs ?? DEFAULT_HOLD_MS);
  const enabled = options?.enabled ?? true;

  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [displayMs, setDisplayMs] = useState(0);
  const [stopSerial, setStopSerial] = useState(0);

  const phaseRef = useRef<TimerPhase>('idle');
  const enabledRef = useRef(enabled);
  const holdMsRef = useRef(holdMs);
  const startTimeRef = useRef(0);
  const holdTimeoutRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const spaceHeldRef = useRef(false);

  const setPhaseSync = useCallback((next: TimerPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearHoldTimeout = useCallback(() => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
  }, []);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const cancelHoldToIdle = useCallback(() => {
    clearHoldTimeout();
    setDisplayMs(0);
    setPhaseSync('idle');
  }, [clearHoldTimeout, setPhaseSync]);

  const beginHold = useCallback(() => {
    clearHoldTimeout();
    setDisplayMs(0);
    setPhaseSync('holding');

    holdTimeoutRef.current = window.setTimeout(() => {
      holdTimeoutRef.current = null;
      if (!enabledRef.current) return;
      if (phaseRef.current === 'holding') {
        setPhaseSync('ready');
      }
    }, holdMsRef.current);
  }, [clearHoldTimeout, setPhaseSync]);

  const startRunning = useCallback(() => {
    clearHoldTimeout();
    cancelRaf();

    const start = performance.now();
    startTimeRef.current = start;
    setDisplayMs(0);
    setPhaseSync('running');

    const tick = (now: number) => {
      if (phaseRef.current !== 'running') return;
      setDisplayMs(Math.max(0, now - startTimeRef.current));
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [cancelRaf, clearHoldTimeout, setPhaseSync]);

  const stopRunning = useCallback(() => {
    if (phaseRef.current !== 'running') return;
    cancelRaf();
    const elapsed = Math.floor(Math.max(0, performance.now() - startTimeRef.current));
    setDisplayMs(elapsed);
    setPhaseSync('stopped');
    setStopSerial((prev) => prev + 1);
  }, [cancelRaf, setPhaseSync]);

  const reset = useCallback(() => {
    clearHoldTimeout();
    cancelRaf();
    activePointerIdRef.current = null;
    spaceHeldRef.current = false;
    setDisplayMs(0);
    setPhaseSync('idle');
  }, [cancelRaf, clearHoldTimeout, setPhaseSync]);

  useEffect(() => {
    holdMsRef.current = holdMs;
  }, [holdMs]);

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) {
      clearHoldTimeout();
      cancelRaf();
      activePointerIdRef.current = null;
      spaceHeldRef.current = false;
      if (phaseRef.current !== 'idle' && phaseRef.current !== 'stopped') {
        setDisplayMs(0);
        setPhaseSync('idle');
      }
    }
  }, [cancelRaf, clearHoldTimeout, enabled, setPhaseSync]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!enabledRef.current) return;

      if (phaseRef.current === 'running') {
        if (isSpaceKey(event)) {
          event.preventDefault();
        }
        stopRunning();
        return;
      }

      if (!spaceHeldRef.current && isEditableTarget(event.target)) return;

      if (isSpaceKey(event)) {
        event.preventDefault();
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
        if (phaseRef.current === 'idle' || phaseRef.current === 'stopped') {
          spaceHeldRef.current = true;
          beginHold();
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (!enabledRef.current || !isSpaceKey(event) || !spaceHeldRef.current) return;
      event.preventDefault();
      spaceHeldRef.current = false;

      if (phaseRef.current === 'holding') {
        cancelHoldToIdle();
      } else if (phaseRef.current === 'ready') {
        startRunning();
      }
    };

    const handleBlur = () => {
      if (
        spaceHeldRef.current &&
        (phaseRef.current === 'holding' || phaseRef.current === 'ready')
      ) {
        spaceHeldRef.current = false;
        cancelHoldToIdle();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [beginHold, cancelHoldToIdle, startRunning, stopRunning]);

  useEffect(() => {
    return () => {
      clearHoldTimeout();
      cancelRaf();
    };
  }, [cancelRaf, clearHoldTimeout]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (!enabledRef.current) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      if (phaseRef.current === 'running') {
        event.preventDefault();
        stopRunning();
        return;
      }

      if (phaseRef.current === 'idle' || phaseRef.current === 'stopped') {
        event.preventDefault();
        activePointerIdRef.current = event.pointerId;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic or unsupported events.
        }
        beginHold();
        return;
      }

      event.preventDefault();
    },
    [beginHold, stopRunning],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (!enabledRef.current) return;
      if (activePointerIdRef.current !== null && event.pointerId !== activePointerIdRef.current) {
        return;
      }

      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore release errors on synthetic or detached pointers.
      }

      if (activePointerIdRef.current === null) return;
      activePointerIdRef.current = null;

      if (phaseRef.current === 'holding') {
        cancelHoldToIdle();
      } else if (phaseRef.current === 'ready') {
        startRunning();
      }
    },
    [cancelHoldToIdle, startRunning],
  );

  const onPointerCancel = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (!enabledRef.current) return;
      if (activePointerIdRef.current !== null && event.pointerId !== activePointerIdRef.current) {
        return;
      }
      if (activePointerIdRef.current === null) return;
      activePointerIdRef.current = null;

      if (phaseRef.current === 'holding' || phaseRef.current === 'ready') {
        cancelHoldToIdle();
      }
    },
    [cancelHoldToIdle],
  );

  const onContextMenu = useCallback((event: React.MouseEvent<HTMLElement>) => {
    if (!enabledRef.current) return;
    event.preventDefault();
  }, []);

  const zoneProps = useMemo(
    () => ({
      onPointerDown,
      onPointerUp,
      onPointerCancel,
      onContextMenu,
    }),
    [onContextMenu, onPointerCancel, onPointerDown, onPointerUp],
  );

  return {
    phase,
    displayMs,
    stopSerial,
    zoneProps,
    reset,
  };
}
