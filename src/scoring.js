import { tx, q } from './db.js';
export const POINTS = { correct: 3, exact: 5, streak: 2, streakEvery: 3 };

// Pure: what one pick earns for one match result.
export function score(pick, m) {
  if (m.status === 'void') return { outcome: 'void', base: 0 };
  if (m.status !== 'finished' || !m.winner) return { outcome: null, base: 0 };
  if (pick.winner !== m.winner) return { outcome: 'wrong', base: 0 };
  const exact = m.sport === 'cricket'
    ? pick.guess_margin != null && pick.guess_margin === m.margin && pick.guess_margin_type === m.margin_type
    : pick.guess_home != null && pick.guess_home === m.home_score && pick.guess_away === m.away_score;
  return { outcome: 'correct', base: POINTS.correct + (exact ? POINTS.exact : 0) };
}
// Pure: streak bonus for picks in match order. Void picks neither break nor extend a run.
export function streakBonuses(outcomes) {
  let run = 0;
  return outcomes.map(o => o === 'correct' ? (++run % POINTS.streakEvery === 0 ? POINTS.streak : 0) : (o === 'wrong' && (run = 0), 0));
}
const sig = m => m.status === 'void' ? 'void' : m.status === 'finished' && m.winner ? [m.winner, m.home_score, m.away_score, m.margin, m.margin_type].join('|') : null;

// Points are always recomputed from the result, never added up, so running this twice or after a
// restart gives the same total, and a corrected result corrects the points.
export async function settle() {
  const rows = await q(`select * from matches where status in ('finished','void') or settled_sig is not null`);
  for (const { id } of rows.filter(m => sig(m) !== m.settled_sig)) await tx(async q => {
    await q('select pg_advisory_xact_lock(7301)');
    const [m] = await q('select * from matches where id=$1 for update', [id]);
    const picks = await q('select * from picks where match_id=$1', [id]);
    for (const p of picks) {
      const s = score(p, m);
      await q('update picks set outcome=$3, base=$4 where player_id=$1 and match_id=$2', [p.player_id, id, s.outcome, s.base]);
    }
    for (const p of picks) {
      const all = await q('select p.match_id, p.outcome, p.bonus from picks p join matches m on m.id=p.match_id where p.player_id=$1 and p.outcome is not null order by m.start_at, m.id', [p.player_id]);
      const b = streakBonuses(all.map(x => x.outcome));
      for (let i = 0; i < all.length; i++) if (all[i].bonus !== b[i]) await q('update picks set bonus=$3 where player_id=$1 and match_id=$2', [p.player_id, all[i].match_id, b[i]]);
      await q('update picks set bonus=0 where player_id=$1 and match_id=$2 and outcome is null', [p.player_id, id]);
    }
    await q('update matches set settled_sig=$2 where id=$1', [id, sig(m)]);
  });
}
