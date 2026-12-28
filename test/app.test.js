import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { world, server, cr, fb, h } from './mock.js';
await new Promise(r => server.listen(4555, r));
Object.assign(process.env, { CRICKET_BASE: 'http://127.0.0.1:4555', FOOTBALL_BASE: 'http://127.0.0.1:4555', CRICKET_API_KEY: 'k', API_SPORTS_KEY: 'k', PORT: '4556' });
process.env.DATABASE_URL ||= 'postgres://postgres@127.0.0.1:5433/calledit_test';
const { pool, q } = await import('../src/db.js');
await pool.query('drop schema public cascade; create schema public');
await import('../src/server.js');
const { poll, sources, pollEvery, livePlayLeft, status } = await import('../src/poller.js');
const { parseResult, normalise } = await import('../src/sources/cricket.js');
const { normaliseAF, normaliseFD } = await import('../src/sources/football.js');
const { streakBonuses, settle, score } = await import('../src/scoring.js');
const { puzzles, answers, forDay, localDay } = await import('../src/puzzles.js');
const [cricket, football] = sources, B = 'http://127.0.0.1:4556/api';
class Player { async call(p, body) { const r = await fetch(B + p, { headers: { cookie: this.c || '', 'content-type': 'application/json' }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) }); const s = r.headers.get('set-cookie'); if (s) this.c = s.split(';')[0]; return { s: r.status, j: await r.json() }; } }
const A = new Player(), C = new Player(), wait = ms => new Promise(r => setTimeout(r, ms));
const M = async (id, p = A) => (await p.call('/matches')).j.matches.find(m => m.id === id);
before(async () => { await wait(500); });
after(async () => { server.close(); setTimeout(() => process.exit(), 100); });
let recovery, invite;

