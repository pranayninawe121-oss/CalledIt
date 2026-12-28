import pg from 'pg';
const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is not set'); process.exit(1); }
// Render's internal URLs and local databases don't use TLS; hosted ones ask for it with sslmode in the URL.
export const pool = new pg.Pool({ connectionString: url, max: 8 });
pool.on('error', e => console.error('db pool:', e.message));
export const q = async (text, args) => (await pool.query(text, args)).rows;
export async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    const r = await fn(async (t, a) => (await c.query(t, a)).rows);
    await c.query('commit');
    return r;
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
export const migrate = () => pool.query(`
create table if not exists players(
  id uuid primary key default gen_random_uuid(), nickname text not null,
  recovery_hash text not null unique, created_at timestamptz not null default now());
create table if not exists sessions(
  token_hash text primary key, player_id uuid not null references players on delete cascade,
  created_at timestamptz not null default now());
create table if not exists groups(
  id uuid primary key default gen_random_uuid(), name text not null, invite_code text not null unique,
  created_at timestamptz not null default now());
create table if not exists members(
  group_id uuid references groups on delete cascade, player_id uuid references players on delete cascade,
  joined_at timestamptz not null default now(), primary key(group_id, player_id));
create table if not exists matches(
  id text primary key, sport text not null, competition text not null, home text not null, away text not null,
  start_at timestamptz not null, status text not null check (status in ('upcoming','live','finished','void')),
  draw_possible boolean not null, winner text check (winner in ('home','away','draw')),
  home_score int, away_score int, margin int, margin_type text,
  detail jsonb not null default '{}', updated_at timestamptz not null default now(), settled_sig text);
create index if not exists matches_time on matches(start_at);
create table if not exists picks(
  player_id uuid references players on delete cascade, match_id text references matches on delete cascade,
  winner text not null check (winner in ('home','away','draw')),
  guess_home int, guess_away int, guess_margin int, guess_margin_type text,
  updated_at timestamptz not null default now(),
  outcome text check (outcome in ('correct','wrong','void')), base int not null default 0, bonus int not null default 0,
  primary key(player_id, match_id));
create index if not exists picks_match on picks(match_id);
create table if not exists puzzle_plays(
  player_id uuid references players on delete cascade, day date, puzzle_id text not null,
  guesses jsonb not null default '[]', solved boolean not null default false, done boolean not null default false,
  points int not null default 0, primary key(player_id, day));
create table if not exists quota(source text, day date, used int not null default 0, primary key(source, day));
create table if not exists source_state(source text primary key, last_ok timestamptz, last_schedule timestamptz);
`);
