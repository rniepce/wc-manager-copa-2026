// Teste headless do modo torneio. Bundle: esbuild -> node.
import { TEAMS, teamById } from '../src/lib/teams';
import {
  createTournament, userNextMatch, recordResult, progress, groupStandings,
  winnerOf, STAGE_LABEL, type Tournament,
} from '../src/lib/tournament';
import { quickSim } from '../src/lib/engine/quicksim';

const rand = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function playThrough(userId: string): Tournament {
  const t = createTournament(userId, TEAMS);
  let guard = 0;
  while (t.stage !== 'done' && guard++ < 300) {
    const um = userNextMatch(t);
    if (um) {
      const home = teamById(um.homeId!)!, away = teamById(um.awayId!)!;
      recordResult(t, um, quickSim(home, away, um.stage !== 'group'));
    }
    progress(t);
  }
  return t;
}

// ---- validações ----
let problems = 0;
const check = (cond: boolean, msg: string) => { if (!cond) { console.log('  ✗', msg); problems++; } };

console.log('Rodando 20 torneios completos...');
let champCounts: Record<string, number> = {};
let totalUserMatches = 0;
for (let i = 0; i < 20; i++) {
  const user = rand(TEAMS).id;
  const t = playThrough(user);
  check(t.stage === 'done', `torneio ${i} terminou (stage=${t.stage})`);
  const groupMatches = t.matches.filter((m) => m.stage === 'group');
  check(groupMatches.length === 72, `72 jogos de grupo (${groupMatches.length})`);
  check(groupMatches.every((m) => m.played), 'todos os jogos de grupo disputados');
  // cada time jogou 3 na fase de grupos
  const g = Object.keys(t.groups)[0];
  const st = groupStandings(t, g);
  check(st.length === 4 && st.every((r) => r.p === 3), 'grupo: 4 times, 3 jogos cada');
  check(st[0].pts >= st[1].pts && st[1].pts >= st[2].pts && st[2].pts >= st[3].pts, 'grupo ordenado por pontos');
  // mata-mata
  const r32 = t.matches.filter((m) => m.stage === 'r32');
  check(r32.length === 16 && r32.every((m) => m.homeId && m.awayId && m.played), 'R32: 16 jogos, 32 times');
  const fin = t.matches.find((m) => m.id === 'final-0')!;
  const third = t.matches.find((m) => m.id === 'third-0')!;
  check(fin.played && !!winnerOf(fin), 'final disputada com vencedor');
  check(third.played && !!winnerOf(third), 'disputa de 3º disputada');
  check(!!t.champion && !!t.third && t.champion !== t.third, 'campeão e 3º definidos e distintos');
  const champ = teamById(t.champion!)!;
  champCounts[champ.name] = (champCounts[champ.name] || 0) + 1;
  totalUserMatches += t.matches.filter((m) => m.stage !== 'group' && (m.homeId === user || m.awayId === user) && m.played).length;
}

console.log(`\nProblemas: ${problems}`);
console.log('Campeões (20 torneios):', Object.entries(champCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join('  '));

// amostra detalhada de 1 torneio
console.log('\n=== Amostra: torneio com Brazil ===');
const t = playThrough(TEAMS.find((x) => x.code === 'BRA')!.id);
const label = (id: string | null) => (id ? teamById(id)!.code : '—');
console.log('Grupo C:', groupStandings(t, 'C').map((r, i) => `${i + 1}.${teamById(r.teamId)!.code}(${r.pts}pt ${r.gd >= 0 ? '+' : ''}${r.gd})`).join('  '));
for (const s of ['r32', 'r16', 'qf', 'sf'] as const) {
  const ms = t.matches.filter((m) => m.stage === s);
  console.log(`${STAGE_LABEL[s]}: ${ms.map((m) => `${label(m.homeId)} ${m.homeGoals}-${m.awayGoals}${m.pensHome != null ? ` (${m.pensHome}-${m.pensAway}p)` : ''} ${label(m.awayId)}`).join(' | ')}`);
}
const fin = t.matches.find((m) => m.id === 'final-0')!;
console.log(`FINAL: ${label(fin.homeId)} ${fin.homeGoals}-${fin.awayGoals}${fin.pensHome != null ? ` (${fin.pensHome}-${fin.pensAway}p)` : ''} ${label(fin.awayId)}`);
console.log(`🏆 Campeão: ${teamById(t.champion!)!.name}  ·  🥉 3º: ${teamById(t.third!)!.name}`);
