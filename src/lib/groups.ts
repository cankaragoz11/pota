import type { StandingGroup, TeamRef } from '../data/types';
import type { TKey } from '../i18n';
import { fold, matches } from './text';

/** "Group A" in the reader's language; conference names stay as they are. */
export function groupLabel(name: string, t: (key: TKey, vars?: Record<string, string | number>) => string): string {
  const letter = /^Group ([A-Z0-9])$/.exec(name)?.[1];
  return letter ? t('groupN', { n: letter }) : name;
}

const teamMatches = (team: TeamRef, q: string) => matches(`${team.name} ${team.short ?? ''} ${team.sourceName ?? ''}`, q);

/** How well a team fits, best first: its name, a whole word of it ("duke"), or only a part ("Dukes"). */
function closeness(team: TeamRef, q: string): number {
  const n = fold(q);
  const names = [team.name, team.short ?? ''].map(fold);
  if (names.includes(n)) return 0;
  return names.some((x) => ` ${x} `.includes(` ${n} `)) ? 1 : 2;
}

export const filterTeams = (teams: TeamRef[], q: string) =>
  q.trim() ? teams.filter((x) => teamMatches(x, q)).sort((a, b) => closeness(a, q) - closeness(b, q)) : teams;

/** Tables whose name fits, or that hold a team that does, closest first; those teams come back to be marked. */
export function filterGroups(groups: StandingGroup[], q: string): { groups: StandingGroup[]; found: string[] } {
  if (!q.trim()) return { groups, found: [] };
  const found = groups.flatMap((g) => g.rows.filter((r) => teamMatches(r.team, q)).map((r) => r.team.id));
  const rank = (g: StandingGroup) =>
    Math.min(matches(g.name ?? '', q) ? 1 : 3, ...g.rows.filter((r) => found.includes(r.team.id)).map((r) => closeness(r.team, q)));
  const shown = groups.map((g) => ({ g, at: rank(g) })).filter((x) => x.at < 3).sort((a, b) => a.at - b.at);
  return { groups: shown.map((x) => x.g), found };
}
