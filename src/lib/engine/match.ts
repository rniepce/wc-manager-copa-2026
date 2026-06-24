import type { Team, Tactics, Player, Side, MatchEvent, Pos } from '../types';
import { FORMATIONS } from '../formations';
import { computeRatings, type TeamRatings } from './ratings';
import { tacticMods } from './tactics';
import { cohesion } from './cohesion';
import { commentary } from './commentary';
import { reactTactics } from './ai';

export interface SideSetup {
  team: Team;
  starters: number[];
  tactics: Tactics;
}

export interface OnPitch {
  player: Player;
  role: Pos;
  base: { x: number; y: number };
}

export interface MatchStats {
  shots: number;
  onTarget: number;
  corners: number;
  fouls: number;
}
export interface Scorer {
  side: Side;
  name: string;
  minute: number;
  assist?: string;
}

/** Ficha individual do jogador na partida (gera a nota estilo SofaScore). */
export interface PlayerMatch {
  no: number;
  name: string;
  pos: Pos;
  side: Side;
  onPitch: boolean;
  goals: number;
  assists: number;
  saves: number;
  conceded: number;
  tackles: number;
  fouls: number;
  yellow: number;
  red: boolean;
  shots: number;
  fatigue: number;
  rating: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

const BEAT = 0.72;
const emptyStats = (): MatchStats => ({ shots: 0, onTarget: 0, corners: 0, fouls: 0 });

export class MatchEngine {
  setup: Record<Side, SideSetup>;
  onPitch: Record<Side, OnPitch[]>;
  goals: Record<Side, number> = { home: 0, away: 0 };
  possCount: Record<Side, number> = { home: 0, away: 0 };
  subsUsed: Record<Side, number> = { home: 0, away: 0 };
  redCards: Record<Side, number> = { home: 0, away: 0 };
  stats: Record<Side, MatchStats> = { home: emptyStats(), away: emptyStats() };
  pstats: Record<Side, Record<number, PlayerMatch>>;
  scorers: Scorer[] = [];

  minute = 0;
  fullTime = 90; // vira 120 na prorrogação
  possession: Side = Math.random() < 0.5 ? 'home' : 'away';
  ball = { y: 50 }; // 0 = gol do mando, 100 = gol do visitante
  momentum = 0;
  events: MatchEvent[] = [];
  finished = false;

  private acc = 0;
  private halfDone = false;
  private counterFlag: Side | null = null;
  private aiBase: Tactics;

  constructor(home: SideSetup, away: SideSetup) {
    this.setup = { home, away };
    this.aiBase = away.tactics;
    this.onPitch = { home: this.buildOnPitch('home'), away: this.buildOnPitch('away') };
    this.pstats = { home: this.initP('home'), away: this.initP('away') };
    this.push(0, 'kickoff', null, commentary.kickoff(home.team.name, away.team.name));
  }

  private other(s: Side): Side { return s === 'home' ? 'away' : 'home'; }

  private buildOnPitch(side: Side): OnPitch[] {
    const { team, starters, tactics } = this.setup[side];
    return FORMATIONS[tactics.formation].slots.map((slot, i) => {
      const player = team.players.find((p) => p.no === starters[i]) || team.players[i];
      const base = side === 'home' ? { x: slot.x, y: slot.y * 0.5 } : { x: 100 - slot.x, y: 100 - slot.y * 0.5 };
      return { player, role: slot.role, base };
    });
  }

  private mkP(o: OnPitch, side: Side): PlayerMatch {
    return {
      no: o.player.no, name: o.player.name, pos: o.role, side, onPitch: true,
      goals: 0, assists: 0, saves: 0, conceded: 0, tackles: 0, fouls: 0, yellow: 0, red: false, shots: 0, fatigue: 0, rating: 6,
    };
  }
  private initP(side: Side): Record<number, PlayerMatch> {
    const r: Record<number, PlayerMatch> = {};
    for (const o of this.onPitch[side]) r[o.player.no] = this.mkP(o, side);
    return r;
  }

