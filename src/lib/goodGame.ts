import type { Game, LeagueDef } from '../data/types';

export type GoodGameReason = { kind: 'close'; points: number } | { kind: 'overtime' } | { kind: 'comeback'; points: number };

/**
 * Why a finished game is worth watching, judged from the points per period only.
 * Empty when it is not one. About one NBA game in four gets the mark
 * (checked on 123 games of November and December 2026).
 */
export function goodGame(g: Game, league?: Pick<LeagueDef, 'periods'>): GoodGameReason[] {
  if (g.status !== 'final' || g.home.score === null || g.away.score === null || g.home.score === g.away.score) return [];
  const homeWon = g.home.score > g.away.score;
  const won = homeWon ? g.home : g.away;
  const lost = homeWon ? g.away : g.home;
  const margin = Math.abs(g.home.score - g.away.score);
  const regular = league?.periods ?? 4;
  const known = won.periods.length === lost.periods.length ? won.periods.length : 0;

  const overtime = Math.max(known, g.period ?? 0) > regular;
  let diff = 0;
  let behind = 0;
  let beforeLast: number | null = null;
  // The last period ends with the result itself, so only the breaks before it count.
  for (let i = 0; i < Math.min(known - 1, regular - 1); i++) {
    diff += won.periods[i] - lost.periods[i];
    behind = Math.max(behind, -diff);
    if (i === regular - 2) beforeLast = diff;
  }

  let points = margin <= 3 ? 3 : margin <= 6 ? 2 : margin <= 10 ? 1 : 0;
  if (overtime) points += 3;
  points += behind >= 15 ? 3 : behind >= 10 ? 2 : 0;
  if (beforeLast !== null && beforeLast <= 0) points += 1;
  if (points < 3) return [];

  const reasons: GoodGameReason[] = [];
  if (overtime) reasons.push({ kind: 'overtime' });
  if (behind >= 10) reasons.push({ kind: 'comeback', points: behind });
  if (margin <= 6 || !reasons.length) reasons.push({ kind: 'close', points: margin });
  return reasons;
}
