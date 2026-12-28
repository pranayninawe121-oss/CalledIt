import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { q, tx, migrate } from './db.js';
import { sources, start, status, wake } from './poller.js';
import { forDay, number, localDay, answers, TZ } from './puzzles.js';
import { appGuess } from './guess.js';

const app = express();
app.set('trust proxy', 1); app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' });
  next();
});
app.get('/healthz', (_, res) => res.send('ok'));
app.use(express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), { maxAge: '5m' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // JSON-only writes plus a SameSite cookie keep other sites from acting as a player.
  if (req.method !== 'GET' && !req.is('application/json')) return res.status(415).json({ error: 'JSON only' });
  next();
}, express.json({ limit: '4kb' }));

const wrap = f => (req, res) => Promise.resolve(f(req, res)).catch(e => {
  if (e.http) return res.status(e.http).json({ error: e.message });
  console.error(req.method, req.path, e.message); res.status(500).json({ error: 'Something went wrong on our side. Try again in a moment.' });
});
const fail = (http, msg) => { throw Object.assign(new Error(msg), { http }); };
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = n => Array.from({ length: n }, () => ABC[crypto.randomInt(ABC.length)]).join('');
const clean = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const text = (s, min, max, what) => { const t = String(s ?? '').normalize('NFC').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim(); if ([...t].length < min || [...t].length > max) fail(400, `${what} needs ${min} to ${max} characters.`); return t; };

const hits = new Map();
const limit = (n, mins) => (req, res, next) => {
  const k = req.path + req.ip, now = Date.now(); const a = (hits.get(k) || []).filter(t => now - t < mins * 6e4);
  if (a.length >= n) return res.status(429).json({ error: 'Too many tries. Wait a few minutes.' });
  a.push(now); hits.set(k, a); next();
};
setInterval(() => { for (const [k, a] of hits) if (Date.now() - a.at(-1) > 36e5) hits.delete(k); }, 6e5).unref();

const who = async req => {
  const t = /(?:^|;\s*)ci=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
  return t ? (await q('select p.id, p.nickname from sessions s join players p on p.id=s.player_id where s.token_hash=$1', [hash(t)]))[0] : null;
};
const need = async req => await who(req) || fail(401, 'Pick a nickname first.');
const signIn = async (res, q, id) => {
  const t = crypto.randomBytes(32).toString('base64url');
  await q('insert into sessions values($1,$2)', [hash(t), id]);
  return () => res.cookie('ci', t, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 400 * 864e5 });
};
const myGroups = id => q('select g.id, g.name, g.invite_code from groups g join members m on m.group_id=g.id where m.player_id=$1 order by m.joined_at', [id]);
const joinGroup = async (q, c, id) => {
  const [g] = await q('select id from groups where invite_code=$1', [clean(c)]);
  if (!g) fail(404, 'No group has that invite code. Check it with whoever sent it.');
  await q('insert into members values($1,$2) on conflict do nothing', [g.id, id]); return g.id;
};

app.get('/api/me', wrap(async (req, res) => { const p = await who(req); res.json(p ? { nickname: p.nickname, groups: await myGroups(p.id) } : null); }));
app.post('/api/join', limit(12, 60), wrap(async (req, res) => {
  if (await who(req)) fail(409, 'You already have a nickname on this device.');
  const nick = text(req.body.nickname, 2, 20, 'Your nickname'), rec = code(16);
  const set = await tx(async q => {
    const [p] = await q('insert into players(nickname, recovery_hash) values($1,$2) returning id', [nick, hash(rec)]);
    if (req.body.invite) await joinGroup(q, req.body.invite, p.id);
    return signIn(res, q, p.id);
  });
  set(); res.json({ recovery: rec.match(/.{4}/g).join('-') });
}));
app.post('/api/recover', limit(10, 15), wrap(async (req, res) => {
  const [p] = await q('select id from players where recovery_hash=$1', [hash(clean(req.body.code))]);
  if (!p) fail(404, 'That recovery code doesn’t match a player.');
  (await signIn(res, q, p.id))(); res.json({ ok: true });
}));
app.post('/api/groups', limit(10, 60), wrap(async (req, res) => {
  const p = await need(req), name = text(req.body.name, 2, 30, 'The group name');
  const c = code(8);
  await tx(async q => { const [g] = await q('insert into groups(name, invite_code) values($1,$2) returning id', [name, c]); await q('insert into members values($1,$2)', [g.id, p.id]); });
  res.json({ invite: c });
}));
app.post('/api/groups/join', limit(15, 15), wrap(async (req, res) => { const p = await need(req); res.json({ id: await joinGroup(q, req.body.invite, p.id) }); }));

