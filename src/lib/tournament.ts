// Modo Torneio — Copa do Mundo 2026 (formato oficial):
//  - 12 grupos de 4 (sorteio real, já nos dados); pontos 3/1/0
//  - critérios de desempate oficiais (pontos, SG, GP, confronto direto, fair-play, sorteio)
//  - classificam 1º e 2º de cada grupo + os 8 melhores 3º colocados = 32 times
//  - mata-mata: R32 → R16 → quartas → semis → final + disputa de 3º
//  - prorrogação e pênaltis no mata-mata
import type { Team } from './types';
import { teamById } from './teams';
import { quickSim, type SimResult } from './engine/quicksim';

export type Stage = 'group' | 'r32' | 'r16' | 'qf' | 'sf' | 'final' | 'done';
export const STAGE_LABEL: Record<Stage, string> = {
  group: 'Fase de grupos', r32: 'Oitavas (32-avos)', r16: 'Oitavas de final',
  qf: 'Quartas de final', sf: 'Semifinais', final: 'Final', done: 'Encerrado',
};
const KO_ORDER: Stage[] = ['r32', 'r16', 'qf', 'sf', 'final'];

export interface TMatch {
  id: string;
  stage: Stage;
  round: number; // grupo: rodada 1-3; mata-mata: índice
  homeId: string | null;
  awayId: string | null;
  homeGoals: number | null;
  awayGoals: number | null;
  pensHome?: number;
  pensAway?: number;
  homeCards?: { y: number; r: number };
  awayCards?: { y: number; r: number };
  played: boolean;
  homeSlot?: string; // rótulo do chaveamento (ex.: "1A", "3º", "V73")
  awaySlot?: string;
  feedWin?: { matchId: string; slot: 'home' | 'away' };
  feedLose?: { matchId: string; slot: 'home' | 'away' }; // semis -> disputa de 3º
}

export interface GroupRow {
  teamId: string;
  p: number; w: number; d: number; l: number;
  gf: number; ga: number; gd: number; pts: number; fair: number;
}

export interface Tournament {
  userTeamId: string;
  stage: Stage;
  groups: Record<string, string[]>; // letra -> ids (ordenados por seed)
  matches: TMatch[];
  champion: string | null;
  third: string | null; // 3º lugar
}

// ---------------------------------------------------------------------------
const fairPts = (c?: { y: number; r: number }) => (c ? -(c.y) - 3 * c.r : 0);
const rnd = () => Math.random();

// fixtures de um grupo de 4 (método do círculo): cobre os 6 confrontos
function groupFixtures(group: string, ids: string[]): TMatch[] {
  const pairsByRound = [
    [[0, 3], [1, 2]],
    [[0, 2], [3, 1]],
    [[0, 1], [2, 3]],
  ];
  const out: TMatch[] = [];
  pairsByRound.forEach((pairs, r) => {
    pairs.forEach(([a, b], i) => {
      out.push(blank(`g-${group}-${r + 1}-${i}`, 'group', r + 1, ids[a], ids[b]));
    });
  });
  return out;
}
function blank(id: string, stage: Stage, round: number, homeId: string | null, awayId: string | null): TMatch {
  return { id, stage, round, homeId, awayId, homeGoals: null, awayGoals: null, played: false };
}

export function createTournament(userTeamId: string, teams: Team[]): Tournament {
  const groups: Record<string, string[]> = {};
  for (const t of teams) (groups[t.group] ||= []).push(t.id);
  // ordena cada grupo por força (seed 1..4)
  for (const g of Object.keys(groups)) {
    groups[g].sort((a, b) => (teamById(b)?.rating ?? 0) - (teamById(a)?.rating ?? 0));
  }
  const matches: TMatch[] = [];
  for (const g of Object.keys(groups).sort()) matches.push(...groupFixtures(g, groups[g]));
  return { userTeamId, stage: 'group', groups, matches, champion: null, third: null };
}

