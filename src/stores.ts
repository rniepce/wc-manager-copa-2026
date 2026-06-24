import { writable, type Writable } from 'svelte/store';
import { DEFAULT_TACTICS, type Tactics } from './lib/types';
import type { MatchStats, Scorer, PlayerMatch } from './lib/engine/match';
import type { ShootoutResult } from './lib/engine/penalties';
import type { Tournament } from './lib/tournament';

export type Screen = 'select' | 'squad' | 'lineup' | 'tactics' | 'opponent' | 'match' | 'result' | 'tournament';
export type GameMode = 'exhibition' | 'tournament';

// --- persistência simples em localStorage ---
function persisted<T>(key: string, initial: T): Writable<T> {
  let start = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) start = { ...initial, ...JSON.parse(raw) } as T;
  } catch {
    /* ignore */
  }
  const store = writable<T>(start);
  store.subscribe((v) => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  });
  return store;
}

function persistedId(key: string): Writable<string | null> {
  let start: string | null = null;
  try {
    start = localStorage.getItem(key);
  } catch {
    /* ignore */
  }
  const store = writable<string | null>(start);
  store.subscribe((v) => {
    try {
      if (v == null) localStorage.removeItem(key);
      else localStorage.setItem(key, v);
    } catch {
      /* ignore */
    }
  });
  return store;
}

function persistedJSON<T>(key: string, initial: T): Writable<T> {
  let start = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) start = JSON.parse(raw) as T;
  } catch {
    /* ignore */
  }
  const store = writable<T>(start);
  store.subscribe((v) => {
    try {
      if (v == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  });
  return store;
}

export const screen = writable<Screen>('select');

export const myTeamId = persistedId('wc_team');
export const opponentId = writable<string | null>(null);

export const tactics = persisted<Tactics>('wc_tactics', DEFAULT_TACTICS);

// --- modo torneio ---
export const gameMode = writable<GameMode>('exhibition');
export const tournament = persistedJSON<Tournament | null>('wc_tournament', null);
export const tournamentMatchId = writable<string | null>(null);

/** Titulares do jogador (números, na ordem dos slots da formação). */
export const starters = writable<number[]>([]);

/** Resultado da última partida, para a tela de resultado. */
export interface MatchResult {
  homeName: string;
  awayName: string;
  homeFlag: string;
  awayFlag: string;
  homeGoals: number;
  awayGoals: number;
  poss: { home: number; away: number };
  stats: { home: MatchStats; away: MatchStats };
  redCards: { home: number; away: number };
  scorers: Scorer[];
  players: { home: PlayerMatch[]; away: PlayerMatch[] };
  penalties?: ShootoutResult;
}
export const lastResult = writable<MatchResult | null>(null);

export function go(s: Screen) {
  screen.set(s);
}
