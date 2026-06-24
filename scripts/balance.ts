// Teste de equilíbrio do motor — roda milhares de partidas headless.
// Bundle: npx esbuild scripts/balance.ts --bundle --platform=node --format=esm --outfile=scripts/.cache/balance.mjs
import { TEAMS } from '../src/lib/teams';
import { MatchEngine } from '../src/lib/engine/match';
import { autoLineup } from '../src/lib/lineup';
import { defaultOpponentTactics } from '../src/lib/engine/ai';
import { DEFAULT_TACTICS } from '../src/lib/types';
import type { Team } from '../src/lib/types';

function play(home: Team, away: Team, fair = false) {
  const awayT = fair ? DEFAULT_TACTICS : defaultOpponentTactics(away);
  const eng = new MatchEngine(
    { team: home, starters: autoLineup(home, DEFAULT_TACTICS.formation), tactics: DEFAULT_TACTICS },
    { team: away, starters: autoLineup(away, awayT.formation), tactics: awayT },
  );
  let g = 0;
  while (!eng.finished && g++ < 500) eng.advance(3);
  return { h: eng.goals.home, a: eng.goals.away };
}

const rand = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// 1) Gols médios em confrontos aleatórios
let totGoals = 0, n = 3000, zero = 0;
const dist: Record<number, number> = {};
for (let i = 0; i < n; i++) {
  const h = rand(TEAMS), a = rand(TEAMS);
  if (h === a) { i--; continue; }
  const r = play(h, a);
  totGoals += r.h + r.a;
  const tg = r.h + r.a;
  dist[tg] = (dist[tg] || 0) + 1;
  if (tg === 0) zero++;
}
console.log(`Gols médios/partida: ${(totGoals / n).toFixed(2)}  | 0x0: ${((zero / n) * 100).toFixed(1)}%`);
console.log('Distribuição total de gols:', Object.entries(dist).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => `${k}:${((v / n) * 100).toFixed(0)}%`).join(' '));

// 2) Favorito (forte) vs azarão (fraco)
const strong = TEAMS.filter((t) => t.rating >= 86);
const weak = TEAMS.filter((t) => t.rating <= 66);
let favWin = 0, favDraw = 0, favLoss = 0, m = 2000;
for (let i = 0; i < m; i++) {
  const s = rand(strong), w = rand(weak);
  // metade dos jogos o favorito é mandante
  const homeIsFav = Math.random() < 0.5;
  const r = homeIsFav ? play(s, w) : play(w, s);
  const favG = homeIsFav ? r.h : r.a;
  const undG = homeIsFav ? r.a : r.h;
  if (favG > undG) favWin++; else if (favG === undG) favDraw++; else favLoss++;
}
console.log(`\nForte (>=86) vs Fraco (<=66), ${m} jogos:`);
console.log(`  favorito vence ${((favWin / m) * 100).toFixed(1)}% | empata ${((favDraw / m) * 100).toFixed(1)}% | perde ${((favLoss / m) * 100).toFixed(1)}%`);

// 3) Confrontos equilibrados
const even: [Team, Team][] = [];
for (let i = 0; i < 400; i++) {
  const h = rand(TEAMS), a = rand(TEAMS);
  if (h !== a && Math.abs(h.rating - a.rating) <= 2) even.push([h, a]);
}
// roda cada confronto equilibrado muitas vezes para estabilizar
function evenSplit(fair: boolean) {
  let hw = 0, d = 0, aw = 0, reps = 30;
  for (const [h, a] of even) for (let k = 0; k < reps; k++) {
    const r = play(h, a, fair);
    if (r.h > r.a) hw++; else if (r.h === r.a) d++; else aw++;
  }
  const tot = (even.length * reps) || 1;
  return `casa ${((hw / tot) * 100).toFixed(0)}% empate ${((d / tot) * 100).toFixed(0)}% fora ${((aw / tot) * 100).toFixed(0)}%`;
}
console.log(`\nEquilibrados (Δrating<=2), ${even.length} confrontos × 30:`);
console.log(`  táticas idênticas (mede simetria do motor):  ${evenSplit(true)}`);
console.log(`  jogador vanilla vs IA otimizada:             ${evenSplit(false)}`);

// amostra de placares
console.log('\nAmostras:');
for (let i = 0; i < 6; i++) {
  const h = rand(TEAMS), a = rand(TEAMS);
  if (h === a) { i--; continue; }
  const r = play(h, a);
  console.log(`  ${h.flag} ${h.name} ${r.h} x ${r.a} ${a.name} ${a.flag}  (rat ${h.rating}/${a.rating})`);
}
