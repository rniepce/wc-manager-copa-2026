import type { Player } from '../types';

export interface TeamRatings {
  attack: number;
  midfield: number;
  defense: number;
  finishing: number;
  keeper: number;
  pace: number;
}

const mean = (arr: number[], fallback = 60) =>
  arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : fallback;

/** Calcula as notas agregadas do time a partir dos 11 titulares (Player[]). */
export function computeRatings(starters: Player[]): TeamRatings {
  const fw = starters.filter((p) => p.pos === 'FW');
  const mf = starters.filter((p) => p.pos === 'MF');
  const df = starters.filter((p) => p.pos === 'DF');
  const gk = starters.find((p) => p.pos === 'GK');
  const out = starters.filter((p) => p.pos !== 'GK');

  // atacantes "efetivos" = FWs + melhores MFs
  const attackers = [...fw, ...mf].sort((a, b) => b.overall - a.overall).slice(0, 4);
  const a = attackers.length ? attackers : out;

  const attack = mean(
    a.map((p) => p.attributes.shooting * 0.3 + p.attributes.dribbling * 0.3 + p.attributes.passing * 0.2 + p.attributes.pace * 0.2),
  );
  const finishing = mean(
    [...a].sort((x, y) => y.attributes.shooting - x.attributes.shooting).slice(0, 3).map((p) => p.attributes.shooting),
  );
  const midfield = mean(
    (mf.length ? mf : out).map((p) => p.attributes.passing * 0.4 + p.attributes.stamina * 0.2 + p.attributes.dribbling * 0.2 + p.attributes.defending * 0.2),
  );
  const defense = mean(
    (df.length ? df : out).map((p) => p.attributes.defending * 0.5 + p.attributes.physical * 0.3 + p.attributes.pace * 0.2),
  );
  const keeper = gk ? gk.attributes.goalkeeping : 60;
  const pace = mean(a.map((p) => p.attributes.pace));

  return { attack, midfield, defense, finishing, keeper, pace };
}
