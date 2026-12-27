import { memo } from 'react';
import { Link } from 'react-router';
import { EyeOff, Flame, Play, Star, ThumbsUp } from 'lucide-react';
import type { Game, LeagueDef, Side } from '../../data/types';
import { useI18n } from '../../i18n';
import { usePrefetch } from '../../data/queries';
import { TeamLogo } from '../ui/Media';
import { LiveDot, RollingScore, useFlashOnIncrease } from '../ui/Live';
import { isClutch } from '../../lib/clutch';
import { goodGame } from '../../lib/goodGame';
import { maskGame } from '../../lib/spoiler';
import { useSettings } from '../../state/settings';
import { useIsHidden } from '../../state/spoilers';
import s from './games.module.css';

export function gamePath(g: Pick<Game, 'leagueId' | 'id'>) {
  return `/mac/${g.leagueId}/${encodeURIComponent(g.id)}`;
}

interface Props {
  game: Game;
  league?: LeagueDef;
  favorites?: Set<string>;
  showLeague?: boolean;
  /** Date under the status instead of the league (head-to-head lists span seasons). */
  showDate?: boolean;
  /** A highlights or replay video exists (shown as a small play mark). */
  hasVideo?: boolean;
  compact?: boolean;
}

function GameRowBase({ game, league, favorites, showLeague, showDate, hasVideo, compact }: Props) {
  const i18n = useI18n();
  const hidden = useIsHidden()(game);
  const g = hidden ? maskGame(game) : game;
  const prefetch = usePrefetch();
  const warm = () => prefetch.game(g.leagueId, g.id);
  const live = g.status === 'live';
  const final = g.status === 'final';
  const clutch = isClutch(g, league);
  const showPicks = useSettings((x) => x.showPicks);
  const reasons = !hidden || showPicks ? goodGame(game, league) : [];
  const good = reasons.length > 0;
  // With the score hidden, only that it was good: why would tell too much.
  const goodWhy = hidden ? i18n.t('goodGameLong') : i18n.goodGameWhy(reasons);
  const total = (g.home.score ?? 0) + (g.away.score ?? 0);
  const flash = useFlashOnIncrease(total, live && !hidden);
  const st = i18n.statusShort(g, league);
  const maxPeriods = Math.max(g.home.periods.length, g.away.periods.length);

  // Read out in place of the short status and the score columns, which are hidden from screen readers.
  // The team names stay the visible ones, so "click Efes" works with voice control too.
  const spokenStatus = [
    g.status === 'scheduled' && !g.timeTbd ? i18n.time(g.start) : i18n.statusLong(g, league),
    hidden && i18n.t('scoreHidden'),
    clutch && i18n.t('clutchLong'),
    good && goodWhy,
    hasVideo && i18n.t('videoHighlights'),
    showDate && i18n.dateShortYear(g.start),
    showLeague && !showDate && league?.short,
  ]
    .filter(Boolean)
    .join(', ');

  const teamLine = (side: Side) => {
    const sd = g[side];
    const fav = favorites?.has(`${g.leagueId}:${sd.team.id}`);
    const lost = final && sd.winner === false;
    return (
      <div className={`${s.teamLine} ${lost ? s.lost : ''} ${final && sd.winner ? s.won : ''}`}>
        <TeamLogo team={sd.team} size={compact ? 18 : 20} />
        <span className={s.teamName}>{sd.team.short && sd.team.name.length > 22 ? sd.team.short : sd.team.name}</span>
        {sd.score !== null && <span className="sr-only"> {sd.score}</span>}
        {fav && <Star aria-hidden size={12} className={s.favMark} fill="currentColor" strokeWidth={0} />}
      </div>
    );
  };

  return (
    <Link
      to={gamePath(g)}
      className={`${s.row} ${live ? s.rowLive : ''} ${clutch ? s.rowClutch : ''} ${flash ? s.flash : ''} ${compact ? s.rowCompact : ''}`}
      onPointerEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
    >
      <span className="sr-only">{spokenStatus}, </span>
      <div className={`${s.status} ${live ? s.statusLive : ''}`} aria-hidden>
        {live ? (
          <>
            <span className={s.statusTop}>
              <LiveDot />
              {st.top}
            </span>
            {st.bottom && <span className={s.statusBottom}>{st.bottom}</span>}
            {clutch && (
              <span className={s.clutch}>
                <Flame aria-hidden size={10} strokeWidth={2.5} />
                {i18n.t('clutch')}
              </span>
            )}
          </>
        ) : (
          <>
            <span className={`${s.statusTop} ${g.status === 'scheduled' ? s.statusTime : ''}`}>{st.top}</span>
            {good && (
              <span className={s.good} title={goodWhy}>
                <ThumbsUp aria-hidden size={10} strokeWidth={2.5} />
                {i18n.t('goodGame')}
              </span>
            )}
            {hasVideo && final && (
              <span className={s.statusVideo} title={i18n.t('videoHighlights')} aria-hidden>
                <Play size={9} fill="currentColor" strokeWidth={0} />
              </span>
            )}
            {showDate ? (
              <span className={s.statusLeague}>{i18n.dateShortYear(g.start)}</span>
            ) : (
              showLeague && league && <span className={s.statusLeague}>{league.short}</span>
            )}
          </>
        )}
      </div>
      <div className={s.teams}>
        {teamLine('home')}
        <span className="sr-only">, </span>
        {teamLine('away')}
      </div>
      {maxPeriods > 0 && (
        <div className={s.periods} aria-hidden style={{ gridTemplateColumns: `repeat(${maxPeriods}, minmax(22px, auto))` }}>
          {(['home', 'away'] as Side[]).map((side) =>
            Array.from({ length: maxPeriods }, (_, i) => (
              <span key={`${side}${i}`} className={s.period}>
                {g[side].periods[i] ?? ''}
              </span>
            )),
          )}
        </div>
      )}
      <div className={s.scores} aria-hidden>
        {hidden && <EyeOff size={17} className={s.scoreHidden} />}
        {!hidden && (['home', 'away'] as Side[]).map((side) => (
          <span key={side} className={`${s.score} ${final && g[side].winner ? s.scoreWin : ''} ${final && g[side].winner === false ? s.scoreLost : ''}`}>
            {g[side].score !== null ? <RollingScore value={g[side].score} live={live} /> : ''}
          </span>
        ))}
      </div>
    </Link>
  );
}

export const GameRow = memo(GameRowBase);