// ---------------------------------------------------------------------------
// Classificação dos grupos com critérios oficiais
function emptyRow(id: string): GroupRow {
  return { teamId: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, fair: 0 };
}
function accumulate(rows: Record<string, GroupRow>, m: TMatch) {
  if (!m.played || m.homeId == null || m.awayId == null) return;
  const h = rows[m.homeId], a = rows[m.awayId];
  const hg = m.homeGoals!, ag = m.awayGoals!;
  h.p++; a.p++; h.gf += hg; h.ga += ag; a.gf += ag; a.ga += hg;
  h.fair += fairPts(m.homeCards); a.fair += fairPts(m.awayCards);
  if (hg > ag) { h.w++; a.l++; h.pts += 3; }
  else if (hg < ag) { a.w++; h.l++; a.pts += 3; }
  else { h.d++; a.d++; h.pts++; a.pts++; }
  h.gd = h.gf - h.ga; a.gd = a.gf - a.ga;
}

// compara dois times (sem confronto direto — overall)
function cmpOverall(x: GroupRow, y: GroupRow) {
  return y.pts - x.pts || y.gd - x.gd || y.gf - x.gf;
}

export function groupStandings(t: Tournament, group: string): GroupRow[] {
  const ids = t.groups[group];
  const rows: Record<string, GroupRow> = {};
  ids.forEach((id) => (rows[id] = emptyRow(id)));
  t.matches.filter((m) => m.stage === 'group' && m.id.startsWith(`g-${group}-`)).forEach((m) => accumulate(rows, m));
  const list = ids.map((id) => rows[id]);

  // ordena por critérios gerais; depois resolve grupos empatados por confronto direto
  list.sort(cmpOverall);
  // agrupa empatados em pts/gd/gf e aplica mini-tabela (confronto direto), fair-play, sorteio
  const result: GroupRow[] = [];
  let i = 0;
  while (i < list.length) {
    let j = i + 1;
    while (j < list.length && cmpOverall(list[i], list[j]) === 0) j++;
    const tied = list.slice(i, j);
    if (tied.length > 1) tieBreak(t, group, tied);
    result.push(...tied);
    i = j;
  }
  return result;
}

function tieBreak(t: Tournament, group: string, tied: GroupRow[]) {
  const set = new Set(tied.map((r) => r.teamId));
  // mini-classificação só com os jogos entre os empatados
  const mini: Record<string, GroupRow> = {};
  tied.forEach((r) => (mini[r.teamId] = emptyRow(r.teamId)));
  t.matches
    .filter((m) => m.stage === 'group' && m.id.startsWith(`g-${group}-`) && m.played && set.has(m.homeId!) && set.has(m.awayId!))
    .forEach((m) => accumulate(mini, m));
  tied.sort((x, y) => {
    const mx = mini[x.teamId], my = mini[y.teamId];
    return (my.pts - mx.pts) || (my.gd - mx.gd) || (my.gf - mx.gf) // confronto direto
      || (y.fair - x.fair) // fair-play (menos cartões = maior)
      || (rnd() - 0.5); // sorteio
  });
}

// ranking dos 12 terceiros para escolher os 8 melhores
export function thirdsRanking(t: Tournament): { teamId: string; group: string; row: GroupRow }[] {
  const thirds = Object.keys(t.groups).sort().map((g) => {
    const s = groupStandings(t, g);
    return { teamId: s[2].teamId, group: g, row: s[2] };
  });
  thirds.sort((a, b) => cmpOverall(a.row, b.row) || (b.row.fair - a.row.fair) || (rnd() - 0.5));
  return thirds;
}