  private push(minute: number, type: MatchEvent['type'], side: Side | null, text: string) {
    this.events.push({ minute: Math.round(minute), type, side, text });
  }

  // --- ratings efetivos: recalculados com o CANSAÇO de cada jogador ---
  private fatiguedPlayers(side: Side): Player[] {
    return this.onPitch[side].map((o) => {
      const f = this.pstats[side][o.player.no]?.fatigue ?? 0;
      if (f <= 0) return o.player;
      const a = o.player.attributes;
      const m1 = 1 - f * 0.2, m2 = 1 - f * 0.1;
      return {
        ...o.player,
        attributes: {
          ...a,
          pace: a.pace * m1, dribbling: a.dribbling * m1, defending: a.defending * m1, physical: a.physical * m1,
          passing: a.passing * m2, shooting: a.shooting * m2,
        },
      };
    });
  }
  private eff(side: Side): TeamRatings {
    const r = computeRatings(this.fatiguedPlayers(side));
    // entrosamento: táticas que combinam com o estilo do elenco dão bônus (e vice-versa)
    const coh = cohesion(this.onPitch[side].map((o) => o.player), this.setup[side].tactics);
    const e = (side === 'home' ? 1.04 : 1) * (1 + coh * 0.09);
    return { attack: r.attack * e, midfield: r.midfield * e, defense: r.defense * e, finishing: r.finishing * e, keeper: r.keeper, pace: r.pace * e };
  }

  advance(dMin: number) {
    if (this.finished) return;
    this.acc += dMin;
    let guard = 0;
    while (this.acc >= BEAT && !this.finished && guard++ < 50) {
      this.acc -= BEAT;
      this.minute += BEAT;
      if (!this.halfDone && this.minute >= 45) { this.halfDone = true; this.push(45, 'half', null, commentary.half()); }
      if (this.minute >= this.fullTime) { this.minute = this.fullTime; this.finish(); break; }
      this.resolveBeat();
    }
  }

  private ratePlayer(ps: PlayerMatch, result: 'win' | 'draw' | 'loss' | 'live'): number {
    let r = 6.0 + ps.goals * 1.1 + ps.assists * 0.7;
    if (ps.pos === 'GK') r += ps.saves * 0.22 - ps.conceded * 0.3;
    else r += ps.tackles * 0.06;
    r -= ps.yellow * 0.3 + (ps.red ? 1.5 : 0);
    if (result === 'win') r += 0.4; else if (result === 'loss') r -= 0.25;
    return Math.round(clamp(r, 4, 10) * 10) / 10;
  }

  /** Notas provisórias durante a partida (sem bônus de resultado). */
  ratingsNow(side: Side): PlayerMatch[] {
    return Object.values(this.pstats[side])
      .map((ps) => ({ ...ps, rating: this.ratePlayer(ps, 'live') }))
      .sort((a, b) => b.rating - a.rating);
  }

  /** Inicia a prorrogação (mais 30'), usada no mata-mata jogável. */
  beginExtraTime() {
    if (this.fullTime >= 120) return;
    this.fullTime = 120;
    this.finished = false;
    this.push(90, 'info', null, 'Prorrogação! Mais 30 minutos.');
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    for (const side of ['home', 'away'] as Side[]) {
      const result = this.goals[side] > this.goals[this.other(side)] ? 'win' : this.goals[side] < this.goals[this.other(side)] ? 'loss' : 'draw';
      for (const ps of Object.values(this.pstats[side])) ps.rating = this.ratePlayer(ps, result);
    }
    const { home, away } = this.setup;
    this.push(this.fullTime, 'fulltime', null, commentary.fulltime(home.team.name, this.goals.home, this.goals.away, away.team.name));
  }

