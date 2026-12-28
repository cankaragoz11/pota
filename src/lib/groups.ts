import type { StandingGroup, TeamRef } from '../data/types';
import type { TKey } from '../i18n';
import { matches } from './text';

/** "Group A" in the reader's language; conference names stay as they are. */
export function groupLabel(name: string, t: (key: TKey, vars?: Record<string, string | number>) => string): string {
  const letter = /^Group ([A-Z0-9])$/.exec(name)?.[1];
  return letter ? t('groupN', { n: letter }) : name;
}

const teamMatches = (team: TeamRef, q: string) => matches(`${team.name} ${team.short ?? ''}`, q);

export const filterTeams = (teams: TeamRef[], q: string) => (q.trim() ? teams.filter((x) => teamMatches(x, q)) : teams);

/** Tables whose name fits, or that hold a team that does; those teams come back to be marked. */
export function filterGroups(groups: StandingGroup[], q: string): { groups: StandingGroup[]; found: string[] } {
  if (!q.trim()) return { groups, found: [] };
  const found = groups.flatMap((g) => g.rows.filter((r) => teamMatches(r.team, q)).map((r) => r.team.id));
  return { groups: groups.filter((g) => matches(g.name ?? '', q) || g.rows.some((r) => found.includes(r.team.id))), found };
}
