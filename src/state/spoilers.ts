import type { Game } from '../data/types';
import { gameKey, isSpoiler } from '../lib/spoiler';
import { useSettings } from './settings';
import { createStore } from './store';

const KEEP = 200;

const store = createStore<{ ids: string[] }>('pota:revealed', { ids: [] });

/** The viewer asked to see this game's score; remembered on the device. */
export function revealGame(g: Pick<Game, 'leagueId' | 'id'>) {
  const key = gameKey(g);
  store.set((s) => ({ ids: [...s.ids.filter((id) => id !== key), key].slice(-KEEP) }));
}

/** Tells for any game whether its score has to stay hidden right now. */
export function useIsHidden(): (g: Game) => boolean {
  const on = useSettings((s) => s.hideScores);
  const ids = store.useStore((s) => s.ids);
  return (g) => on && isSpoiler(g, ids);
}
