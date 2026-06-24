import type { Tactics } from '../types';

export interface TacticMods {
  possession: number; // retenção de bola
  advance: number; // velocidade de progressão
  chanceFor: number; // criação de chances a favor
  chanceAgainst: number; // chances cedidas
  finishing: number; // finalização
  pressWin: number; // roubo de bola no campo adversário
  counter: number; // bônus de contra-ataque ao recuperar a bola
  fatigue: number; // taxa de cansaço
}

const BASE: TacticMods = {
  possession: 1, advance: 1, chanceFor: 1, chanceAgainst: 1,
  finishing: 1, pressWin: 1, counter: 1, fatigue: 1,
};

export function tacticMods(t: Tactics): TacticMods {
  const m: TacticMods = { ...BASE };

  switch (t.lineHeight) {
    case 'alta': m.pressWin += 0.07; m.chanceFor += 0.05; m.chanceAgainst += 0.18; m.advance += 0.03; break;
    case 'recuada': m.pressWin -= 0.06; m.chanceAgainst -= 0.16; m.chanceFor -= 0.05; m.counter += 0.06; break;
  }
  switch (t.pressing) {
    case 'alta': m.pressWin += 0.10; m.fatigue += 0.40; m.chanceAgainst += 0.10; break;
    case 'baixa': m.pressWin -= 0.08; m.fatigue -= 0.15; m.chanceAgainst -= 0.05; break;
  }
  switch (t.passing) {
    case 'curto': m.possession += 0.12; m.advance -= 0.07; m.chanceFor += 0.02; break;
    case 'longo': m.possession -= 0.10; m.advance += 0.12; m.counter += 0.06; m.chanceFor -= 0.02; break;
  }
  switch (t.tempo) {
    case 'rapido': m.advance += 0.08; m.chanceFor += 0.06; m.chanceAgainst += 0.06; m.fatigue += 0.30; break;
    case 'lento': m.advance -= 0.07; m.chanceFor -= 0.05; m.chanceAgainst -= 0.05; m.possession += 0.06; m.fatigue -= 0.15; break;
  }
  switch (t.width) {
    case 'aberto': m.chanceFor += 0.06; m.chanceAgainst += 0.03; break;
    case 'estreito': m.possession += 0.04; m.chanceFor -= 0.02; m.chanceAgainst -= 0.04; break;
  }
  switch (t.mentality) {
    case 'ofensivo': m.chanceFor += 0.12; m.chanceAgainst += 0.12; m.advance += 0.05; break;
    case 'defensivo': m.chanceFor -= 0.09; m.chanceAgainst -= 0.12; m.possession += 0.04; m.counter += 0.05; break;
  }
  if (t.counter) { m.counter += 0.14; m.possession -= 0.03; }

  return m;
}

// Rótulos em PT para a UI
export const TACTIC_LABELS = {
  lineHeight: { recuada: 'Recuada', media: 'Média', alta: 'Alta' },
  pressing: { baixa: 'Baixa', media: 'Média', alta: 'Alta' },
  passing: { curto: 'Toques curtos', misto: 'Misto', longo: 'Lançamentos' },
  tempo: { lento: 'Lento', normal: 'Normal', rapido: 'Rápido' },
  width: { estreito: 'Estreito', normal: 'Normal', aberto: 'Aberto' },
  mentality: { defensivo: 'Defensivo', equilibrado: 'Equilibrado', ofensivo: 'Ofensivo' },
} as const;