  private resolveBeat() {
    const A = this.possession;
    const D: Side = this.other(A);

    this.setup.away.tactics = reactTactics(this.aiBase, this.goals.away - this.goals.home, this.minute);

    const mA = tacticMods(this.setup[A].tactics);
    const mD = tacticMods(this.setup[D].tactics);

    this.possCount[A] += BEAT;
    this.accrueFatigue(A, mA.fatigue);
    this.accrueFatigue(D, mD.fatigue);
    this.maybeFoul(D, mD);
    this.maybeInjury(A);
    this.maybeInjury(D);

    const eA = this.eff(A);
    const eD = this.eff(D);
    const dir = A === 'home' ? 1 : -1;
    const adv = A === 'home' ? this.ball.y / 100 : (100 - this.ball.y) / 100;

    const controlA = eA.midfield * mA.possession;
    const controlD = eD.midfield * mD.possession;
    const ratio = controlD / (controlA + controlD);
    let pTurn = 0.19 + (ratio - 0.5) * 0.52 + (mD.pressWin - 1) * 0.26 * adv;
    pTurn -= (this.onPitch[A].length - this.onPitch[D].length) * 0.025; // um a menos perde mais bola
    pTurn = clamp(pTurn, 0.07, 0.55);

    if (Math.random() < pTurn) {
      this.possession = D;
      this.momentum = clamp(this.momentum + (D === 'home' ? 0.3 : -0.3), -1, 1);
      this.counterFlag = adv > 0.45 && mD.counter > 1.05 ? D : null;
      this.ball.y = clamp(this.ball.y - dir * rnd(8, 20), 6, 94);
      // crédito de desarme a um defensor de D
      const def = this.pickDefender(D);
      const dps = this.pstats[D][def.no]; if (dps) dps.tackles++;
      return;
    }

    this.momentum = clamp(this.momentum + (A === 'home' ? 0.12 : -0.12), -1, 1);
    const counter = this.counterFlag === A;
    const step = (4 + eA.midfield * 0.05) * mA.advance * (counter ? 1.5 : 1) * rnd(0.6, 1.35);
    this.ball.y = clamp(this.ball.y + dir * step, 4, 96);

    const inFinalThird = A === 'home' ? this.ball.y > 74 : this.ball.y < 26;
    if (!inFinalThird) return;

    const attackPower = (eA.attack / 100) * mA.chanceFor * (counter ? 1.3 : 1);
    const defPower = (eD.defense / 100) * mD.chanceAgainst;
    const pChance = clamp(0.21 * Math.sqrt(attackPower / defPower), 0.04, 0.46);

    if (Math.random() < pChance) {
      this.takeChance(A, D, mA, counter);
    } else if (Math.random() < 0.1) {
      this.stats[A].corners++;
      this.push(this.minute, 'corner', A, commentary.corner(this.setup[A].team.name));
      this.ball.y = A === 'home' ? 90 : 10;
    }
    this.counterFlag = null;
  }

  private takeChance(A: Side, D: Side, mA: ReturnType<typeof tacticMods>, counter: boolean) {
    const shooter = this.pickShooter(A);
    const marker = this.pickDefender(D);
    const keeper = this.onPitch[D].find((o) => o.role === 'GK')?.player;
    this.stats[A].shots++;
    const sps = this.pstats[A][shooter.no]; if (sps) sps.shots++;
    this.push(this.minute, 'chance', A, commentary.chance(this.setup[A].team.name));

    const gkRating = keeper ? keeper.attributes.goalkeeping : 70;
    const xg = clamp(
      0.3
      + (shooter.attributes.shooting - gkRating) / 200
      - (marker.attributes.defending - 70) / 300
      + (counter ? 0.06 : 0)
      + (mA.finishing - 1) * 0.3
      + rnd(-0.08, 0.12),
      0.03, 0.78,
    );

    if (Math.random() < xg) {
      const assist = this.pickAssist(A, shooter);
      this.goals[A]++;
      this.stats[A].onTarget++;
      if (sps) sps.goals++;
      if (assist && this.pstats[A][assist.no]) this.pstats[A][assist.no].assists++;
      if (keeper && this.pstats[D][keeper.no]) this.pstats[D][keeper.no].conceded++;
      this.scorers.push({ side: A, name: shooter.name, minute: Math.round(this.minute), assist: assist?.name });
      this.push(this.minute, 'goal', A, commentary.goal(shooter.name, this.setup[A].team.name));
      this.possession = D;
      this.ball.y = 50;
      this.momentum = A === 'home' ? 0.4 : -0.4;
      return;
    }

    const r = Math.random();
    if (r < 0.55) {
      this.stats[A].onTarget++;
      if (keeper && this.pstats[D][keeper.no]) this.pstats[D][keeper.no].saves++;
      this.push(this.minute, 'save', D, commentary.shotSaved(shooter.name, keeper ? keeper.name : 'o goleiro'));
      this.possession = D;
      this.ball.y = D === 'home' ? 16 : 84;
    } else if (r < 0.85) {
      this.push(this.minute, 'miss', A, commentary.miss(shooter.name));
      this.possession = D;
      this.ball.y = D === 'home' ? 16 : 84;
    } else {
      this.stats[A].corners++;
      this.push(this.minute, 'corner', A, commentary.corner(this.setup[A].team.name));
      this.ball.y = A === 'home' ? 92 : 8;
    }
  }

