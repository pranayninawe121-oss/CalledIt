import { getJson, SourceError } from './http.js';
const day = off => new Date(Date.now() + off * 864e5).toISOString().slice(0, 10);
const winner = (h, a) => h == null || a == null ? null : h > a ? 'home' : h < a ? 'away' : 'draw';
const n = v => v == null ? null : +v;

/* ---------- API-Football (API-Sports) ---------- */
const AF = process.env.FOOTBALL_BASE || 'https://v3.football.api-sports.io';
const LEAGUES = (process.env.FOOTBALL_LEAGUES || '1,2,3,4,5,6,7,9,15,848,39,40,45,48,61,66,71,78,79,81,88,94,128,135,137,140,143,179,203,253,262,307,323').split(',').map(Number).filter(Boolean);
const AF_LIVE = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'SUSP', 'INT', 'LIVE']);
const AF_DONE = new Set(['FT', 'AET', 'PEN']);
const AF_VOID = new Set(['PST', 'CANC', 'ABD', 'AWD', 'WO']);

export function normaliseAF(x) {
  const s = x.fixture.status.short;
  const status = AF_LIVE.has(s) ? 'live' : AF_DONE.has(s) ? 'finished' : AF_VOID.has(s) ? 'void' : 'upcoming';
  // Predictions are on the score after 90 minutes; extra time only shows in the note.
  const ft = x.score?.fulltime || {};
  const reg = s === 'FT' ? { home: ft.home ?? x.goals.home, away: ft.away ?? x.goals.away } : s === 'AET' || s === 'PEN' ? ft : {};
  const ev = Array.isArray(x.events) ? x.events : null;
  const sideOf = e => e.team?.id === x.teams.home.id ? 'home' : 'away';
  const min = e => `${e.time.elapsed}${e.time.extra ? '+' + e.time.extra : ''}′`;
  const detail = { minute: x.fixture.status.elapsed ?? null, extra: x.fixture.status.extra ?? null, period: s, homeShort: '', awayShort: '' };
  if (ev) {
    detail.goals = ev.filter(e => e.type === 'Goal' && e.detail !== 'Missed Penalty' && e.comments !== 'Penalty Shootout')
      .map(e => ({ side: sideOf(e), text: `${e.player?.name || 'Goal'} ${min(e)}${e.detail === 'Own Goal' ? ' (og)' : e.detail === 'Penalty' ? ' (pen)' : ''}` }));
    detail.reds = ev.filter(e => e.type === 'Card' && /red|second yellow/i.test(e.detail)).map(e => ({ side: sideOf(e), text: `${e.player?.name || 'Red card'} ${min(e)}` }));
  }
  if (s === 'AET') detail.note = `After extra time ${x.goals.home}–${x.goals.away}`;
  if (s === 'PEN') detail.note = `Penalties ${x.score?.penalty?.home}–${x.score?.penalty?.away}`;
  if (status === 'void') detail.note = x.fixture.status.long;
  return {
    id: 'football:af' + x.fixture.id, sport: 'football', competition: x.league.name + (x.league.country && x.league.country !== 'World' ? ` · ${x.league.country}` : ''),
    home: x.teams.home.name, away: x.teams.away.name, start_at: new Date(x.fixture.date).toISOString(), status, draw_possible: true,
    home_score: n(status === 'finished' ? reg.home : x.goals.home), away_score: n(status === 'finished' ? reg.away : x.goals.away),
    winner: status === 'finished' ? winner(reg.home, reg.away) : null, detail,
  };
}

async function af(path) {
  const { body, headers } = await getJson(AF + path, { 'x-apisports-key': process.env.API_SPORTS_KEY });
  const errs = body.errors && Object.entries(body.errors);
  if (errs?.length) {
    const t = JSON.stringify(body.errors);
    throw new SourceError(/request|rateLimit/i.test(t) ? 'quota' : /plan|season|date/i.test(t) ? 'plan' : 'rejected');
  }
  const limit = n(headers.get('x-ratelimit-requests-limit')), left = n(headers.get('x-ratelimit-requests-remaining'));
  return { list: body.response.filter(x => LEAGUES.includes(x.league.id)).map(normaliseAF), limit, used: limit != null && left != null ? limit - left : undefined };
}

