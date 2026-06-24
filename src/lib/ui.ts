import type { Pos } from './types';

/** Cor de fundo para a nota geral (overall). */
export function ovrColor(ovr: number): string {
  if (ovr >= 85) return '#2bd47a';
  if (ovr >= 78) return '#7ed957';
  if (ovr >= 70) return '#ffd24a';
  if (ovr >= 62) return '#ffa14a';
  return '#ff7a7a';
}

export function posColor(pos: Pos): string {
  switch (pos) {
    case 'GK': return '#ffce47';
    case 'DF': return '#4aa3ff';
    case 'MF': return '#2bd47a';
    case 'FW': return '#ff6b6b';
  }
}

export const POS_LABEL: Record<Pos, string> = {
  GK: 'GOL', DF: 'DEF', MF: 'MEI', FW: 'ATA',
};

export const ATTR_LABELS: { key: keyof import('./types').Attributes; label: string }[] = [
  { key: 'pace', label: 'Velocidade' },
  { key: 'shooting', label: 'Chute' },
  { key: 'passing', label: 'Passe' },
  { key: 'dribbling', label: 'Drible' },
  { key: 'defending', label: 'Defesa' },
  { key: 'physical', label: 'Físico' },
  { key: 'stamina', label: 'Fôlego' },
  { key: 'goalkeeping', label: 'Goleiro' },
];

export const STYLE_LABELS: { key: keyof import('./types').Style; label: string }[] = [
  { key: 'workRate', label: 'Intensidade' },
  { key: 'aggression', label: 'Agressividade' },
  { key: 'creativity', label: 'Criatividade' },
  { key: 'directness', label: 'Objetividade' },
  { key: 'discipline', label: 'Disciplina' },
  { key: 'aerial', label: 'Jogo aéreo' },
];