  // --- cansaço por jogador ---
  private accrueFatigue(side: Side, fatigueMod: number) {
    const base = 0.0042 * fatigueMod;
    for (const o of this.onPitch[side]) {
      const ps = this.pstats[side][o.player.no]; if (!ps) continue;
      const stamF = 62 / Math.max(42, o.player.attributes.stamina);
      const roleF = o.role === 'GK' ? 0.25 : 1;
      ps.fatigue = clamp(ps.fatigue + base * stamF * roleF * rnd(0.6, 1.4), 0, 1);
    }
  }

  // --- faltas e cartões ---
  private maybeFoul(D: Side, mD: ReturnType<typeof tacticMods>) {
    const pFoul = 0.05 * (0.7 + (mD.pressWin - 1) * 1.3);
    if (Math.random() > pFoul) return;
    const fouler = this.pickFouler(D);
    const ps = this.pstats[D][fouler.no]; if (!ps) return;
    ps.fouls++; this.stats[D].fouls++;
    this.push(this.minute, 'foul', D, commentary.foul(fouler.name));
    const sev = Math.random();
    if (ps.yellow >= 1 && sev < 0.16) this.sendOff(D, fouler, true);
    else if (sev < 0.15) { ps.yellow++; this.push(this.minute, 'yellow', D, commentary.yellow(fouler.name)); }
    else if (sev < 0.16) this.sendOff(D, fouler, false);
  }
  private sendOff(side: Side, player: Player, second: boolean) {
    const ps = this.pstats[side][player.no];
    if (ps) { ps.red = true; ps.onPitch = false; if (second) ps.yellow++; }
    this.redCards[side]++;
    this.onPitch[side] = this.onPitch[side].filter((o) => o.player.no !== player.no);
    this.push(this.minute, 'red', side, commentary.red(player.name, second));
  }

  // --- lesões ---
  private maybeInjury(side: Side) {
    if (Math.random() > 0.0028) return;
    const outfield = this.onPitch[side].filter((o) => o.role !== 'GK');
    if (outfield.length <= 7) return;
    const injured = this.weighted(outfield.map((o) => o.player), (p) => 1 + (this.pstats[side][p.no]?.fatigue ?? 0) * 3);
    const slot = this.onPitch[side].find((o) => o.player.no === injured.no);
    if (!slot) return;
    const onIds = new Set(this.onPitch[side].map((o) => o.player.no));
    const bench = this.setup[side].team.players.filter((p) => !onIds.has(p.no));
    if (this.subsUsed[side] < 5 && bench.length) {
      const samePos = bench.filter((p) => p.pos === slot.role).sort((a, b) => b.overall - a.overall);
      const inc = samePos[0] || [...bench].sort((a, b) => b.overall - a.overall)[0];
      slot.player = inc;
      const idx = this.setup[side].starters.findIndex((n) => n === injured.no);
      if (idx >= 0) this.setup[side].starters[idx] = inc.no;
      this.subsUsed[side]++;
      this.pstats[side][inc.no] = this.mkP({ player: inc, role: slot.role, base: slot.base }, side);
      this.pstats[side][injured.no].onPitch = false;
      this.push(this.minute, 'injury', side, commentary.injury(injured.name, inc.name, this.setup[side].team.name));
    } else {
      this.onPitch[side] = this.onPitch[side].filter((o) => o.player.no !== injured.no);
      this.pstats[side][injured.no].onPitch = false;
      this.push(this.minute, 'injury', side, commentary.injuryDown(injured.name, this.setup[side].team.name));
    }
  }

