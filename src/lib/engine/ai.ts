import type { Team, Tactics, FormationName } from '../types';
import { DEFAULT_TACTICS } from '../types';
import { autoLineup } from '../lineup';

/** Táticas padrão do adversário, com leve viés conforme a força do time. */
export function defaultOpponentTactics(team: Team): Tactics {
  const strong = team.rating >= 80;
  const formation: FormationName = strong ? '4-3-3' : '4-4-2';
  return {
    ...DEFAULT_TACTICS,
    formation,
    mentality: strong ? 'equilibrado' : 'defensivo',
    pressing: strong ? 'alta' : 'media',
    lineHeight: strong ? 'alta' : 'media',
    passing: strong ? 'curto' : 'misto',
    counter: !strong,
  };
}

export function opponentLineup(team: Team, tactics: Tactics): number[] {
  return autoLineup(team, tactics.formation);
}

/** Reação tática simples do adversário durante o jogo. */
export function reactTactics(base: Tactics, goalDiff: number, minute: number): Tactics {
  // goalDiff = gols do adversário - gols do jogador (positivo = adversário ganhando)
  if (minute < 60) return base;
  if (goalDiff <= -1) return { ...base, mentality: 'ofensivo', lineHeight: 'alta', counter: false };
  if (goalDiff >= 2) return { ...base, mentality: 'defensivo', lineHeight: 'recuada', counter: true };
  return base;
}
