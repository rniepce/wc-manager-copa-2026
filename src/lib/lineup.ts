import type { Team, Player, FormationName, Pos } from './types';
import { FORMATIONS } from './formations';

/**
 * Escolhe automaticamente os 11 titulares para uma formação, na ordem dos slots.
 * Tenta casar a posição do jogador com a do slot; se faltar para uma posição,
 * completa com o melhor jogador de campo restante (joga "fora de posição").
 * Retorna os números (no) dos jogadores na ordem dos slots.
 */
export function autoLineup(team: Team, formation: FormationName): number[] {
  const slots = FORMATIONS[formation].slots;
  const used = new Set<number>();
  const result: number[] = new Array(slots.length).fill(-1);

  const byPos = (pos: Pos) =>
    team.players
      .filter((p) => p.pos === pos && !used.has(p.no))
      .sort((a, b) => b.overall - a.overall);

  const bestRemaining = (excludeGK = true) =>
    team.players
      .filter((p) => !used.has(p.no) && (!excludeGK || p.pos !== 'GK'))
      .sort((a, b) => b.overall - a.overall)[0];

  // 1) Goleiro primeiro
  const gkIdx = slots.findIndex((s) => s.role === 'GK');
  const gk = byPos('GK')[0];
  if (gk) { result[gkIdx] = gk.no; used.add(gk.no); }

  // 2) Demais slots, casando por posição quando possível
  slots.forEach((slot, i) => {
    if (i === gkIdx) return;
    let pick = byPos(slot.role)[0];
    if (!pick) pick = bestRemaining();
    if (pick) { result[i] = pick.no; used.add(pick.no); }
  });

  return result;
}

export function benchFor(team: Team, starters: number[]): number[] {
  const set = new Set(starters);
  return team.players.filter((p) => !set.has(p.no)).map((p) => p.no);
}

export function playerByNo(team: Team, no: number): Player | undefined {
  return team.players.find((p) => p.no === no);
}

/** Penalidade leve por jogar fora de posição (0..1, 1 = ideal). */
export function fitFactor(playerPos: Pos, slotRole: Pos): number {
  if (playerPos === slotRole) return 1;
  const near: Record<Pos, Pos[]> = {
    GK: [],
    DF: ['MF'],
    MF: ['DF', 'FW'],
    FW: ['MF'],
  };
  if (near[slotRole]?.includes(playerPos)) return 0.9;
  if (slotRole === 'GK' || playerPos === 'GK') return 0.6;
  return 0.8;
}