// ---------------------------------------------------------------------------
// Chaveamento OFICIAL da Copa 2026 (32-avos jogos 73–88 + roteamento das fases)
// Conjuntos de grupos permitidos para cada vaga de 3º colocado (posição no bracket).
const THIRD_SLOTS: Record<number, string[]> = {
  0: ['A', 'B', 'C', 'D', 'F'], 1: ['C', 'D', 'F', 'G', 'H'], 6: ['B', 'E', 'F', 'I', 'J'],
  7: ['A', 'E', 'H', 'I', 'J'], 10: ['C', 'E', 'F', 'H', 'I'], 11: ['E', 'H', 'I', 'J', 'K'],
  14: ['E', 'F', 'G', 'I', 'J'], 15: ['D', 'E', 'I', 'J', 'L'],
};
// R32 em ordem do bracket (0..15): cada entrada [tipo, grupo] do mandante e do visitante.
// 'W' = vencedor do grupo, 'R' = vice, 'T' = melhor 3º (a vaga usa o índice do bracket).
const R32_DEF: [[string, string], [string, string]][] = [
  [['W', 'E'], ['T', '']], [['W', 'I'], ['T', '']], [['R', 'A'], ['R', 'B']], [['W', 'F'], ['R', 'C']],
  [['R', 'K'], ['R', 'L']], [['W', 'H'], ['R', 'J']], [['W', 'D'], ['T', '']], [['W', 'G'], ['T', '']],
  [['W', 'C'], ['R', 'F']], [['R', 'E'], ['R', 'I']], [['W', 'A'], ['T', '']], [['W', 'L'], ['T', '']],
  [['W', 'J'], ['R', 'H']], [['R', 'D'], ['R', 'G']], [['W', 'B'], ['T', '']], [['W', 'K'], ['T', '']],
];
// R16 (índice 0..7) -> QF (vaga): roteamento oficial
const R16_TO_QF: { q: number; slot: 'home' | 'away' }[] = [
  { q: 0, slot: 'home' }, { q: 0, slot: 'away' }, { q: 2, slot: 'home' }, { q: 2, slot: 'away' },
  { q: 1, slot: 'home' }, { q: 1, slot: 'away' }, { q: 3, slot: 'home' }, { q: 3, slot: 'away' },
];

// alocação dos 8 terceiros às 8 vagas respeitando os conjuntos permitidos (emparelhamento válido)
function assignThirds(qualGroups: string[]): Record<number, string> {
  const idxs = Object.keys(THIRD_SLOTS).map(Number);
  const order = idxs.slice().sort(
    (a, b) => THIRD_SLOTS[a].filter((g) => qualGroups.includes(g)).length - THIRD_SLOTS[b].filter((g) => qualGroups.includes(g)).length,
  );
  const used = new Set<string>();
  const out: Record<number, string> = {};
  const bt = (k: number): boolean => {
    if (k === order.length) return true;
    const idx = order[k];
    for (const g of THIRD_SLOTS[idx]) {
      if (!qualGroups.includes(g) || used.has(g)) continue;
      used.add(g); out[idx] = g;
      if (bt(k + 1)) return true;
      used.delete(g); delete out[idx];
    }
    return false;
  };
  bt(0);
  for (const idx of idxs) if (out[idx] == null) { const g = qualGroups.find((x) => !used.has(x)); if (g) { used.add(g); out[idx] = g; } }
  return out;
}

