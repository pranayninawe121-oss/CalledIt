import { q } from './db.js';
import { cricket } from './sources/cricket.js';
import { football } from './sources/football.js';
import { settle } from './scoring.js';
import { SourceError } from './sources/http.js';
// To add a sport: write an adapter with the same shape and add it here. Tabs and polling follow.
export const sources = [cricket, football];
const state = new Map(sources.map(s => [s.id, { error: null, lastOk: null, lastSchedule: null, limit: s.dailyLimit, nextAt: 0, interval: null, busy: false }]));
let lastViewer = 0;
export const touch = () => { lastViewer = Date.now(); };
const RESERVE = 0.08, SCHEDULE_H = 4, IDLE = 45 * 60;
const today = () => new Date().toISOString().slice(0, 10);

// Seconds of live play still to come before the daily quota resets (00:00 UTC), overlaps counted once.
export function livePlayLeft(matches, hours, now = Date.now()) {
  const end = new Date(now); end.setUTCHours(24, 0, 0, 0);
  const spans = matches.map(m => { const s = +new Date(m.start_at); return [Math.max(s, now), Math.min(m.status === 'live' ? Math.max(s + hours(m) * 36e5, now + (m.draw_possible && m.sport === 'cricket' ? 8 : 2) * 36e5) : s + hours(m) * 36e5, +end)]; }).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let total = 0, to = 0;
  for (const [a, b] of spans) { total += Math.max(0, b - Math.max(a, to)); to = Math.max(to, b); }
  return total / 1000;
}
export function pollEvery({ left, playLeft, min, watched }) {
  if (left <= 0) return Infinity;
  // Nobody watches all day: spread what is left over at most 4 hours. The gap grows as calls run
  // down, so the quota thins out instead of stopping.
  const spread = Math.max(min, Math.min(playLeft, 4 * 3600) / left);
  return watched ? spread : Math.max(spread, IDLE);
}
// Live, or due to have started. One that never went live stops counting after its normal length.
const isOpenMatch = s => m => m.status === 'live' || (new Date(m.start_at) <= new Date() && Date.now() - new Date(m.start_at) < s.matchHours(m) * 36e5);
const used = async s => (await q('select used from quota where source=$1 and day=$2', [s.id, today()]))[0]?.used ?? 0;
const addUsed = (s, n, exact) => q(`insert into quota values($1,$2,$3) on conflict(source,day) do update set used=${exact ? 'greatest(quota.used, $3)' : 'quota.used+$3'}`, [s.id, today(), n]);

async function save(list) {
  for (const m of list) await q(`insert into matches(id,sport,competition,home,away,start_at,status,draw_possible,winner,home_score,away_score,margin,margin_type,detail)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    on conflict(id) do update set competition=$3,home=$4,away=$5,start_at=$6,status=$7,draw_possible=$8,winner=$9,home_score=$10,away_score=$11,margin=$12,margin_type=$13,
      detail=case when $14::jsonb ? 'goals' or $2<>'football' then $14::jsonb else jsonb_strip_nulls(jsonb_build_object('goals',matches.detail->'goals','reds',matches.detail->'reds')) || $14::jsonb end, updated_at=now()`,
    [m.id, m.sport, m.competition, m.home, m.away, m.start_at, m.status, m.draw_possible, m.winner ?? null, m.home_score ?? null, m.away_score ?? null, m.margin ?? null, m.margin_type ?? null, JSON.stringify(m.detail)]);
}

