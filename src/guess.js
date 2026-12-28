import { q } from './db.js';
// A form-based lean from results this app has stored. Fewer than 3 per team means no guess.
const NEED = 3;
export function lean(m, h, a) {
  if (h.length < NEED || a.length < NEED) return null;
  const f = r => r.reduce((s, x) => s + x, 0) / r.length, wins = r => r.filter(x => x === 1).length;
  const diff = f(h) - f(a) + (m.sport === 'football' ? 0.08 : 0);
  const why = `${m.home} won ${wins(h)} of their last ${h.length}, ${m.away} ${wins(a)} of ${a.length}.`;
  return { side: Math.abs(diff) < 0.12 ? null : diff > 0 ? 'home' : 'away', why };
}
export async function appGuess(ms) {
  const out = new Map(); if (!ms.length) return out;
  const teams = [...new Set(ms.flatMap(m => [m.home, m.away]))];
  const past = await q(`select sport, home, away, winner, competition, detail->>'format' format from matches where status='finished' and winner is not null and start_at > now()-interval '120 days' and (home=any($1) or away=any($1)) order by start_at desc limit 3000`, [teams]);
  const form = (m, t) => past.filter(x => x.sport === m.sport && (x.home === t || x.away === t) && (m.sport !== 'cricket' || x.format === m.detail.format)).slice(0, 5)
    .map(x => x.winner === 'draw' ? 0.5 : (x.winner === 'home') === (x.home === t) ? 1 : 0);
  for (const m of ms) { const g = lean(m, form(m, m.home), form(m, m.away)); if (g) out.set(m.id, g); }
  return out;
}
