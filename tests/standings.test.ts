import { describe, expect, it } from 'vitest';
import { countryName, countryNames, teamCountryNames } from '../src/data/countries';
import { getLeague } from '../src/data/leagues';
import { gameDaysToTry, parseStandings, parseTeams } from '../src/data/providers/espn';
import type { Game, StandingGroup } from '../src/data/types';
import { matchVideo, type Video } from '../src/data/videos';
import { filterGroups, filterTeams, groupLabel } from '../src/lib/groups';
import { sideTable } from '../src/lib/sideTable';

const stat = (name: string, value: number) => ({ name, value, displayValue: String(value) });

describe('college standings', () => {
  it('reads the whole season, not the conference games listed after it', () => {
    const entry = (id: string, w: number, l: number, seed: number) => ({
      team: { id, displayName: id },
      stats: [
        stat('wins', w), stat('losses', l), stat('winPercent', w / (w + l)), stat('playoffSeed', seed),
        { name: 'Home', summary: '3-0' },
        // Home, road and conference splits come back under the same names.
        stat('wins', 3), stat('losses', 0), stat('winPercent', 1), stat('playoffSeed', 1),
        stat('wins', 0), stat('losses', 0), stat('winPercent', 0), stat('playoffSeed', 0),
      ],
    });
    const [g] = parseStandings({ children: [{ name: 'America East', standings: { entries: [entry('b', 4, 8, 2), entry('a', 8, 6, 1)] } }] });
    expect(g.rows.map((r) => [r.team.id, r.rank, r.w, r.l, r.gp])).toEqual([['a', 1, 8, 6, 14], ['b', 2, 4, 8, 12]]);
    expect(g.rows[0].pct).toBeCloseTo(8 / 14);
  });
});

describe('table beside the scores', () => {
  const group = (name: string, n: number, gp = 10): StandingGroup => ({
    name,
    rows: Array.from({ length: n }, (_, i) => ({ rank: i + 1, team: { id: `${name}${i + 1}`, name: `${name}${i + 1}` }, gp, w: gp - 1, l: 1 })),
  });
  const ids = (g: StandingGroup | null) => g?.rows.map((r) => r.team.id);

  it('shows the group of the featured teams', () => {
    expect(sideTable([group('E', 15), group('W', 15)], ['W3', 'E9'])?.name).toBe('E');
    expect(ids(sideTable([group('E', 15), group('W', 15)], ['W3', 'x']))).toEqual(['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']);
  });

  it('keeps a featured team that stands lower', () => {
    expect(ids(sideTable([group('E', 15), group('W', 15)], ['E11', 'E14']))).toEqual(['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E11', 'E14']);
  });

  it('leaves the name out when there is one table', () => {
    expect(sideTable([group('L', 4)], [])).toMatchObject({ name: undefined });
  });

  it('shows nothing before the first game or for teams outside the table', () => {
    expect(sideTable([group('L', 4, 0)], ['L1'])).toBeNull();
    expect(sideTable([group('E', 4), group('W', 4)], ['x'])).toBeNull();
    expect(sideTable([], ['x'])).toBeNull();
  });
});

describe('finding a team in long tables', () => {
  const team = (id: string, name: string) => ({ id, name });
  const row = (id: string, name: string) => ({ rank: 1, team: team(id, name), gp: 1, w: 1, l: 0 });
  const groups: StandingGroup[] = [
    { name: 'Big Ten Conference', rows: [row('1', 'Illinois Fighting Illini'), row('2', 'Purdue Boilermakers')] },
    { name: 'Ivy League', rows: [row('3', 'Yale Bulldogs')] },
  ];
  const names = (q: string) => filterGroups(groups, q).groups.map((g) => g.name);

  it('keeps the whole table of a team and marks the team', () => {
    expect(filterGroups(groups, 'illinois')).toMatchObject({ found: ['1'], groups: [{ rows: [{}, {}] }] });
    expect(names('YALE')).toEqual(['Ivy League']);
  });

  it('finds a conference by name, everything without text, nothing for nonsense', () => {
    expect(names('big ten')).toEqual(['Big Ten Conference']);
    expect(names('  ')).toHaveLength(2);
    expect(names('zzz')).toEqual([]);
    expect(filterTeams([team('1', 'Duke'), team('2', 'Yale')], 'yal')).toEqual([team('2', 'Yale')]);
  });

  it('translates lettered groups only', () => {
    const t = ((_: string, v?: Record<string, unknown>) => `${v?.n} Grubu`) as Parameters<typeof groupLabel>[1];
    expect(groupLabel('Group B', t)).toBe('B Grubu');
    expect(groupLabel('Ivy League', t)).toBe('Ivy League');
  });
});