const apiFootball = {
  id: 'api-football', sport: 'football', label: 'API-Football', keyName: 'API_SPORTS_KEY',
  configured: () => !!process.env.API_SPORTS_KEY, dailyLimit: +process.env.FOOTBALL_DAILY_LIMIT || 100, minInterval: 60,
  delayNote: 'Live', matchHours: () => 2.1,
  // ctx: open = stored matches that should be under way; scheduleDue; unresolvedYesterday
  async fetch(ctx) {
    const out = []; let calls = 0, last = {}, schedule = false;
    const go = async p => { calls++; ctx.count?.(); last = await af(p); out.push(...last.list); return last.list; };
    if (ctx.scheduleDue) { await go(`/fixtures?date=${day(0)}`); await go(`/fixtures?date=${day(1)}`); schedule = true; }
    else if (ctx.open.length) {
      const live = await go(`/fixtures?live=${LEAGUES.join('-')}`);
      const seen = new Set(live.map(m => m.id));
      // A match that was live and has left the live feed has finished: today's list has its final score.
      if (ctx.open.some(m => m.status === 'live' && !seen.has(m.id))) await go(`/fixtures?date=${day(0)}`);
    }
    if (ctx.unresolvedYesterday) await go(`/fixtures?date=${day(-1)}`);
    return { matches: out, calls, counted: true, used: last.used, limit: last.limit, schedule };
  },
};

/* ---------- football-data.org ---------- */
const FD = process.env.FOOTBALL_DATA_BASE || 'https://api.football-data.org/v4';
export function normaliseFD(x) {
  const status = ['IN_PLAY', 'PAUSED', 'EXTRA_TIME', 'PENALTY_SHOOTOUT', 'LIVE'].includes(x.status) ? 'live' : x.status === 'FINISHED' ? 'finished' : ['POSTPONED', 'CANCELLED', 'SUSPENDED', 'AWARDED'].includes(x.status) ? 'void' : 'upcoming';
  const dur = x.score?.duration;
  const s = dur && dur !== 'REGULAR' ? x.score.regularTime || {} : x.score?.fullTime || {};
  return {
    id: 'football:fd' + x.id, sport: 'football', competition: x.competition?.name || 'Football', home: x.homeTeam?.shortName || x.homeTeam?.name || '', away: x.awayTeam?.shortName || x.awayTeam?.name || '',
    start_at: new Date(x.utcDate).toISOString(), status, draw_possible: true, home_score: n(s.home), away_score: n(s.away),
    winner: status === 'finished' ? winner(s.home, s.away) : null,
    detail: { minute: x.minute ?? null, period: x.status === 'PAUSED' ? 'HT' : '', homeShort: x.homeTeam?.tla || '', awayShort: x.awayTeam?.tla || '', ...(dur === 'EXTRA_TIME' && status === 'finished' ? { note: 'Decided in extra time' } : dur === 'PENALTY_SHOOTOUT' && status === 'finished' ? { note: 'Decided on penalties' } : {}), ...(status === 'void' ? { note: x.status[0] + x.status.slice(1).toLowerCase() } : {}) },
  };
}
const footballData = {
  id: 'football-data', sport: 'football', label: 'football-data.org', keyName: 'FOOTBALL_DATA_KEY',
  configured: () => !!process.env.FOOTBALL_DATA_KEY, dailyLimit: 5000, minInterval: 60,
  delayNote: 'Delayed on the free plan', matchHours: () => 2.1,
  async fetch() {
    const { body } = await getJson(`${FD}/matches?dateFrom=${day(-1)}&dateTo=${day(2)}`, { 'X-Auth-Token': process.env.FOOTBALL_DATA_KEY });
    if (!Array.isArray(body.matches)) throw new SourceError('bad_response');
    return { matches: body.matches.map(normaliseFD).filter(m => m.home && m.away), calls: 1, schedule: true };
  },
};
export const football = !process.env.API_SPORTS_KEY && process.env.FOOTBALL_DATA_KEY ? footballData : apiFootball;
