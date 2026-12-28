// National teams come with English country names; this turns them into the reader's language.
import type { Lang, LeagueDef, TeamRef } from './types';

const key = (name: string) => name.replace(/&/g, 'and').replace(/[‘’]/g, "'").toLowerCase();

/** Names the feed may use that the browser's own list spells differently or lacks. */
const OTHER_NAMES: Record<string, string> = {
  turkey: 'TR', 'türkiye': 'TR', 'ivory coast': 'CI', 'dr congo': 'CD', congo: 'CG', 'czech republic': 'CZ',
  'cape verde': 'CV', macedonia: 'MK', usa: 'US', 'virgin islands': 'VI', 'hong kong': 'HK', palestine: 'PS',
};
/** Shorter or different from what the browser would say. */
const TURKISH: Record<string, string> = {
  'united states': 'ABD', usa: 'ABD', 'great britain': 'Büyük Britanya', 'chinese taipei': 'Çin Taipei',
  'ivory coast': 'Fildişi Sahili',
};

let codes: Map<string, string> | undefined;
let turkish: Intl.DisplayNames | undefined;

/** English country name → region code, from the names the browser knows. */
function codeOf(name: string): string | undefined {
  if (!codes) {
    codes = new Map();
    const en = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const a of letters) {
      for (const b of letters) {
        const n = en.of(a + b);
        if (n && !codes.has(key(n))) codes.set(key(n), a + b);
      }
    }
    for (const [n, code] of Object.entries(OTHER_NAMES)) codes.set(n, code);
  }
  return codes.get(key(name));
}

export function countryName(name: string): string {
  const own = TURKISH[key(name)];
  if (own) return own;
  const code = codeOf(name);
  if (!code) return name;
  turkish ??= new Intl.DisplayNames('tr', { type: 'region', fallback: 'none' });
  return turkish.of(code) ?? name;
}

const TEAM_KEYS = new Set(['name', 'short', 'opponent', 'team']);

/** A copy with the country names translated wherever a team is named; everything else is kept as it is. */
function translate(value: unknown, at?: string): unknown {
  if (typeof value === 'string') return at && TEAM_KEYS.has(at) ? countryName(value) : value;
  if (Array.isArray(value)) return value.map((v) => translate(v));
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translate(v, k)]));
  const before = (value as { name?: unknown }).name;
  if (out.name !== before) out.sourceName = before;
  return out;
}

function toTurkish<T>(data: T): T {
  return translate(data) as T;
}

/** For a query's `select`: undefined when the names can stay as the source writes them. */
export function countryNames<T>(league: LeagueDef | undefined, lang: Lang): ((data: T) => T) | undefined {
  return league?.nationalTeams && lang === 'tr' ? toTurkish<T> : undefined;
}

/** Team lists are sorted by name, so they are sorted again in Turkish. */
const turkishTeams = (teams: TeamRef[]) => toTurkish(teams).sort((a, b) => a.name.localeCompare(b.name, 'tr'));

export const teamCountryNames = (league: LeagueDef | undefined, lang: Lang) => (countryNames(league, lang) ? turkishTeams : undefined);
