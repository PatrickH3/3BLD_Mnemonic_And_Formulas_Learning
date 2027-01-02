import { useSyncExternalStore } from 'react';
import type { StoredBlind, StoredOrient, StoredTarget, TimerSolve } from './stats';

const storageKey = 'ufr-3style-timer-v1';
const listeners = new Set<() => void>();

function isTarget(value: unknown): value is StoredTarget {
  if (!value || typeof value !== 'object') return false;
  const row = value as StoredTarget;
  return typeof row.letters === 'string'
    && Array.isArray(row.stickers)
    && typeof row.cycleBreak === 'boolean'
    && typeof row.parity === 'boolean'
    && typeof row.note === 'string'
    && typeof row.formula === 'string'
    && Array.isArray(row.mnemonics);
}

function isOrient(value: unknown): value is StoredOrient {
  if (!value || typeof value !== 'object') return false;
  const row = value as StoredOrient;
  return (row.piece === 'edges' || row.piece === 'corners')
    && typeof row.slot === 'string'
    && Array.isArray(row.stickers)
    && (row.turn === 'flip' || row.turn === 'CW' || row.turn === 'CCW');
}

function readBlind(value: unknown): StoredBlind | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const row = value as StoredBlind;
  if (!Array.isArray(row.edges) || !Array.isArray(row.corners) || typeof row.parity !== 'boolean' || typeof row.parityAlg !== 'string') return undefined;
  if (!row.edges.every(isTarget) || !row.corners.every(isTarget)) return undefined;
  if (!Array.isArray(row.flips) || !Array.isArray(row.twists)) return undefined;
  if (!row.flips.every(isOrient) || !row.twists.every(isOrient)) return undefined;
  return row;
}

function loadSolves(): TimerSolve[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: unknown; solves?: unknown };
    if ((parsed.version !== 1 && parsed.version !== 2) || !Array.isArray(parsed.solves)) return [];
    return parsed.solves.flatMap(item => {
      if (!item || typeof item !== 'object') return [];
      const row = item as TimerSolve;
      if (typeof row.id !== 'string' || typeof row.ms !== 'number' || typeof row.scramble !== 'string' || typeof row.at !== 'number') return [];
      if (row.penalty !== 'ok' && row.penalty !== '+2' && row.penalty !== 'dnf') return [];
      const blind = readBlind(row.blind);
      return [{ id: row.id, ms: row.ms, penalty: row.penalty, scramble: row.scramble, at: row.at, ...(blind ? { blind } : {}) }];
    }).slice(0, 500);
  } catch {
    return [];
  }
}

let solves = loadSolves();

function emit() {
  listeners.forEach(listener => listener());
  try {
    localStorage.setItem(storageKey, JSON.stringify({ version: 2, solves }));
  } catch {
    /* пристрій може відхилити запис */
  }
}

export function subscribeSolves(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSolves() {
  return solves;
}

export function updateSolves(recipe: (list: TimerSolve[]) => TimerSolve[]) {
  solves = recipe(solves).slice(0, 500);
  emit();
}

export function useSolves() {
  return useSyncExternalStore(subscribeSolves, getSolves, getSolves);
}