const locked = m => m.status !== 'upcoming' || new Date(m.start_at) <= new Date();
const view = (m, extra = {}) => ({ id: m.id, sport: m.sport, competition: m.competition, home: m.home, away: m.away, start: m.start_at, status: m.status, draw: m.draw_possible, winner: m.winner, hs: m.home_score, as: m.away_score, margin: m.margin, marginType: m.margin_type, d: m.detail, locked: locked(m), updated: m.updated_at, ...extra });
const pickView = p => p && { winner: p.winner, gh: p.guess_home, ga: p.guess_away, gm: p.guess_margin, gt: p.guess_margin_type, outcome: p.outcome, points: p.base + p.bonus, base: p.base, bonus: p.bonus };

app.get('/api/matches', wrap(async (req, res) => {
  wake();
  const me = await who(req);
  const ms = await q(`select * from matches where status='live' or (status='upcoming' and start_at between now()-interval '8 hours' and now()+interval '30 hours') or (status in ('finished','void') and start_at > now()-interval '30 hours') order by start_at, id`);
  const ids = ms.map(m => m.id);
  const mine = me ? new Map((await q('select * from picks where player_id=$1 and match_id=any($2)', [me.id, ids])).map(p => [p.match_id, p])) : new Map();
  const split = new Map();
  for (const r of await q('select match_id, winner, count(*)::int n from picks where match_id=any($1) group by 1,2', [ms.filter(locked).map(m => m.id)])) split.set(r.match_id, { ...split.get(r.match_id), [r.winner]: r.n });
  const guesses = await appGuess(ms.filter(m => m.status === 'upcoming'));
  res.json({ now: Date.now(), sources: await status(), matches: ms.map(m => view(m, { pick: pickView(mine.get(m.id)), split: split.get(m.id), guess: guesses.get(m.id) })) });
}));

const int = (v, max) => { if (v === '' || v == null) return null; const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > max) fail(400, 'Use a whole number for your exact guess.'); return n; };
app.post('/api/picks', limit(120, 10), wrap(async (req, res) => {
  const me = await need(req), b = req.body;
  const p = await tx(async q => {
    const [m] = await q('select *, start_at <= now() as started from matches where id=$1 for share', [String(b.match)]);
    if (!m) fail(404, 'That match is no longer listed.');
    if (m.started || m.status !== 'upcoming') fail(423, 'Picks are locked. This match has started.');
    if (!['home', 'away', 'draw'].includes(b.winner) || (b.winner === 'draw' && !m.draw_possible)) fail(400, 'Choose a result.');
    let gh = null, ga = null, gm = null, gt = null;
    if (m.sport === 'cricket') {
      gm = int(b.gm, 999); if (gm != null) { gt = b.gt; if (b.winner === 'draw') fail(400, 'A draw has no margin.'); if (!['runs', 'wickets'].includes(gt) || gm < 1 || (gt === 'wickets' && gm > 10)) fail(400, 'A margin is 1 to 10 wickets, or 1 or more runs.'); }
    } else {
      gh = int(b.gh, 99); ga = int(b.ga, 99);
      if ((gh == null) !== (ga == null)) fail(400, 'Fill in both scores, or leave both empty.');
      if (gh != null && (gh > ga ? 'home' : gh < ga ? 'away' : 'draw') !== b.winner) fail(400, 'Your exact score doesn’t match the result you picked.');
    }
    return (await q(`insert into picks(player_id,match_id,winner,guess_home,guess_away,guess_margin,guess_margin_type) values($1,$2,$3,$4,$5,$6,$7)
      on conflict(player_id,match_id) do update set winner=$3,guess_home=$4,guess_away=$5,guess_margin=$6,guess_margin_type=$7,updated_at=now() returning *`, [me.id, m.id, b.winner, gh, ga, gm, gt]))[0];
  });
  res.json(pickView(p));
}));
app.get('/api/picks', wrap(async (req, res) => {
  const me = await need(req);
  const rows = await q(`select m.*, p.winner pw, p.guess_home, p.guess_away, p.guess_margin, p.guess_margin_type, p.outcome, p.base, p.bonus from picks p join matches m on m.id=p.match_id where p.player_id=$1 order by m.start_at desc, m.id desc limit 100`, [me.id]);
  const [t] = await q(`select coalesce(sum(base+bonus),0)::int points, count(*) filter (where outcome='correct')::int correct, count(*) filter (where outcome in ('correct','wrong'))::int settled from picks where player_id=$1`, [me.id]);
  res.json({ ...t, picks: rows.map(r => view(r, { pick: pickView({ ...r, winner: r.pw }) })) });
}));