export function buildKnockout(t: Tournament) {
  const groups = Object.keys(t.groups).sort();
  const W: Record<string, string> = {}, R: Record<string, string> = {};
  for (const g of groups) { const s = groupStandings(t, g); W[g] = s[0].teamId; R[g] = s[1].teamId; }
  const top8 = thirdsRanking(t).slice(0, 8);
  const thirdByGroup: Record<string, string> = {};
  for (const x of top8) thirdByGroup[x.group] = x.teamId;
  const slotGroup = assignThirds(top8.map((x) => x.group));

  const ko: TMatch[] = [];
  const make = (stage: Stage, n: number) => {
    const arr: TMatch[] = [];
    for (let i = 0; i < n; i++) arr.push(blank(`${stage}-${i}`, stage, i, null, null));
    ko.push(...arr);
    return arr;
  };
  const r32 = make('r32', 16);
  const r16 = make('r16', 8);
  const qf = make('qf', 4);
  const sf = make('sf', 2);
  const fin = blank('final-0', 'final', 0, null, null);
  const third = blank('third-0', 'final', 1, null, null);
  ko.push(fin, third);

  const resolve = (tag: [string, string], slotIdx: number): string | null => {
    if (tag[0] === 'W') return W[tag[1]];
    if (tag[0] === 'R') return R[tag[1]];
    const g = slotGroup[slotIdx]; // terceiro
    return g ? thirdByGroup[g] : null;
  };

  for (let i = 0; i < 16; i++) {
    r32[i].homeId = resolve(R32_DEF[i][0], i);
    r32[i].awayId = resolve(R32_DEF[i][1], i);
    r32[i].homeSlot = slotLabel(R32_DEF[i][0], i);
    r32[i].awaySlot = slotLabel(R32_DEF[i][1], i);
    r32[i].feedWin = { matchId: r16[Math.floor(i / 2)].id, slot: i % 2 === 0 ? 'home' : 'away' };
  }
  for (let i = 0; i < 8; i++) r16[i].feedWin = { matchId: qf[R16_TO_QF[i].q].id, slot: R16_TO_QF[i].slot };
  qf[0].feedWin = { matchId: sf[0].id, slot: 'home' };
  qf[1].feedWin = { matchId: sf[0].id, slot: 'away' };
  qf[2].feedWin = { matchId: sf[1].id, slot: 'home' };
  qf[3].feedWin = { matchId: sf[1].id, slot: 'away' };
  sf[0].feedWin = { matchId: fin.id, slot: 'home' };
  sf[1].feedWin = { matchId: fin.id, slot: 'away' };
  sf[0].feedLose = { matchId: third.id, slot: 'home' };
  sf[1].feedLose = { matchId: third.id, slot: 'away' };

  t.matches.push(...ko);
  t.stage = 'r32';
}
function slotLabel(tag: [string, string], idx: number): string {
  if (tag[0] === 'W') return `1${tag[1]}`;
  if (tag[0] === 'R') return `2${tag[1]}`;
  return `3º(${THIRD_SLOTS[idx].join('/')})`;
}

// ---------------------------------------------------------------------------
// Registro de resultado + avanço
export function recordResult(t: Tournament, m: TMatch, r: SimResult) {
  m.homeGoals = r.homeGoals; m.awayGoals = r.awayGoals;
  m.homeCards = r.homeCards; m.awayCards = r.awayCards;
  if (r.pensHome != null) { m.pensHome = r.pensHome; m.pensAway = r.pensAway; }
  m.played = true;
  if (m.stage !== 'group') feedForward(t, m);
}
export function winnerOf(m: TMatch): string | null {
  if (!m.played || m.homeId == null || m.awayId == null) return null;
  if (m.homeGoals! > m.awayGoals!) return m.homeId;
  if (m.awayGoals! > m.homeGoals!) return m.awayId;
  return (m.pensHome ?? 0) >= (m.pensAway ?? 0) ? m.homeId : m.awayId;
}
function loserOf(m: TMatch): string | null {
  const w = winnerOf(m);
  if (!w) return null;
  return w === m.homeId ? m.awayId : m.homeId;
}
function feedForward(t: Tournament, m: TMatch) {
  const w = winnerOf(m), l = loserOf(m);
  if (m.feedWin && w) setSlot(t, m.feedWin, w);
  if (m.feedLose && l) setSlot(t, m.feedLose, l);
}
function setSlot(t: Tournament, ref: { matchId: string; slot: 'home' | 'away' }, id: string) {
  const target = t.matches.find((x) => x.id === ref.matchId);
  if (!target) return;
  if (ref.slot === 'home') target.homeId = id; else target.awayId = id;
}

const koMatches = (t: Tournament, stage: Stage) => t.matches.filter((m) => m.stage === stage || (stage === 'final' && m.id.startsWith('third')));
function currentStageMatches(t: Tournament): TMatch[] {
  if (t.stage === 'group') return t.matches.filter((m) => m.stage === 'group');
  if (t.stage === 'final') return t.matches.filter((m) => m.stage === 'final'); // final + 3º
  return t.matches.filter((m) => m.stage === t.stage);
}
function ready(m: TMatch) { return !m.played && m.homeId != null && m.awayId != null; }
function involvesUser(t: Tournament, m: TMatch) { return m.homeId === t.userTeamId || m.awayId === t.userTeamId; }

