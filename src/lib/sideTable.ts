import type { StandingGroup } from '../data/types';

/**
 * The short table beside the scores: the group the featured teams play in (not
 * simply the first one), its top places, and the featured teams even when they
 * stand lower. Nothing while nobody has played yet, or when neither team is in the table.
 */
export function sideTable(groups: StandingGroup[], teamIds: string[], size = 8): StandingGroup | null {
  const isFeatured = (id: string) => teamIds.includes(id);
  const group = groups.length === 1 ? groups[0] : groups.find((g) => g.rows.some((r) => isFeatured(r.team.id)));
  if (!group || !group.rows.some((r) => r.gp > 0)) return null;
  const below = group.rows.slice(size).filter((r) => isFeatured(r.team.id));
  const rows = [...group.rows.slice(0, size - below.length), ...below];
  return { ...group, name: groups.length > 1 ? group.name : undefined, rows };
}