/* Guess the team */
const puzzleView = (day, play) => {
  const z = forDay(day), g = play?.guesses || [], done = !!play?.done;
  return { day, number: number(day), kind: z.kind, clues: z.clues.slice(0, done ? 5 : g.length + 1), total: 5, guesses: g, used: done ? g.length : g.length + 1, done, solved: !!play?.solved, points: play?.points || 0, answer: done ? z.answer : null, options: answers };
};
app.get('/api/puzzle', wrap(async (req, res) => {
  const me = await who(req), day = localDay();
  res.json(puzzleView(day, me && (await q('select * from puzzle_plays where player_id=$1 and day=$2', [me.id, day]))[0]));
}));
app.post('/api/puzzle', limit(60, 10), wrap(async (req, res) => {
  const me = await need(req), day = localDay(), z = forDay(day);
  if (req.body.day !== day) fail(409, 'A new puzzle has started. Reload to play it.');
  const guess = req.body.skip ? null : String(req.body.team || '');
  if (guess !== null && !answers.includes(guess)) fail(400, 'Choose a team from the list.');
  const play = await tx(async q => {
    await q('insert into puzzle_plays(player_id,day,puzzle_id) values($1,$2,$3) on conflict do nothing', [me.id, day, z.id]);
    const [p] = await q('select * from puzzle_plays where player_id=$1 and day=$2 for update', [me.id, day]);
    if (p.done || (req.body.step != null && req.body.step !== p.guesses.length)) return p;
    if (guess && p.guesses.includes(guess)) fail(400, 'You already tried that team.');
    const solved = guess === z.answer, g = [...p.guesses, guess], done = solved || g.length >= 5;
    return (await q('update puzzle_plays set guesses=$3, solved=$4, done=$5, points=$6 where player_id=$1 and day=$2 returning *', [me.id, day, JSON.stringify(g), solved, done, solved ? 6 - g.length : 0]))[0];
  });
  res.json(puzzleView(day, play));
}));

app.get('/api/leaderboard/:id', wrap(async (req, res) => {
  const me = await need(req);
  if (!/^[0-9a-f-]{36}$/.test(req.params.id)) fail(404, 'Group not found.');
  if (!(await q('select 1 from members where group_id=$1 and player_id=$2', [req.params.id, me.id])).length) fail(404, 'Group not found.');
  const rows = await q(`with wk as (select date_trunc('week', now() at time zone $2) w),
    pts as (select p.player_id, p.base+p.bonus pts, (m.start_at at time zone $2) at, p.outcome from picks p join matches m on m.id=p.match_id where p.outcome is not null
      union all select player_id, points, day::timestamp, null from puzzle_plays where done)
    select pl.id, pl.nickname, coalesce(sum(pts),0)::int total, coalesce(sum(pts) filter (where at >= w),0)::int week,
      count(*) filter (where outcome='correct')::int correct, count(*) filter (where outcome in ('correct','wrong'))::int settled
    from members me join players pl on pl.id=me.player_id cross join wk left join pts on pts.player_id=pl.id where me.group_id=$1 group by pl.id, pl.nickname`, [req.params.id, TZ]);
  res.json({ players: rows.map(({ id, ...r }) => ({ ...r, me: id === me.id })) });
}));
app.get('/api/status', wrap(async (_, res) => res.json(await status())));
app.use('/api', (_, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: 'That request couldn’t be read.' }));

await migrate(); await start();
app.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('listening; sources:', sources.map(s => `${s.label} ${s.configured() ? 'on' : 'no key'}`).join(', ')));