test('no live matches: empty list, no invented scores', async () => { const { j } = await A.call('/matches'); assert.equal(j.matches.length, 0); });
test('cricket results are read correctly', () => {
  const a = { name: 'Red', short: 'RED' }, b = { name: 'Blue', short: 'BLU' }, p = t => parseResult(t, a, b);
  assert.deepEqual(p('Red won by 6 wkts'), { status: 'finished', winner: 'home', margin: 6, margin_type: 'wickets' });
  assert.deepEqual(p('Blue won by 23 runs (DLS method)'), { status: 'finished', winner: 'away', margin: 23, margin_type: 'runs' });
  assert.equal(p('Blue won by an innings and 32 runs').margin_type, 'innings');
  assert.equal(p('Match tied (Blue won the Super Over)').winner, 'away');
  assert.equal(p('Match drawn').winner, 'draw'); assert.equal(p('No result').status, 'void'); assert.equal(p('Match abandoned without a ball bowled').status, 'void');
  assert.equal(p('Red win something odd').winner, undefined);
});
test('cricket run rate and target', () => {
  const m = normalise(cr('x', 'Red [RED]', 'Blue [BLU]', h(-2), 'live', 'Blue need 41 runs in 30 balls', '160/7 (20)', '120/4 (15)'));
  assert.equal(m.detail.target, 161); assert.equal(m.detail.runRate, '8.00');
});
test('football uses the 90-minute score', () => {
  const m = normaliseAF(fb(1, 'H', 'A', h(-3), 'PEN', 2, 2, { ft: { home: 1, away: 1 }, pen: { home: 4, away: 3 } })); assert.equal(m.winner, 'draw'); assert.equal(m.home_score, 1);
  const f = normaliseFD({ id: 1, status: 'FINISHED', utcDate: h(-3), homeTeam: { name: 'H' }, awayTeam: { name: 'A' }, score: { duration: 'EXTRA_TIME', fullTime: { home: 2, away: 1 }, regularTime: { home: 1, away: 1 } } }); assert.equal(f.winner, 'draw');
});
test('streak bonus on every third; void does not break it', () => assert.deepEqual(streakBonuses(['correct', 'correct', 'void', 'correct', 'wrong', 'correct', 'correct', 'correct']), [0, 0, 0, 2, 0, 0, 0, 2]));
test('polling slows as calls run out and never overspends in 24 h', () => {
  let left = 92, t = 0, n = 0; while (t < 24 * 3600) { t += pollEvery({ left: Math.max(1, left), playLeft: 24 * 3600 - t, min: 60, watched: true }); left--; n++; }
  assert.ok(n <= 95, `${n} calls`); assert.ok(pollEvery({ left: 92, playLeft: 1e5, min: 60, watched: true }) < 180); assert.ok(pollEvery({ left: 92, playLeft: 600, min: 60, watched: false }) >= 2700);
});
test('puzzles: five clues, unique answers, answer never in its own clues', () => {
  assert.equal(new Set(puzzles.map(p => p.answer)).size, puzzles.length); for (const p of puzzles) { assert.equal(p.clues.length, 5); assert.ok(answers.includes(p.answer)); assert.ok(!p.clues.join(' ').includes(p.answer), p.id); }
  console.log(puzzles.length, 'puzzles');
});
test('join, group, invite and recovery', async () => {
  recovery = (await A.call('/join', { nickname: ' <b>Asha</b> ' })).j.recovery; assert.match(recovery, /^(\w{4}-){3}\w{4}$/);
  invite = (await A.call('/groups', { name: 'Test group' })).j.invite;
  assert.equal((await C.call('/join', { nickname: 'Cem', invite: 'WRONG' })).s, 404); assert.equal((await C.call('/me')).j, null);
  assert.equal((await C.call('/join', { nickname: 'Cem', invite: invite.toLowerCase() })).s, 200);
  const D = new Player(); assert.equal((await D.call('/recover', { code: recovery.toLowerCase() })).s, 200); assert.equal((await D.call('/me')).j.nickname, '<b>Asha</b>');
});
test('live and upcoming matches appear; picks save', async () => {
  world.cricket = [cr('up', 'Red [RED]', 'Blue [BLU]', h(1), 'fixture', 'Match not started'), cr('live', 'Green [GRN]', 'Gold [GLD]', h(-1), 'live', 'Gold opt to bowl', '88/2 (10.0)'), cr('aband', 'Red [RED]', 'Gold [GLD]', h(2), 'fixture')];
  world.football = [fb(1, 'Harbour', 'Hillside', h(0.5), 'NS', null, null), fb(2, 'North', 'South', h(-0.3), '1H', 1, 0, { min: 18, events: [{ time: { elapsed: 12 }, team: { id: 20 }, player: { name: 'T. Player' }, type: 'Goal', detail: 'Normal Goal' }] })];
  for (const s of sources) { await q(`delete from source_state`); }
  await poll(cricket, true);
  // seed football through its schedule path
  for (const x of world.football) { const m = normaliseAF(x); await q(`insert into matches(id,sport,competition,home,away,start_at,status,draw_possible,home_score,away_score,detail) values($1,'football',$2,$3,$4,$5,$6,true,$7,$8,$9)`, [m.id, m.competition, m.home, m.away, m.start_at, m.status, m.home_score, m.away_score, JSON.stringify(m.detail)]); }
  await poll(football, true);
  assert.equal((await M('football:af2')).d.goals[0].text, 'T. Player 12′'); assert.equal((await M('cricket:live')).d.runRate, '8.80');
  assert.equal((await A.call('/picks', { match: 'cricket:up', winner: 'home', gm: 6, gt: 'wickets' })).s, 200);
  assert.equal((await C.call('/picks', { match: 'cricket:up', winner: 'away' })).s, 200);
  assert.equal((await A.call('/picks', { match: 'cricket:aband', winner: 'home' })).s, 200);
  assert.equal((await A.call('/picks', { match: 'football:af1', winner: 'draw', gh: 1, ga: 1 })).s, 200);
  assert.equal((await A.call('/picks', { match: 'football:af1', winner: 'home', gh: 1, ga: 1 })).s, 400);
  assert.equal((await A.call('/picks', { match: 'cricket:up', winner: 'draw' })).s, 400);
});
test('percentages stay hidden until lock', async () => { assert.equal((await M('cricket:up')).split, undefined); });
test('late picks are refused by the server', async () => {
  assert.equal((await A.call('/picks', { match: 'cricket:live', winner: 'home' })).s, 423);
  await q(`update matches set start_at=now()-interval '1 second' where id='cricket:up'`);
  assert.equal((await A.call('/picks', { match: 'cricket:up', winner: 'away' })).s, 423); assert.deepEqual((await M('cricket:up')).split, { home: 1, away: 1 });
});
test('results, abandoned match and draw are scored once, and corrected', async () => {
  world.cricket[0] = cr('up', 'Red [RED]', 'Blue [BLU]', h(-1), 'result', 'Red won by 6 wkts', '150/4 (18)', '149/8 (20)'); world.cricket[2] = cr('aband', 'Red [RED]', 'Gold [GLD]', h(-1), 'result', 'Match abandoned without toss');
  await poll(cricket, true); assert.equal((await M('cricket:up')).pick.points, 8); assert.equal((await M('cricket:up', C)).pick.points, 0); assert.equal((await M('cricket:aband')).pick.outcome, 'void');
  await q('update matches set settled_sig=null'); await Promise.all([settle(), settle(), settle()]); assert.equal((await A.call('/picks')).j.points, 8);
  world.cricket[0].status = 'Blue won by 4 runs'; await poll(cricket, true); assert.equal((await A.call('/picks')).j.points, 0); assert.equal((await C.call('/picks')).j.points, 3);
  await q(`update matches set status='finished', winner='draw', home_score=1, away_score=1 where id='football:af1'`); await settle(); assert.equal((await A.call('/picks')).j.points, 8);
});
test('a finished match leaving the live feed gets its final score and keeps its scorers', async () => {
  world.football = [fb(2, 'North', 'South', h(-0.3), 'FT', 2, 0)]; await poll(football, true);
  const m = await M('football:af2'); assert.equal(m.status, 'finished'); assert.equal(m.hs, 2); assert.equal(m.d.goals.length, 1);
});
test('source down and quota used up are reported, scores kept', async () => {
  world.down = true; await poll(cricket, true); let s = (await status())[0]; assert.equal(s.stale, true); assert.equal(s.error, 'http_503'); assert.ok(await M('cricket:live'));
  world.down = false; world.quota = true; await poll(cricket, true); assert.equal((await status())[0].error, 'quota');
  world.quota = false; await poll(cricket, true); assert.equal((await status())[0].error, null);
  await q(`update quota set used=95 where source='cricketdata'`); const n = world.calls.cricket; await poll(cricket, true); assert.equal(world.calls.cricket, n); assert.equal((await status())[0].error, 'quota');
  world.plan = true; await q(`update matches set status='live' where id='football:af2'`); await poll(football, true); assert.equal((await status())[1].error, 'plan');
});
test('daily team: clues, retries, points, no leaked answer', async () => {
  const day = localDay(), z = forDay(day); let r = (await A.call('/puzzle')).j; assert.equal(r.clues.length, 1); assert.equal(r.answer, null);
  await Promise.all([A.call('/puzzle', { day, skip: true, step: 0 }), A.call('/puzzle', { day, skip: true, step: 0 })]); r = (await A.call('/puzzle')).j; assert.equal(r.clues.length, 2);
  r = (await A.call('/puzzle', { day, team: z.answer, step: 1 })).j; assert.equal(r.points, 4); r = (await A.call('/puzzle', { day, team: z.answer, step: 2 })).j; assert.equal(r.points, 4);
  const id = (await A.call('/me')).j.groups[0].id, b = (await A.call('/leaderboard/' + id)).j.players; assert.equal(b.find(p => p.me).total, 12); assert.equal(b.length, 2);
  assert.equal((await new Player().call('/leaderboard/' + id)).s, 401);
});
test('no key reaches the browser', async () => { assert.ok(!JSON.stringify((await A.call('/status')).j).match(/apikey|"k"/)); });
test('writes must be JSON', async () => { assert.equal((await fetch(B + '/join', { method: 'POST', body: 'x=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).status, 415); });