// próximo jogo do usuário (ou null se eliminado/sem jogo pronto)
export function userNextMatch(t: Tournament): TMatch | null {
  if (t.stage === 'group') {
    return t.matches
      .filter((m) => m.stage === 'group' && involvesUser(t, m) && !m.played)
      .sort((a, b) => a.round - b.round)[0] || null;
  }
  if (t.stage === 'done') return null;
  return currentStageMatches(t).find((m) => ready(m) && involvesUser(t, m)) || null;
}

function simAuto(t: Tournament, m: TMatch) {
  const home = teamById(m.homeId!)!, away = teamById(m.awayId!)!;
  recordResult(t, m, quickSim(home, away, m.stage !== 'group'));
}

function advanceStageIfDone(t: Tournament) {
  if (t.stage === 'group') {
    if (t.matches.filter((m) => m.stage === 'group').every((m) => m.played)) buildKnockout(t);
    return;
  }
  const cur = currentStageMatches(t);
  if (cur.every((m) => m.played)) {
    if (t.stage === 'final') {
      t.champion = winnerOf(t.matches.find((m) => m.id === 'final-0')!);
      t.third = winnerOf(t.matches.find((m) => m.id === 'third-0')!);
      t.stage = 'done';
    } else {
      const idx = KO_ORDER.indexOf(t.stage);
      t.stage = KO_ORDER[idx + 1];
    }
  }
}

/** Após o usuário jogar/simular sua partida: simula as demais da rodada e avança. */
export function progress(t: Tournament) {
  let guard = 0;
  while (guard++ < 30) {
    if (t.stage === 'done') break;
    const um = userNextMatch(t);

    if (t.stage === 'group') {
      // simula rodadas dos grupos até o ponto que o usuário já jogou
      const playedRounds = t.matches.filter((m) => m.stage === 'group' && involvesUser(t, m) && m.played).map((m) => m.round);
      const upTo = playedRounds.length ? Math.max(...playedRounds) : 0;
      for (const m of t.matches) if (m.stage === 'group' && !m.played && m.round <= upTo) simAuto(t, m);
      if (um) break; // ainda há jogo do usuário nesta fase
      // usuário terminou os jogos de grupo dele → simula o resto e vai pro mata-mata
      for (const m of t.matches) if (m.stage === 'group' && !m.played) simAuto(t, m);
      advanceStageIfDone(t);
      continue;
    }

    // mata-mata
    if (um) {
      for (const m of currentStageMatches(t)) if (ready(m) && !involvesUser(t, m)) simAuto(t, m);
      break; // espera o usuário jogar
    }
    // usuário não está nesta fase (eliminado) → simula tudo e avança
    for (const m of currentStageMatches(t)) if (ready(m)) simAuto(t, m);
    advanceStageIfDone(t);
  }
}

/** Simula tudo até o fim (quando o usuário foi eliminado e quer ver o campeão). */
export function simToEnd(t: Tournament) {
  let guard = 0;
  while (t.stage !== 'done' && guard++ < 30) {
    for (const m of currentStageMatches(t)) if (ready(m)) simAuto(t, m);
    advanceStageIfDone(t);
    if (t.stage === 'group') { // segurança: simula grupos restantes
      for (const m of t.matches) if (m.stage === 'group' && !m.played) simAuto(t, m);
      advanceStageIfDone(t);
    }
  }
}

export function eliminated(t: Tournament): boolean {
  if (t.stage === 'done') return t.champion !== t.userTeamId;
  if (t.stage === 'group') return false;
  // eliminado se não há nenhum jogo futuro com o usuário
  const future = t.matches.some((m) => !m.played && involvesUser(t, m));
  // ou se já perdeu um mata-mata
  const playedKO = t.matches.filter((m) => m.stage !== 'group' && involvesUser(t, m) && m.played);
  const lost = playedKO.some((m) => winnerOf(m) !== t.userTeamId);
  return lost && !future;
}
