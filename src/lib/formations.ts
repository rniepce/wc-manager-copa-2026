import type { Formation, FormationName } from './types';

// Coordenadas em 0..100 (x = largura, y = profundidade; GK perto do próprio gol = y baixo).
// O renderer espelha por lado. Usado também no editor de escalação.
export const FORMATIONS: Record<FormationName, Formation> = {
  '4-4-2': {
    name: '4-4-2',
    slots: [
      { role: 'GK', x: 50, y: 6 },
      { role: 'DF', x: 18, y: 24 }, { role: 'DF', x: 39, y: 21 }, { role: 'DF', x: 61, y: 21 }, { role: 'DF', x: 82, y: 24 },
      { role: 'MF', x: 16, y: 52 }, { role: 'MF', x: 39, y: 49 }, { role: 'MF', x: 61, y: 49 }, { role: 'MF', x: 84, y: 52 },
      { role: 'FW', x: 38, y: 82 }, { role: 'FW', x: 62, y: 82 },
    ],
  },
  '4-3-3': {
    name: '4-3-3',
    slots: [
      { role: 'GK', x: 50, y: 6 },
      { role: 'DF', x: 18, y: 24 }, { role: 'DF', x: 39, y: 21 }, { role: 'DF', x: 61, y: 21 }, { role: 'DF', x: 82, y: 24 },
      { role: 'MF', x: 30, y: 50 }, { role: 'MF', x: 50, y: 47 }, { role: 'MF', x: 70, y: 50 },
      { role: 'FW', x: 20, y: 80 }, { role: 'FW', x: 50, y: 85 }, { role: 'FW', x: 80, y: 80 },
    ],
  },
  '4-2-3-1': {
    name: '4-2-3-1',
    slots: [
      { role: 'GK', x: 50, y: 6 },
      { role: 'DF', x: 18, y: 24 }, { role: 'DF', x: 39, y: 21 }, { role: 'DF', x: 61, y: 21 }, { role: 'DF', x: 82, y: 24 },
      { role: 'MF', x: 38, y: 42 }, { role: 'MF', x: 62, y: 42 },
      { role: 'MF', x: 22, y: 64 }, { role: 'MF', x: 50, y: 66 }, { role: 'MF', x: 78, y: 64 },
      { role: 'FW', x: 50, y: 86 },
    ],
  },
  '3-5-2': {
    name: '3-5-2',
    slots: [
      { role: 'GK', x: 50, y: 6 },
      { role: 'DF', x: 28, y: 22 }, { role: 'DF', x: 50, y: 20 }, { role: 'DF', x: 72, y: 22 },
      { role: 'MF', x: 11, y: 50 }, { role: 'MF', x: 36, y: 47 }, { role: 'MF', x: 50, y: 45 }, { role: 'MF', x: 64, y: 47 }, { role: 'MF', x: 89, y: 50 },
      { role: 'FW', x: 38, y: 82 }, { role: 'FW', x: 62, y: 82 },
    ],
  },
  '5-3-2': {
    name: '5-3-2',
    slots: [
      { role: 'GK', x: 50, y: 6 },
      { role: 'DF', x: 11, y: 28 }, { role: 'DF', x: 31, y: 22 }, { role: 'DF', x: 50, y: 20 }, { role: 'DF', x: 69, y: 22 }, { role: 'DF', x: 89, y: 28 },
      { role: 'MF', x: 30, y: 52 }, { role: 'MF', x: 50, y: 50 }, { role: 'MF', x: 70, y: 52 },
      { role: 'FW', x: 38, y: 82 }, { role: 'FW', x: 62, y: 82 },
    ],
  },
  '3-4-3': {
    name: '3-4-3',
    slots: [
      { role: 'GK', x: 50, y: 6 },
      { role: 'DF', x: 28, y: 22 }, { role: 'DF', x: 50, y: 20 }, { role: 'DF', x: 72, y: 22 },
      { role: 'MF', x: 15, y: 50 }, { role: 'MF', x: 40, y: 48 }, { role: 'MF', x: 60, y: 48 }, { role: 'MF', x: 85, y: 50 },
      { role: 'FW', x: 22, y: 82 }, { role: 'FW', x: 50, y: 86 }, { role: 'FW', x: 78, y: 82 },
    ],
  },
};

export const FORMATION_NAMES = Object.keys(FORMATIONS) as FormationName[];
