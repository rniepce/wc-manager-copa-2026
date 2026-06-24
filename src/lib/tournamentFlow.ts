// Liga o motor do torneio às telas (stores + navegação).
import { get } from 'svelte/store';
import {
  tournament, opponentId, tournamentMatchId, gameMode, myTeamId, starters, tactics, go,
} from '../stores';
import { TEAMS, teamById } from './teams';
import { autoLineup } from './lineup';
import { quickSim, type SimResult, type Cards } from './engine/quicksim';
import { createTournament, recordResult, progress, simToEnd, type TMatch } from './tournament';

export function startTournament(userTeamId: string) {
  const t = createTournament(userTeamId, TEAMS);
  tournament.set(t);
  gameMode.set('tournament');
  tournamentMatchId.set(null);
  myTeamId.set(userTeamId);
  const me = teamById(userTeamId);
  if (me) starters.set(autoLineup(me, get(tactics).formation));
  go('tournament');
}

/** Disputar a partida do usuário (abre a tela de jogo). */
export function playUserMatch(m: TMatch) {
  const t = get(tournament);
  if (!t) return;
  const oppId = m.homeId === t.userTeamId ? m.awayId : m.homeId;
  opponentId.set(oppId);
  tournamentMatchId.set(m.id);
  gameMode.set('tournament');
  if (get(starters).length !== 11) {
    const me = teamById(t.userTeamId);
    if (me) starters.set(autoLineup(me, get(tactics).formation));
  }
  go('match');
}

/** Simular a própria partida do usuário (sem jogar). */
export function simUserMatch(m: TMatch) {
  const t = get(tournament);
  if (!t) return;
  const home = teamById(m.homeId!)!, away = teamById(m.awayId!)!;
  recordResult(t, m, quickSim(home, away, m.stage !== 'group'));
  progress(t);
  tournament.set(t);
}

/** Chamado pela tela de jogo ao terminar a partida do usuário (valores user-cêntricos). */
export function reportUserMatch(o: {
  userGoals: number; oppGoals: number; userCards: Cards; oppCards: Cards;
  pensUser?: number; pensOpp?: number;
}) {
  const t = get(tournament);
  const mid = get(tournamentMatchId);
  if (!t || !mid) { go('select'); return; }
  const m = t.matches.find((x) => x.id === mid);
  if (!m) { go('tournament'); return; }
  const userHome = m.homeId === t.userTeamId;
  const res: SimResult = userHome
    ? { homeGoals: o.userGoals, awayGoals: o.oppGoals, homeCards: o.userCards, awayCards: o.oppCards, pensHome: o.pensUser, pensAway: o.pensOpp, winnerId: null }
    : { homeGoals: o.oppGoals, awayGoals: o.userGoals, homeCards: o.oppCards, awayCards: o.userCards, pensHome: o.pensOpp, pensAway: o.pensUser, winnerId: null };
  recordResult(t, m, res);
  progress(t);
  tournament.set(t);
  tournamentMatchId.set(null);
  go('tournament');
}

export function simRestOfTournament() {
  const t = get(tournament);
  if (!t) return;
  simToEnd(t);
  tournament.set(t);
}

export function exitTournament() {
  gameMode.set('exhibition');
  tournamentMatchId.set(null);
  go('select');
}

export function newTournament() {
  tournament.set(null);
  go('select');
}
