import { shirt, balls } from './kit.js';
const $ = (s, r = document) => r.querySelector(s), main = $('#main'), dlg = $('#dlg'), hero = $('#hero');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
const NAMES = { cricket: 'Cricket', football: 'Football', basketball: 'Basketball' };
let me = null, data = null, sport = store.get('sport', 'all'), favs = new Set(store.get('favs', [])), old = {}, openExact = null, offline = false, period = 'week', skew = 0, waiting = null;

async function api(url, body) {
  let r;
  try { r = await fetch('/api' + url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); } catch { throw Object.assign(new Error('No connection. Check your internet and try again.'), { net: true }); }
  const j = await r.json().catch(() => ({ error: 'The server sent an unreadable reply.' }));
  if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status });
  return j;
}
let tt; const toast = m => { $('#toast').textContent = m; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 3500); };
const ago = t => { const s = Math.max(0, Math.round((Date.now() + skew - t) / 1000)); return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`; };
const time = d => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const when = d => { const x = new Date(d), n = new Date(Date.now() + skew), t = new Date(n); t.setDate(t.getDate() + 1); return x.toDateString() === n.toDateString() ? time(d) : x.toDateString() === t.toDateString() ? `Tomorrow ${time(d)}` : x.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + time(d); };
const ini = (n, s) => s ? s.slice(0, 3) : n.split(/\s+/).filter(w => /^\p{L}/u.test(w)).map(w => w[0]).join('').slice(0, 3).toUpperCase() || '?';
const star = (key, label) => `<button class="star" data-fav="${esc(key)}" aria-pressed="${favs.has(key)}" aria-label="Star ${esc(label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z"/></svg></button>`;
const tkey = (m, s) => `${m.sport}|${m[s]}`;
const ORDER = m => m.draw ? ['home', 'draw', 'away'] : ['home', 'away'];
const nameOf = (m, w) => w === 'draw' ? 'Draw' : m[w];

function plate(m, s) {
  if (m.sport === 'cricket') { const [, a, b] = /^(.*?)\s*(\([^)]*\))?$/.exec(m.d[s + 'Text'] || ''); return a ? [a, b?.slice(1, -1)] : null; }
  const v = s === 'home' ? m.hs : m.as; return v == null || m.status === 'upcoming' ? null : [String(v)];
}
const kit = (m, s) => shirt(m[s], esc(ini(m[s], m.d[s + 'Short'])));
function flipped(m, s, p) { const id = m.id + s, c = p && old[id] != null && old[id] !== p[0]; if (p) old[id] = p[0]; return c ? ' flip' : ''; }
// Finished matches: two compact rows.
function side(m, s) {
  const p = plate(m, s);
  return `<div class="side ${m.status === 'finished' && m.winner && m.winner !== s && m.winner !== 'draw' ? 'lost' : ''}">${kit(m, s)}<span class="name">${esc(m[s])}</span>${p ? `<span class="plate${flipped(m, s, p)}">${esc(p[0])}${p[1] ? `<small>${esc(p[1])}</small>` : ''}</span>` : '<span></span>'}${star(tkey(m, s), m[s])}</div>`;
}
// Live matches: the two teams face each other on the sport's own surface.
function half(m, s) {
  const p = plate(m, s), other = plate(m, s === 'home' ? 'away' : 'home'), goals = (m.d.goals || []).filter(g => g.side === s), reds = (m.d.reds || []).filter(g => g.side === s);
  return `<div class="half">${star(tkey(m, s), m[s])}${kit(m, s)}<span class="name">${esc(m[s])}</span>${p ? `<span class="score${flipped(m, s, p)}">${esc(p[0])}</span>${p[1] ? `<span class="ov">${esc(p[1])} overs</span>` : ''}` : `<span class="ov">${m.sport === 'cricket' && other ? 'Yet to bat' : 'No score yet'}</span>`}${goals.map(g => `<span class="ev">${esc(g.text)}</span>`).join('')}${reds.map(g => `<span class="ev"><i class="rc"></i>${esc(g.text)}</span>`).join('')}</div>`;
}
function state(m) {
  if (m.status === 'upcoming') return m.locked ? 'Due to start' : when(m.start);
  if (m.status === 'void') return m.d.note && m.sport === 'football' ? m.d.note : 'No result';
  if (m.status === 'finished') return 'Finished';
  if (m.sport === 'football') { const p = m.d.period; return p === 'HT' ? 'Half-time' : p === 'P' ? 'Penalties' : p === 'SUSP' || p === 'INT' ? 'Paused' : m.d.minute != null ? `${m.d.minute}${m.d.extra ? '+' + m.d.extra : ''}′` : 'Live'; }
  return 'Live';
}
function notes(m) {
  const d = m.d, out = [];
  if (m.sport === 'cricket') {
    if (d.note && m.status !== 'upcoming') out.push(esc(d.note));
    const x = [d.target && `Target <b>${+d.target}</b>`, d.runRate && `${d.target ? "run" : "Run"} rate <b>${esc(d.runRate)}</b>`].filter(Boolean); if (x.length) out.push(x.join(', '));
  } else {
    if (m.status !== 'live' && d.goals?.length) out.push(d.goals.map(g => `${esc(ini(m[g.side]))} ${esc(g.text)}`).join(', '));
    if (m.status !== 'live' && d.reds?.length) out.push('Red card: ' + d.reds.map(g => `${esc(ini(m[g.side]))} ${esc(g.text)}`).join(', '));
    if (d.note && m.status === 'finished') out.push(esc(d.note));
  }
  return out.map(x => `<p class="note">${x}</p>`).join('');
}
const exactText = (m, p) => p.gm != null ? `, by ${p.gm} ${p.gm === 1 ? p.gt.slice(0, -1) : p.gt}` : p.gh != null ? `, ${p.gh}–${p.ga}` : '';
function pickPart(m) {
  const p = m.pick;
  if (!m.locked) {
    const exact = m.sport === 'cricket' ? `<span>Winning margin</span><input name="gm" inputmode="numeric" maxlength="3" aria-label="Margin" value="${p?.gm ?? ''}"><select name="gt" aria-label="Runs or wickets"><option value="runs">runs</option><option value="wickets" ${p?.gt === 'wickets' ? 'selected' : ''}>wickets</option></select>`
      : `<span>Score after 90 min</span><input name="gh" inputmode="numeric" maxlength="2" aria-label="${esc(m.home)} goals" value="${p?.gh ?? ''}"><span>–</span><input name="ga" inputmode="numeric" maxlength="2" aria-label="${esc(m.away)} goals" value="${p?.ga ?? ''}">`;
    return `<div class="pick"><div class="opts" role="group" aria-label="Your pick">${ORDER(m).map(w => `<div class="opt ${w}"><button data-pick="${w}" data-m="${esc(m.id)}" aria-pressed="${p?.winner === w}">${w === 'draw' ? '' : kit(m, w)}<span>${esc(nameOf(m, w))}</span></button>${w === 'draw' ? '' : star(tkey(m, w), m[w])}</div>`).join('')}</div>
      ${p && p.winner && !(m.sport === 'cricket' && p.winner === 'draw') ? openExact === m.id ? `<form class="exact" data-exact="${esc(m.id)}">${exact}<button class="btn">Save</button></form>` : `<button class="link small" data-open="${esc(m.id)}">${p.gm != null || p.gh != null ? `Your exact guess${esc(exactText(m, p))}. Change it` : 'Add an exact guess for 5 more points'}</button>` : ''}
      ${m.guess ? `<p class="note"><b>App’s guess: ${m.guess.side ? esc(m[m.guess.side]) : 'too close to call'}</b> (an estimate). ${esc(m.guess.why)}</p>` : ''}</div>`;
  }
  let h = '';
  const n = m.split && ORDER(m).map(w => m.split[w] || 0), sum = n?.reduce((a, b) => a + b, 0);
  if (sum) h += `<div class="split" aria-hidden="true">${n.map(x => `<i style="flex:${x}"></i>`).join('')}</div><p class="small quiet">${ORDER(m).map((w, i) => `${esc(nameOf(m, w))} ${Math.round(n[i] / sum * 100)}%`).join(' · ')} of ${sum} ${sum === 1 ? 'pick' : 'picks'}</p>`;
  if (p) h += `<p class="small">You picked <b>${esc(nameOf(m, p.winner))}${esc(exactText(m, p))}</b>. ${p.outcome === 'correct' ? `<i class="gc"></i><span class="ok">Correct, +${p.points}</span>${p.bonus ? ` including a ${p.bonus}-point streak bonus` : ''}` : p.outcome === 'wrong' ? '<i class="rc"></i><span class="no">Not this time</span>' : p.outcome === 'void' ? 'No result, so no points lost.' : m.status === 'finished' ? 'Waiting for the confirmed result.' : ''}</p>`;
  return h ? `<div class="pick">${h}</div>` : '';
}
const meta = m => `<div class="meta"><span>${balls[m.sport] || ''}<span title="${esc(m.competition)}">${esc(m.competition.replace(' · ', ', '))}${m.d.format ? `, ${esc(m.d.format)}` : ''}</span>${star(`${m.sport}|c|${m.competition}`, m.competition)}</span><b>${esc(state(m))}</b></div>`;
function card(m) {
  const c = `card ${esc(m.sport)}`;
  if (m.status === 'live') { const foot = notes(m) + pickPart(m); return `<article class="${c} live">${meta(m)}<div class="turf">${half(m, 'home')}<div class="mid">${m.sport === 'cricket' ? '' : `<span>${esc(state(m))}</span>`}</div>${half(m, 'away')}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</article>`; }
  if (!m.locked) return `<article class="${c} next">${meta(m)}${pickPart(m)}</article>`;
  return `<article class="${c}">${meta(m)}${side(m, 'home')}${side(m, 'away')}${notes(m)}${pickPart(m)}</article>`;
}

const ERR = { quota: 'Today’s free calls are used up. Scores return after 00:00 UTC.', plan: 'The free plan refused today’s matches.', rejected: 'The score source refused the API key.', unreachable: 'The score source can’t be reached.' };
function feed(srcs) {
  return `<div class="feed">${srcs.filter(s => s.configured).map(s => `<span>${NAMES[s.sport]}: ${s.updatedAt ? 'updated ' + ago(s.updatedAt) : 'no data yet'}${/delay/i.test(s.delay) ? ', scores are delayed' : ''}</span>`).join('')}</div>
  ${offline ? '<p class="warn">You’re offline. These scores may be old.</p>' : ''}
  ${srcs.map(s => !s.configured ? `<p class="warn">${NAMES[s.sport]} isn’t connected yet. It needs a free API key (<b>${s.keyName}</b>).</p>` : s.stale ? `<p class="warn">${NAMES[s.sport]} scores may be behind. ${ERR[s.error] || 'The last update is overdue.'}</p>` : '').join('')}`;
}
function scores() {
  if (!data) return;
  const sports = data.sources.map(s => s.sport); if (sport !== 'all' && !sports.includes(sport)) sport = 'all';
  const ms = data.matches.filter(m => sport === 'all' || m.sport === sport);
  const rank = m => favs.has(tkey(m, 'home')) || favs.has(tkey(m, 'away')) ? 0 : favs.has(`${m.sport}|c|${m.competition}`) ? 1 : 2;
  const sec = (title, list, empty) => { list = list.map((m, i) => [m, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]); return list.length || empty ? `<section class="s-${title.split(' ')[0].toLowerCase()}"><h2>${title} <span>${list.length || ''}</span></h2>${list.length ? `<div class="list">${list.map(card).join('')}</div>` : `<p class="quiet">${empty}</p>`}</section>` : ''; };
  const now = ms.filter(m => m.status === 'live'), up = ms.filter(m => m.status === 'upcoming'), done = ms.filter(m => m.status === 'finished' || m.status === 'void').reverse();
  const any = data.sources.some(s => (sport === 'all' || s.sport === sport) && s.updatedAt), next = up.find(m => !m.locked);
  hero.innerHTML = `<h1>${now.length ? `${now.length} ${now.length === 1 ? 'match' : 'matches'} live now` : next ? `Next up at ${esc(when(next.start))}` : 'Live scores'}</h1><div class="tabs sports" role="group" aria-label="Sport">${['all', ...sports].map(s => `<button data-sport="${s}" aria-pressed="${s === sport}">${s === 'all' ? '' : balls[s] || ''}${s === 'all' ? 'All' : NAMES[s]}</button>`).join('')}</div>`;
  main.innerHTML = `${feed(data.sources.filter(s => sport === 'all' || s.sport === sport))}
    ${any || ms.length ? sec('Live now', now, next ? `Nothing is being played right now. Next: ${esc(next.home)} v ${esc(next.away)}, ${esc(when(next.start))}.` : 'Nothing is being played right now.') + sec('Upcoming', up, 'No matches listed for the next day.') + sec('Finished', done) : ''}`;
}
async function refresh(draw = true) {
  try { data = await api('/matches'); skew = data.now - Date.now(); offline = false; } catch (e) { offline = true; if (!data && route() === 'scores') { main.innerHTML = `<p class="warn">${esc(e.message)}</p><button class="btn" data-reload>Try again</button>`; return; } }
  if (draw && route() === 'scores' && !document.activeElement?.closest?.('.exact') && !dlg.open) { const f = document.activeElement?.dataset, k = f && Object.entries(f).map(([a, v]) => `[data-${a}="${CSS.escape(v)}"]`).join(''); scores(); if (k) $(k)?.focus({ preventScroll: true }); }
}

/* Joining */
function join(after) {
  waiting = after || null;
  dlg.innerHTML = `<h1 id="dlgt">Pick a nickname</h1><p class="quiet" style="margin-top:.4rem">No email or password. Your friends see this name on the leaderboard.</p>
  <form class="stack" data-join><label>Nickname<input name="nickname" maxlength="20" required autocomplete="nickname"></label><label>Group invite code (optional)<input name="invite" maxlength="12" autocapitalize="characters" autocomplete="off" value="${esc(new URLSearchParams(location.search).get('join') || '')}"></label><p class="err" role="alert"></p><div class="row"><button class="btn">Start playing</button><button type="button" class="btn alt" data-close>Not now</button></div></form>
  <button class="link small" data-recover>I already play on another device</button>`; dlg.open || dlg.showModal();
}
function recover() { dlg.innerHTML = `<h1 id="dlgt">Use your recovery code</h1><form class="stack" data-rec><label>Recovery code<input name="code" required autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX"></label><p class="err" role="alert"></p><div class="row"><button class="btn">Continue</button><button type="button" class="btn alt" data-close>Cancel</button></div></form>`; dlg.open || dlg.showModal(); }
const needMe = f => me ? f() : join(f);

/* Pages */
let shown = [];
const byId = id => (route() === 'picks' ? shown : data.matches).find(x => x.id === id), redraw = () => route() === 'picks' ? picks() : route() === 'scores' ? scores() : null;
async function picks() {
  if (!me) return main.innerHTML = signedOut('My picks', 'Predict a match and your results collect here.');
  const p = await api('/picks'); if (route() !== 'picks') return; shown = p.picks;
  title('My picks');
  main.innerHTML = `<div class="totals"><div><b class="big">${p.points}</b><span>points from picks</span></div><div><b class="big">${p.correct}/${p.settled}</b><span>correct</span></div></div><p class="small quiet">3 points for the right result, 5 more for the exact score or margin, and 2 extra for every 3 right in a row. Football picks count the score after 90 minutes.</p>${p.picks.length ? `<h2>Your last picks</h2><div class="list">${p.picks.map(card).join('')}</div>` : '<p style="margin-top:1rem">No picks yet. <a href="#scores">Choose an upcoming match</a>.</p>'}`;
}
const title = (t, s = '') => { hero.innerHTML = `<h1>${t}</h1>${s ? `<p>${s}</p>` : ''}`; };
const signedOut = (t, s) => (title(t), `<p style="margin:1.2rem 0 1rem">${s}</p><button class="btn" data-joinbtn>Pick a nickname</button>`);
let puz;
async function daily(p) {
  puz = p || await api('/puzzle'); if (route() !== 'daily') return;
  const z = puz;
  title('Guess the team', `Puzzle ${z.number}. ${esc(z.kind)}. A new one starts at midnight, Berlin time.`);
  main.innerHTML = `<ol class="clues">${Array.from({ length: 5 }, (_, i) => z.clues[i] ? `<li>${shirt('', 5 - i, ['#ffd21f', '#1539c4'], 0)}<span>${esc(z.clues[i])}</span></li>` : `<li class="off quiet">${shirt('', 5 - i, ['#8fa3cf', '#6f86ba'], 0)}<span>Hidden clue</span></li>`).join('')}</ol>
  ${z.done ? `<div class="panel"><h2>${z.solved ? `${esc(z.answer)}. You got it with ${z.used} ${z.used === 1 ? 'clue' : 'clues'}.` : `It was ${esc(z.answer)}.`}</h2><p>${z.solved ? `+${z.points} ${z.points === 1 ? 'point' : 'points'}` : 'No points today.'}</p><button class="btn" data-share style="margin-top:.9rem">Share result</button></div>`
    : `<form data-guess class="row"><label class="small" style="flex:1 1 14rem">Your guess<select name="team" required><option value="">Choose a team</option>${z.options.filter(o => !z.guesses.includes(o)).map(o => `<option>${esc(o)}</option>`).join('')}</select></label><button class="btn" style="align-self:end">Guess for ${6 - z.used} ${z.used === 5 ? 'point' : 'points'}</button></form><button class="link" data-skip>${z.used < 5 ? 'Show the next clue' : 'Give up and see the answer'}</button>
    ${z.guesses.filter(Boolean).length ? `<p class="small quiet">Not these: ${z.guesses.filter(Boolean).map(esc).join(', ')}</p>` : ''}<p class="err" role="alert"></p>`}`;
}
async function friends() {
  if (!me) return main.innerHTML = signedOut('Friends', 'Join with a nickname, then create a private group or use a friend’s invite code.');
  const boards = await Promise.all(me.groups.map(g => api('/leaderboard/' + g.id))); if (route() !== 'friends') return;
  title('Friends', `Playing as ${esc(me.nickname)}`);
  main.innerHTML = `${me.groups.length ? `<div class="tabs" role="group" aria-label="Period"><button data-period="week" aria-pressed="${period === 'week'}">This week</button><button data-period="total" aria-pressed="${period === 'total'}">All time</button></div>` : ''}
  ${me.groups.map((g, i) => { const r = boards[i].players.sort((a, b) => b[period] - a[period] || a.nickname.localeCompare(b.nickname)); return `<section class="panel"><h2>${esc(g.name)}</h2><table><thead><tr><th>Place</th><th>Player</th><th class="n">Correct</th><th class="n">Points</th></tr></thead><tbody>${r.map(p => `<tr class="${p.me ? 'me' : ''}"><td><span class="pl p${1 + r.filter(x => x[period] > p[period]).length}">${1 + r.filter(x => x[period] > p[period]).length}</span></td><td>${esc(p.nickname)}${p.me ? ' (you)' : ''}</td><td class="n">${p.correct}/${p.settled}</td><td class="n">${p[period]}</td></tr>`).join('')}</tbody></table><p class="small quiet" style="margin:.8rem 0 .5rem">“Correct” is all time. Points include the daily team.</p><div class="row"><span class="code">${esc(g.invite_code)}</span><button class="btn alt" data-invite="${esc(g.invite_code)}" data-gname="${esc(g.name)}">Share invite</button></div></section>`; }).join('')}
  <section class="panel"><h2>${me.groups.length ? 'Another group' : 'Start or join a group'}</h2><form class="stack" data-ginvite><label>Invite code from a friend<input name="invite" maxlength="12" required autocapitalize="characters" autocomplete="off" value="${esc(new URLSearchParams(location.search).get('join') || '')}"></label><p class="err" role="alert"></p><button class="btn">Join group</button></form><form class="stack" data-gnew style="margin-top:1.6rem"><label>Or name a new group<input name="name" maxlength="30" required autocomplete="off"></label><p class="err" role="alert"></p><button class="btn alt">Create group</button></form></section>`;
}
const route = () => ({ picks: 'picks', daily: 'daily', friends: 'friends' })[location.hash.slice(1)] || 'scores';
async function show() {
  const r = route(); document.querySelectorAll('nav a').forEach(a => a.hash === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try { if (r === 'scores') { data ? scores() : await refresh(); } else await ({ picks, daily, friends })[r](); } catch (e) { main.innerHTML = `<p class="warn">${esc(e.message)}</p><button class="btn" data-reload>Try again</button>`; }
}
async function share(text, url) { try { if (navigator.share) return await navigator.share({ text, url }); await navigator.clipboard.writeText(text + (url ? ' ' + url : '')); toast('Copied. Paste it to your friends.'); } catch (e) { if (e.name !== 'AbortError') toast('Couldn’t copy. Select the text and copy it yourself.'); } }
async function savePick(m, body) {
  try { m.pick = await api('/picks', { match: m.id, ...body }); toast(`Saved: ${nameOf(m, m.pick.winner)}${exactText(m, m.pick)}`); return true; } catch (e) { toast(e.message); if (e.status === 423) await refresh(); return false; }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.sport) { sport = d.sport; store.set('sport', sport); scores(); $(`[data-sport=${sport}]`).focus(); }
  else if (d.fav) { favs.has(d.fav) ? favs.delete(d.fav) : favs.add(d.fav); store.set('favs', [...favs]); if (route() === 'scores') scores(); else b.setAttribute('aria-pressed', favs.has(d.fav)); }
  else if (d.pick) { const id = d.m; needMe(async () => { const m = byId(id); if (!m) return; b.disabled = true; const same = m.pick?.winner === d.pick; if (!same && await savePick(m, { winner: d.pick })) openExact = m.id; redraw(); }); }
  else if (d.open) { openExact = d.open; await redraw(); $('.exact input')?.focus(); }
  else if ('joinbtn' in d) join(show); else if ('close' in d) dlg.close(); else if ('recover' in d) recover(); else if ('reload' in d) show();
  else if (d.period) { period = d.period; friends(); }
  else if (d.invite) { share(`Join my group “${d.gname}” on Called It. Invite code: ${d.invite}`, `${location.origin}/?join=${d.invite}#friends`); }
  else if ('skip' in d) needMe(() => guess({ skip: true }));
  else if ('share' in d) share(`Called It, team ${puz.number}: ${puz.solved ? `${puz.used} of 5 clues` : 'missed it'} ${puz.guesses.map((g, i) => puz.solved && i === puz.guesses.length - 1 ? '🟩' : g ? '🟥' : '⬜').join('')}`, location.origin + '/#daily');
});
async function guess(body) { try { daily(await api('/puzzle', { ...body, day: puz.day, step: puz.guesses.length })); } catch (e) { const x = $('.err', main); if (x) x.textContent = e.message; else toast(e.message); } }
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), d = f.dataset, err = $('.err', f), btn = $('.btn', f);
  if (d.exact) { const m = byId(d.exact); btn.disabled = true; const w = m.sport === 'football' && v.gh !== '' && v.ga !== '' ? (+v.gh > +v.ga ? 'home' : +v.gh < +v.ga ? 'away' : 'draw') : m.pick.winner; if (await savePick(m, { winner: w, ...v })) { openExact = null; document.activeElement.blur(); redraw(); } else btn.disabled = false; return; }
  if ('guess' in d) return needMe(() => guess({ team: v.team }));
  btn.disabled = true; if (err) err.textContent = '';
  try {
    if ('join' in d) { const r = await api('/join', v); me = await api('/me'); dlg.innerHTML = `<h1 id="dlgt">Save your recovery code</h1><p style="margin:.5rem 0 .9rem">It’s the only way to get your points back on another device. It won’t be shown again.</p><p class="code">${esc(r.recovery)}</p><div class="row" style="margin-top:1rem"><button class="btn" data-done>I’ve saved it</button><button class="btn alt" data-copy="${esc(r.recovery)}">Copy</button></div>`; }
    else if ('rec' in d) { await api('/recover', v); me = await api('/me'); dlg.close(); await refresh(false); show(); }
    else if ('ginvite' in d) { await api('/groups/join', v); me = await api('/me'); if (location.search) history.replaceState(null, '', '/#friends'); friends(); }
    else if ('gnew' in d) { await api('/groups', v); me = await api('/me'); friends(); }
  } catch (x) { if (err) err.textContent = x.message; btn.disabled = false; }
});
dlg.addEventListener('click', async e => { const d = e.target.dataset; if ('done' in d) { dlg.close(); const f = waiting; waiting = null; await refresh(false); await show(); f && f !== show && f(); } else if (d.copy) { try { await navigator.clipboard.writeText(d.copy); toast('Copied'); } catch { toast('Select the code and copy it.'); } } });
dlg.addEventListener('close', () => { if (me && waiting) { waiting = null; refresh(false).then(show); } });
addEventListener('hashchange', () => { scrollTo(0, 0); show(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 30000);
api('/me').then(x => { me = x; }).catch(() => {}).finally(async () => { await refresh(false); show(); });
