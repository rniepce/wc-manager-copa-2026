// Disputa de pênaltis — decidida por finalização do cobrador × goleiro adversário.
import type { Player, Side } from '../types';

export interface PenaltyKick {
  side: Side;
  taker: string;
  scored: boolean;
}
export interface ShootoutResult {
  home: number;
  away: number;
  kicks: PenaltyKick[];
  winner: Side;
}

interface SideKickers {
  takers: Player[]; // ordenados por qualidade de finalização
  keeper: Player;
}

function prep(outfield: Player[], keeper: Player): SideKickers {
  const takers = [...outfield].sort((a, b) => b.attributes.shooting + b.overall - (a.attributes.shooting + a.overall));
  return { takers, keeper };
}

function scoreChance(taker: Player, keeper: Player): boolean {
  const p = Math.max(0.45, Math.min(0.97,
    0.76 + (taker.attributes.shooting - keeper.attributes.goalkeeping) / 280 + (Math.random() - 0.5) * 0.2));
  return Math.random() < p;
}

export function penaltyShootout(
  homeOutfield: Player[], homeGK: Player,
  awayOutfield: Player[], awayGK: Player,
): ShootoutResult {
  const H = prep(homeOutfield, homeGK);
  const A = prep(awayOutfield, awayGK);
  const kicks: PenaltyKick[] = [];
  let hs = 0, as = 0;

  const take = (side: Side, idx: number) => {
    const S = side === 'home' ? H : A;
    const opp = side === 'home' ? A : H;
    const taker = S.takers[idx % S.takers.length];
    const scored = scoreChance(taker, opp.keeper);
    if (scored) { if (side === 'home') hs++; else as++; }
    kicks.push({ side, taker: taker.name, scored });
    return scored;
  };

  // 5 cobranças para cada lado (alternando)
  for (let i = 0; i < 5; i++) { take('home', i); take('away', i); }

  // morte súbita: pares de cobrança até desempatar
  let r = 5;
  while (hs === as && r <= 30) { take('home', r); take('away', r); r++; }

  return { home: hs, away: as, kicks, winner: hs >= as ? 'home' : 'away' };
}
