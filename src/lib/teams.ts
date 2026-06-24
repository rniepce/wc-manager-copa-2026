import raw from './data/teams.json';
import type { Team, TeamsData } from './types';

const data = raw as unknown as TeamsData;

export const TEAMS: Team[] = data.teams;
export const DATA_NOTE = data.note;
export const DATA_SOURCE = data.source;

export function teamById(id: string | null | undefined): Team | undefined {
  if (!id) return undefined;
  return TEAMS.find((t) => t.id === id);
}

/** Seleções agrupadas por grupo (A..L), na ordem. */
export function teamsByGroup(): { group: string; teams: Team[] }[] {
  const groups = new Map<string, Team[]>();
  for (const t of TEAMS) {
    if (!groups.has(t.group)) groups.set(t.group, []);
    groups.get(t.group)!.push(t);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([group, teams]) => ({ group, teams }));
}

/** Lista ordenada por rating (mais fortes primeiro). */
export function teamsByRating(): Team[] {
  return [...TEAMS].sort((a, b) => b.rating - a.rating);
}
