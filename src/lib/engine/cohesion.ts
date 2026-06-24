// Entrosamento tático: o quanto as TÁTICAS do técnico combinam com o ESTILO do
// elenco. Faz o time render mais (ou menos) que a soma dos jogadores.
import type { Player, Tactics, Style } from '../types';

export interface DimFit {
  label: string;
  fit: number; // -1 (não combina) .. +1 (combina muito)
}
export interface CohesionReport {
  score: number; // média dos fits ativos (-1..1); 0 = neutro
  dims: DimFit[];
}

const norm = (v: number) => Math.max(-1, Math.min(1, (v - 55) / 20));

export function cohesionReport(players: Player[], t: Tactics): CohesionReport {
  const out = players.filter((p) => p.pos !== 'GK');
  const mf = out.filter((p) => p.pos === 'MF' || p.pos === 'FW');
  const df = out.filter((p) => p.pos === 'DF');

  const sty = (key: keyof Style, pool: Player[] = out) =>
    pool.length ? pool.reduce((s, p) => s + (p.style?.[key] ?? 55), 0) / pool.length : 55;
  const ab = (key: keyof Player['attributes'], pool: Player[] = out) =>
    pool.length ? pool.reduce((s, p) => s + p.attributes[key], 0) / pool.length : 55;

  const dims: DimFit[] = [];
  const push = (label: string, v: number) => dims.push({ label, fit: norm(v) });

  if (t.pressing === 'alta') push('Pressão alta', sty('workRate') * 0.6 + sty('aggression') * 0.4);
  else if (t.pressing === 'baixa') push('Marcação baixa', sty('discipline'));

  if (t.lineHeight === 'alta') push('Linha alta', ab('pace', df) * 0.5 + sty('workRate') * 0.5);
  else if (t.lineHeight === 'recuada') push('Linha recuada', sty('discipline', df) * 0.6 + ab('defending', df) * 0.4);

  if (t.passing === 'curto') push('Toques curtos', sty('creativity', mf) * 0.6 + ab('passing') * 0.4);
  else if (t.passing === 'longo') push('Lançamentos', sty('directness') * 0.6 + sty('aerial') * 0.4);

  if (t.tempo === 'rapido') push('Ritmo rápido', sty('workRate') * 0.5 + sty('directness') * 0.5);
  else if (t.tempo === 'lento') push('Ritmo lento', sty('creativity', mf));

  if (t.width === 'aberto') push('Jogo aberto', sty('aerial') * 0.5 + ab('pace') * 0.5);
  else if (t.width === 'estreito') push('Jogo estreito', sty('creativity', mf));

  if (t.mentality === 'ofensivo') push('Ofensivo', sty('creativity', mf) * 0.5 + sty('directness') * 0.5);
  else if (t.mentality === 'defensivo') push('Defensivo', sty('discipline', df) * 0.6 + ab('defending', df) * 0.4);

  if (t.counter) push('Contra-ataque', sty('directness') * 0.5 + ab('pace') * 0.5);

  const score = dims.length ? dims.reduce((s, d) => s + d.fit, 0) / dims.length : 0;
  return { score, dims };
}

export function cohesion(players: Player[], t: Tactics): number {
  return cohesionReport(players, t).score;
}

/** 0..100 para exibição (50 = neutro). */
export const cohesionPct = (score: number) => Math.round(50 + score * 50);
