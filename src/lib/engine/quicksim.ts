// Simulação rápida (headless) de uma partida — usada para os jogos do torneio
// que o usuário não disputa. Em mata-mata, resolve prorrogação e pênaltis.
import type { Team } from '../types';
import { MatchEngine } from './match';
import { autoLineup } from '../lineup';
import { defaultOpponentTactics } from './ai';
import { penaltyShootout } from './penalties';

export interface Cards { y: number; r: number }
export interface SimResult {
  homeGoals: number;
  awayGoals: number;
  pensHome?: number;
  pensAway?: number;
  homeCards: Cards;
  awayCards: Cards;
  winnerId: string | null; // null só em grupo (empate permitido)
}

function cardsOf(eng: MatchEngine, side: 'home' | 'away'): Cards {
  const ps = Object.values(eng.pstats[side]);
  return { y: ps.reduce((s, p) => s + p.yellow, 0), r: eng.redCards[side] };
}

// prorrogação abstrata (30'): poucas chances, ponderadas pelo rating
function extraTime(home: Team, away: Team): [number, number] {
  let h = 0, a = 0;
  const hp = 0.1 + Math.max(0, home.rating - away.rating) / 380;
  const ap = 0.1 + Math.max(0, away.rating - home.rating) / 380;
  for (let i = 0; i < 2; i++) {
    if (Math.random() < hp) h++;
    if (Math.random() < ap) a++;
  }
  return [h, a];
}

export function quickSim(home: Team, away: Team, knockout = false): SimResult {
  const ht = defaultOpponentTactics(home);
  const at = defaultOpponentTactics(away);
  const eng = new MatchEngine(
    { team: home, starters: autoLineup(home, ht.formation), tactics: ht },
    { team: away, starters: autoLineup(away, at.formation), tactics: at },
  );
  let g = 0;
  while (!eng.finished && g++ < 400) eng.advance(5);

  let hg = eng.goals.home, ag = eng.goals.away;
  const res: SimResult = {
    homeGoals: hg, awayGoals: ag,
    homeCards: cardsOf(eng, 'home'), awayCards: cardsOf(eng, 'away'),
    winnerId: null,
  };

  if (knockout && hg === ag) {
    const [eh, ea] = extraTime(home, away);
    hg += eh; ag += ea;
    res.homeGoals = hg; res.awayGoals = ag;
    if (hg === ag) {
      const so = penaltyShootout(eng.outfield('home'), eng.keeper('home'), eng.outfield('away'), eng.keeper('away'));
      res.pensHome = so.home; res.pensAway = so.away;
      res.winnerId = so.winner === 'home' ? home.id : away.id;
      return res;
    }
  }

  res.winnerId = hg > ag ? home.id : ag > hg ? away.id : null;
  return res;
}
