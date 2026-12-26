import type { Game } from '../data/types';

/** Older results are common knowledge: only games of the last week are covered. */
export const SPOILER_DAYS = 7;

export const gameKey = (g: Pick<Game, 'leagueId' | 'id'>) => `${g.leagueId}:${g.id}`;

export function isSpoiler(g: Game, revealed: readonly string[], now = Date.now()): boolean {
  if (g.status !== 'live' && g.status !== 'final') return false;
  if (now - new Date(g.start).getTime() > SPOILER_DAYS * 86_400_000) return false;
  return !revealed.includes(gameKey(g));
}

/** The same game without anything that tells who won, how it stands or whether it went to overtime. */
export function maskGame(g: Game): Game {
  const side = (s: Game['home']): Game['home'] => ({ ...s, score: null, periods: [], winner: undefined, record: undefined });
  return { ...g, home: side(g.home), away: side(g.away), period: g.status === 'final' ? undefined : g.period };
}