  private weighted<T>(items: T[], w: (t: T) => number): T {
    const ws = items.map(w);
    const total = ws.reduce((s, x) => s + x, 0) || 1;
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  private pickShooter(side: Side): Player {
    const pool = this.onPitch[side].filter((o) => o.role === 'FW' || o.role === 'MF').map((o) => o.player);
    const list = pool.length ? pool : this.onPitch[side].filter((o) => o.role !== 'GK').map((o) => o.player);
    return this.weighted(list.length ? list : this.onPitch[side].map((o) => o.player), (p) => (p.attributes.shooting * 0.6 + p.overall * 0.4) ** 2);
  }
  private pickDefender(side: Side): Player {
    const pool = this.onPitch[side].filter((o) => o.role === 'DF').map((o) => o.player);
    const list = pool.length ? pool : this.onPitch[side].filter((o) => o.role !== 'GK').map((o) => o.player);
    return this.weighted(list.length ? list : this.onPitch[side].map((o) => o.player), (p) => p.attributes.defending ** 2);
  }
  private pickFouler(side: Side): Player {
    const list = this.onPitch[side].filter((o) => o.role !== 'GK').map((o) => o.player);
    return this.weighted(list.length ? list : this.onPitch[side].map((o) => o.player), (p) => p.attributes.physical);
  }
  private pickAssist(side: Side, shooter: Player): Player | null {
    const pool = this.onPitch[side].filter((o) => o.role !== 'GK' && o.player.no !== shooter.no).map((o) => o.player);
    if (!pool.length || Math.random() < 0.25) return null;
    return this.weighted(pool, (p) => (p.attributes.passing + p.attributes.dribbling) ** 2);
  }

  substitute(side: Side, outNo: number, inNo: number): boolean {
    if (this.subsUsed[side] >= 5) return false;
    const slot = this.onPitch[side].find((o) => o.player.no === outNo);
    const inc = this.setup[side].team.players.find((p) => p.no === inNo);
    if (!slot || !inc) return false;
    if (this.onPitch[side].some((o) => o.player.no === inNo)) return false;
    const outName = slot.player.name;
    if (this.pstats[side][outNo]) this.pstats[side][outNo].onPitch = false;
    slot.player = inc;
    const idx = this.setup[side].starters.findIndex((n) => n === outNo);
    if (idx >= 0) this.setup[side].starters[idx] = inNo;
    this.subsUsed[side]++;
    this.pstats[side][inc.no] = this.mkP({ player: inc, role: slot.role, base: slot.base }, side);
    this.push(this.minute, 'sub', side, commentary.sub(outName, inc.name, this.setup[side].team.name));
    return true;
  }

  /** Fichas dos jogadores ordenadas por nota (para a tela de resultado). */
  playersByRating(side: Side): PlayerMatch[] {
    return Object.values(this.pstats[side]).sort((a, b) => b.rating - a.rating);
  }
  possessionPct(): Record<Side, number> {
    const t = this.possCount.home + this.possCount.away || 1;
    return { home: Math.round((this.possCount.home / t) * 100), away: Math.round((this.possCount.away / t) * 100) };
  }
  /** Jogadores em campo (para a disputa de pênaltis). */
  outfield(side: Side): Player[] { return this.onPitch[side].filter((o) => o.role !== 'GK').map((o) => o.player); }
  keeper(side: Side): Player { return (this.onPitch[side].find((o) => o.role === 'GK') || this.onPitch[side][0]).player; }
}