export async function poll(s, force = false) {
  const st = state.get(s.id);
  if (!s.configured() || st.busy || (!force && Date.now() < st.nextAt)) return;
  st.busy = true;
  try {
    const rows = await q(`select id,sport,status,start_at,draw_possible,detail from matches where sport=$1 and start_at > now()-interval '6 days' and start_at < now()+interval '1 day' and status in ('upcoming','live')`, [s.sport]);
    const open = rows.filter(isOpenMatch(s));
    const midnight = new Date(); midnight.setUTCHours(0, 0, 0, 0);
    const scheduleDue = !st.lastSchedule || Date.now() - st.lastSchedule > SCHEDULE_H * 36e5 || new Date(st.lastSchedule) < midnight;
    const ours = await used(s);
    const left = Math.floor(st.limit * (1 - RESERVE)) - ours;
    if (left <= 0) { st.error = 'quota'; const r = new Date(midnight); r.setUTCHours(24, 1); st.nextAt = +r; return; }
    const watched = Date.now() - lastViewer < 10 * 60e3;
    if (open.length || scheduleDue || force) {
      let counted = 0;
      try {
        const r = await s.fetch({ open, scheduleDue, count: () => counted++, unresolvedYesterday: scheduleDue && rows.some(m => new Date(m.start_at) < midnight) });
        await addUsed(s, r.calls);
        if (r.used != null) await addUsed(s, +r.used, true);
        if (+r.limit > 0) st.limit = +r.limit;
        await save(r.matches);
        st.lastOk = Date.now(); st.error = null;
        if (r.schedule) st.lastSchedule = Date.now();
        await q('insert into source_state values($1,now(),$2) on conflict(source) do update set last_ok=now(), last_schedule=$2', [s.id, st.lastSchedule && new Date(st.lastSchedule)]);
      } catch (e) {
        if (!(e instanceof SourceError)) { st.nextAt = Date.now() + 60e3; throw e; } // a database fault, not a source fault
        await addUsed(s, Math.max(1, counted));
        st.error = e.code; console.warn(`source ${s.id}: ${e.code}`);
        st.fails = (st.fails || 0) + 1;
        st.nextAt = Date.now() + (e.code === 'quota' || e.code === 'rejected' || e.code === 'plan' ? 60 : Math.min(30, 2 ** st.fails)) * 60e3;
        return;
      }
      st.fails = 0;
      // Nothing reported a result for a week: the pick is void, not lost.
      await q(`update matches set status='void', detail=detail||'{"note":"No result received"}' where sport=$1 and start_at < now()-interval '7 days' and (status in ('upcoming','live') or (status='finished' and winner is null))`, [s.sport]);
      await settle();
    }
    const next = await q(`select id,sport,status,start_at,draw_possible,detail from matches where sport=$1 and start_at > now()-interval '6 days' and start_at < now()+interval '1 day' and status in ('upcoming','live')`, [s.sport]);
    const isOpen = next.some(isOpenMatch(s));
    const every = pollEvery({ left: Math.max(1, Math.floor(st.limit * (1 - RESERVE)) - await used(s)), playLeft: livePlayLeft(next, s.matchHours), min: s.minInterval, watched });
    st.interval = isOpen ? Math.round(every) : null;
    const starts = next.map(m => +new Date(m.start_at)).filter(t => t > Date.now());
    st.nextAt = isOpen ? Date.now() + every * 1000 : Math.min(...starts.map(t => t + 60e3), Date.now() + SCHEDULE_H * 36e5);
    st.watched = watched;
  } finally { st.busy = false; }
}
// A viewer returning after an idle spell gets a fresh fetch if the data is older than the normal pace.
export function wake() {
  const was = Date.now() - lastViewer > 10 * 60e3; touch();
  if (was) for (const s of sources) { const st = state.get(s.id); if (!st.error && st.watched === false && st.interval) st.nextAt = Math.min(st.nextAt, (st.lastOk || 0) + s.minInterval * 1000); }
}
export async function start() {
  for (const r of await q('select * from source_state')) { const st = state.get(r.source); if (st) { st.lastOk = r.last_ok && +r.last_ok; st.lastSchedule = r.last_schedule && +r.last_schedule; } }
  touch();
  const tick = () => sources.forEach(s => poll(s).catch(e => console.error('poll', s.id, e.message)));
  await settle(); tick(); setInterval(tick, 5000).unref();
}
export async function status() {
  return Promise.all(sources.map(async s => {
    const st = state.get(s.id), configured = s.configured();
    const [c] = await q(`select count(*) filter (where status='live')::int live, count(*) filter (where status='upcoming')::int upcoming, count(distinct competition)::int competitions from matches where sport=$1 and start_at between now()-interval '1 day' and now()+interval '2 days'`, [s.sport]);
    const limitMs = Math.max(600, (st.interval || 0) * 2.5) * 1000;
    return { sport: s.sport, source: s.label, keyName: s.keyName, configured, delay: s.delayNote, error: configured ? st.error : null, updatedAt: st.lastOk,
      stale: configured && (!!st.error || (!!st.interval && Date.now() - (st.lastOk || 0) > limitMs)), everySeconds: st.interval, usedToday: configured ? await used(s) : 0, dailyLimit: st.limit, ...c };
  }));
}
