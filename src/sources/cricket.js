// CricketData.org: one cricScore call returns fixtures, live matches and results.
import { getJson, SourceError } from './http.js';
const BASE = process.env.CRICKET_BASE || 'https://api.cricapi.com/v1';
const FIRST_CLASS = /^(test|mdm|fc|first)/i;

const team = s => { const m = /^(.*?)\s*\[([^\]]*)\]\s*$/.exec(s || ''); return m ? { name: m[1].trim(), short: m[2].trim() } : { name: (s || '').trim(), short: '' }; };
const innings = s => { // "168/3 (18.2)"
  const m = /(\d+)(?:\/(\d+))?\s*(?:\((\d+)(?:\.(\d))?\))?\s*$/.exec(s || '');
  return m && { runs: +m[1], wkts: m[2] == null ? null : +m[2], balls: m[3] == null ? null : +m[3] * 6 + +(m[4] || 0) };
};
const same = (text, t) => { const x = text.trim().toLowerCase(); return !!x && (x === t.name.toLowerCase() || x === t.short.toLowerCase()); };
const side = (text, h, a) => same(text, h) ? 'home' : same(text, a) ? 'away' : null;

export function parseResult(text, h, a) {
  const t = (text || '').trim();
  if (/no result|abandon|cancel|postpone|called off/i.test(t)) return { status: 'void' };
  let m = /([\w .&'’()-]+?) won (?:the )?super over/i.exec(t);
  if (m) { const w = side(m[1].replace(/^.*\(/, ''), h, a); return w ? { status: 'finished', winner: w } : { status: 'finished' }; }
  m = /^(.+?) won by (an inn(?:ings|s)? and )?(\d+)\s*(run|wkt|wicket)/i.exec(t);
  if (m) {
    const w = side(m[1], h, a);
    if (w) return { status: 'finished', winner: w, margin: +m[3], margin_type: m[2] ? 'innings' : /^run/i.test(m[4]) ? 'runs' : 'wickets' };
  }
  m = /^(.+?) won\b/i.exec(t);
  if (m) { const w = side(m[1], h, a); if (w) return { status: 'finished', winner: w }; }
  if (/drawn|match draw/i.test(t)) return { status: 'finished', winner: 'draw' };
  if (/\btied?\b/i.test(t)) return { status: 'void' };
  return { status: 'finished' }; // over, but no readable result: never guessed, stays unsettled
}

export function normalise(x) {
  const h = team(x.t1), a = team(x.t2);
  if (!x.id || !h.name || !a.name || /^(tbc|tba|tbd)$/i.test(h.name) || /^(tbc|tba|tbd)$/i.test(a.name)) return null;
  const start = new Date(/Z|[+-]\d\d:?\d\d$/.test(x.dateTimeGMT || '') ? x.dateTimeGMT : x.dateTimeGMT + 'Z');
  if (isNaN(start)) return null;
  const long = FIRST_CLASS.test(x.matchType || '');
  const detail = { format: (x.matchType || '').toUpperCase(), homeShort: h.short, awayShort: a.short, homeText: x.t1s || '', awayText: x.t2s || '', note: x.status || '' };
  const r = { id: 'cricket:' + x.id, sport: 'cricket', competition: x.series || 'Cricket', home: h.name, away: a.name, start_at: start.toISOString(), draw_possible: long, detail };
  if (x.ms === 'result') Object.assign(r, parseResult(x.status, h, a));
  else if (x.ms === 'live') r.status = 'live';
  else r.status = /cancel|abandon|postpone/i.test(x.status || '') ? 'void' : 'upcoming';
  const hi = innings(x.t1s), ai = innings(x.t2s);
  r.home_score = hi?.runs ?? null; r.away_score = ai?.runs ?? null;
  if (r.status === 'live' && !long) {
    // Who is batting is only certain with one innings under way, or when the status says "X need ...".
    const need = /^(.+?) (?:need|require)/i.exec(x.status || '');
    const bat = need ? side(need[1], h, a) : hi && !ai ? 'home' : ai && !hi ? 'away' : null;
    const inn = bat === 'home' ? hi : bat === 'away' ? ai : null;
    if (inn?.balls) detail.runRate = (inn.runs * 6 / inn.balls).toFixed(2);
    if (bat) detail.batting = bat;
    if (need && bat && hi && ai && !/dls|d\/l/i.test(x.status)) detail.target = (bat === 'home' ? ai.runs : hi.runs) + 1;
  }
  return r;
}

export const cricket = {
  id: 'cricketdata', sport: 'cricket', label: 'CricketData.org', keyName: 'CRICKET_API_KEY',
  configured: () => !!process.env.CRICKET_API_KEY,
  dailyLimit: +process.env.CRICKET_DAILY_LIMIT || 100, minInterval: 60, delayNote: 'Near-live',
  matchHours: m => m.draw_possible ? 8 : /odi|od|list/i.test(m.detail?.format || '') ? 8.5 : 4,
  async fetch() {
    const { body } = await getJson(`${BASE}/cricScore?apikey=${encodeURIComponent(process.env.CRICKET_API_KEY)}`);
    if (body.status !== 'success' || !Array.isArray(body.data)) throw new SourceError(/limit|hits|block/i.test(body.reason || '') ? 'quota' : 'rejected');
    const now = Date.now();
    const matches = body.data.map(normalise).filter(m => m && (m.status === 'live' || Math.abs(new Date(m.start_at) - now) < (m.status === 'upcoming' ? 48 : 144) * 36e5));
    return { matches, calls: Number(body.info?.credits) || 1, used: body.info?.hitsToday, limit: body.info?.hitsLimit, schedule: true };
  },
};
