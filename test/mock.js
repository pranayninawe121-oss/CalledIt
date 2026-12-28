// Stand-in score sources for tests only. Team names here are fictional; nothing in src/ uses this file.
import http from 'node:http';
export const h = n => new Date(Date.now() + n * 36e5).toISOString();
export const world = { cricket: [], football: [], down: false, quota: false, plan: false, calls: { cricket: 0, football: [] } };
export const cr = (id, t1, t2, start, ms, status = '', t1s = '', t2s = '', matchType = 't20') => ({ id, t1, t2, dateTimeGMT: start.slice(0, 19), ms, status, t1s, t2s, matchType, series: 'Test Trophy' });
export const fb = (id, home, away, start, short, hg, ag, extra = {}) => ({ fixture: { id, date: start, status: { short, long: short, elapsed: extra.min ?? null } }, league: { id: 39, name: 'Test League', country: 'Testland' }, teams: { home: { id: id * 10, name: home }, away: { id: id * 10 + 1, name: away } }, goals: { home: hg, away: ag }, score: { fulltime: extra.ft || { home: hg, away: ag }, penalty: extra.pen || {} }, events: extra.events });
export const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), send = (b, c = 200, hd = {}) => { res.writeHead(c, { 'content-type': 'application/json', ...hd }); res.end(JSON.stringify(b)); };
  if (world.down) return send({}, 503);
  if (u.pathname === '/cricScore') { world.calls.cricket++; return world.quota ? send({ status: 'failure', reason: 'hits limit exceeded' }) : send({ status: 'success', data: world.cricket, info: { hitsToday: world.calls.cricket, hitsLimit: 100, credits: 1 } }); }
  if (u.pathname === '/fixtures') {
    world.calls.football.push(u.search);
    if (world.plan) return send({ errors: { plan: 'Free plans do not have access to this season' }, response: [] });
    const d = u.searchParams.get('date'), live = new Set(['1H', 'HT', '2H', 'ET', 'P']);
    const r = world.football.filter(x => d ? x.fixture.date.slice(0, 10) === d : live.has(x.fixture.status.short)).map(x => d ? { ...x, events: undefined } : x);
    return send({ errors: [], response: r }, 200, { 'x-ratelimit-requests-limit': '100', 'x-ratelimit-requests-remaining': String(100 - world.calls.football.length) });
  }
  send({}, 404);
});