describe('closest day with games', () => {
  const calendar = ['2026-12-20', '2026-12-26', '2026-12-27', '2026-12-29', '2027-01-02'];
  it('tries the listed days nearest first, the day before too: its evening games are played here on the next day', () => {
    expect(gameDaysToTry(calendar, '2026-12-28', 1)).toEqual(['2026-12-27', '2026-12-29', '2027-01-02']);
    expect(gameDaysToTry(calendar, '2026-12-28', -1, 2)).toEqual(['2026-12-27', '2026-12-26']);
    expect(gameDaysToTry([], '2026-12-28', 1)).toEqual([]);
  });
});

describe('closest match first', () => {
  const table = (name: string, ...teams: string[]): StandingGroup => ({ name, rows: teams.map((n, i) => ({ rank: i + 1, team: { id: n, name: n }, gp: 1, w: 1, l: 0 })) });
  const groups = [table('Atlantic 10 Conference', 'Davidson Wildcats', 'Duquesne Dukes'), table('Sun Belt', 'James Madison Dukes'), table('ACC', 'Virginia', 'Duke Blue Devils')];

  it('puts the table of the named team above near misses', () => {
    const r = filterGroups(groups, 'duke');
    expect(r.groups.map((g) => g.name)).toEqual(['ACC', 'Atlantic 10 Conference', 'Sun Belt']);
    expect(r.found).toEqual(['Duquesne Dukes', 'James Madison Dukes', 'Duke Blue Devils']);
    expect(filterGroups(groups, 'sun belt').groups.map((g) => g.name)).toEqual(['Sun Belt']);
  });
  it('does the same in the team list', () => {
    expect(filterTeams(groups.flatMap((g) => g.rows.map((x) => x.team)), 'duke')[0].name).toBe('Duke Blue Devils');
  });
});

describe('national teams in Turkish', () => {
  const fiba = getLeague('fiba')!;

  it('translates the names the source sends', () => {
    const names = ['Germany', 'United States', 'Czechia', 'Türkiye', 'South Korea', 'Puerto Rico', 'Ivory Coast', 'Bosnia and Herzegovina'];
    expect(names.map(countryName)).toEqual(['Almanya', 'ABD', 'Çekya', 'Türkiye', 'Güney Kore', 'Porto Riko', 'Fildişi Sahili', 'Bosna-Hersek']);
    expect(countryName('World Selection')).toBe('World Selection');
  });
  it('changes team names only, and only for a Turkish reader', () => {
    const game = { id: '1', home: { team: { id: '9', name: 'Germany', short: 'Germany', abbr: 'GER' }, score: 80 }, city: 'Mali', tags: ['Spain'] };
    expect(countryNames<typeof game>(fiba, 'tr')!(game)).toEqual({ ...game, home: { team: { id: '9', name: 'Almanya', short: 'Almanya', abbr: 'GER', sourceName: 'Germany' }, score: 80 } });
    expect(countryNames(fiba, 'en')).toBeUndefined();
    expect(countryNames(getLeague('nba'), 'tr')).toBeUndefined();
  });
  it('still finds the highlights, whose titles are in English', () => {
    const team = (name: string) => ({ team: { id: name, name, short: name }, score: 80, periods: [] });
    const game = (a: string, b: string): Game => ({ id: '1', leagueId: 'fiba', start: '2026-09-13T18:00:00.000Z', status: 'final', home: team(a), away: team(b) });
    const video = (id: string, title: string): Video => ({ id, title, published: '2026-09-13T21:00:00.000Z', type: 'highlights', channel: 'FIBA' });
    const videos = [video('a', 'Germany 🇩🇪 vs Spain 🇪🇸 | Highlights'), video('b', 'Türkiye 🇹🇷 vs USA 🇺🇸 | Highlights')];
    const tr = countryNames<Game>(fiba, 'tr')!;
    expect(matchVideo(tr(game('Spain', 'Germany')), videos)?.id).toBe('a');
    expect(matchVideo(tr(game('United States', 'Türkiye')), videos)?.id).toBe('b');
    expect(matchVideo(game('Türkiye', 'United States'), videos)?.id).toBe('b');
    expect(matchVideo(tr(game('Türkiye', 'Germany')), videos)).toBeUndefined();
  });
  it('lists a team once when the feed sends it twice', () => {
    const team = (id: string, displayName: string) => ({ team: { id, displayName } });
    const j = { sports: [{ leagues: [{ teams: [team('2', 'Spain'), team('2', 'Spain'), team('1', 'Mali'), team('1', 'Mali')] }] }] };
    expect(parseTeams(j).map((x) => x.name)).toEqual(['Mali', 'Spain']);
  });
  it('sorts the team list again', () => {
    const teams = ['Australia', 'Germany', 'United States'].map((name) => ({ id: name, name }));
    expect(teamCountryNames(fiba, 'tr')!(teams).map((x) => x.name)).toEqual(['ABD', 'Almanya', 'Avustralya']);
    expect(teams[0].name).toBe('Australia');
  });
});
