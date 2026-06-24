// Tipos centrais do jogo

export type Pos = 'GK' | 'DF' | 'MF' | 'FW';

export interface Attributes {
  pace: number;
  stamina: number;
  passing: number;
  shooting: number;
  dribbling: number;
  defending: number;
  physical: number;
  goalkeeping: number;
}

/** Atributos de ESTILO — definem o perfil de jogo e o encaixe nas táticas. */
export interface Style {
  workRate: number;   // intensidade/volume de corrida
  aggression: number; // agressividade na marcação
  creativity: number; // criatividade / visão de jogo
  directness: number; // objetividade / jogo direto
  discipline: number; // disciplina tática / posicionamento
  aerial: number;     // jogo aéreo
}

export interface Player {
  no: number;
  pos: Pos;
  name: string;
  club: string;
  caps: number;
  goals: number;
  age: number;
  captain: boolean;
  attributes: Attributes;
  style: Style;
  overall: number;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  flag: string;
  group: string;
  coach: string;
  strength: number;
  rating: number;
  players: Player[];
}

export interface TeamsData {
  source: string;
  note: string;
  generatedAt: string;
  teamCount: number;
  teams: Team[];
}

// ---- Formações ----
export type FormationName = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2' | '3-4-3';

export interface Slot {
  role: Pos;
  /** posição no campo, 0..100 (x = largura, y = profundidade; 0 = próprio gol) */
  x: number;
  y: number;
}

export interface Formation {
  name: FormationName;
  slots: Slot[];
}

// ---- Táticas ----
export type LineHeight = 'recuada' | 'media' | 'alta';
export type Pressing = 'baixa' | 'media' | 'alta';
export type PassingStyle = 'curto' | 'misto' | 'longo';
export type Tempo = 'lento' | 'normal' | 'rapido';
export type Width = 'estreito' | 'normal' | 'aberto';
export type Mentality = 'defensivo' | 'equilibrado' | 'ofensivo';

export interface Tactics {
  formation: FormationName;
  lineHeight: LineHeight;
  pressing: Pressing;
  passing: PassingStyle;
  tempo: Tempo;
  width: Width;
  mentality: Mentality;
  counter: boolean;
}

export const DEFAULT_TACTICS: Tactics = {
  formation: '4-3-3',
  lineHeight: 'media',
  pressing: 'media',
  passing: 'misto',
  tempo: 'normal',
  width: 'normal',
  mentality: 'equilibrado',
  counter: false,
};

/** Escalação: números dos titulares na ordem dos slots da formação. */
export interface Lineup {
  starters: number[];
  bench: number[];
}

// ---- Partida ----
export type Side = 'home' | 'away';
export type EventType =
  | 'kickoff' | 'goal' | 'shot' | 'save' | 'miss' | 'foul' | 'corner'
  | 'tackle' | 'half' | 'sub' | 'fulltime' | 'chance' | 'yellow' | 'red' | 'injury' | 'info';

export interface MatchEvent {
  minute: number;
  type: EventType;
  side: Side | null;
  text: string;
}
