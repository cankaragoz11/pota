import { describe, expect, it } from 'vitest';
import { parseStandings } from '../src/data/providers/espn';
import type { StandingGroup } from '../src/data/types';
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
