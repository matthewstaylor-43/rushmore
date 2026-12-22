-- Rushmore — Neon (Postgres) schema.
--
-- The app creates these tables automatically on first API use
-- (CREATE TABLE IF NOT EXISTS in lib/db.js) and seeds categories +
-- candidates from lib/data.json ONLY if the candidates table is empty,
-- so manual edits in the Neon console are never overwritten.
-- This file is the reference copy; running it by hand is optional.

create table if not exists categories (
  id    text primary key,          -- e.g. 'christmas-movies'
  name  text not null,             -- e.g. 'Christmas Movies'
  emoji text
);

create table if not exists candidates (
  id          text primary key,    -- slug from lib/data.json
  category_id text not null references categories (id),
  name        text not null,
  subtitle    text,
  aliases     text                 -- JSON array of search aliases
);
create index if not exists candidates_category_idx on candidates (category_id);

-- One ballot per device per category; re-voting replaces the picks.
create table if not exists ballots (
  id          serial primary key,
  category_id text not null references categories (id),
  device_id   text not null,       -- anonymous UUID from localStorage
  created_at  timestamptz not null default now(),
  unique (category_id, device_id)
);

-- The four unordered picks on a ballot (exactly 4, enforced by the API).
create table if not exists ballot_picks (
  ballot_id    integer not null references ballots (id) on delete cascade,
  candidate_id text not null references candidates (id),
  primary key (ballot_id, candidate_id)
);

create table if not exists suggestions (
  id          serial primary key,
  category_id text not null references categories (id),
  text        text not null,
  device_id   text,
  created_at  timestamptz not null default now(),
  status      text not null default 'pending'  -- pending | approved | rejected
);

-- Useful checks in the Neon SQL editor:
--
-- Ballots per category (quiz unlocks at 200):
-- select category_id, count(*) as ballots from ballots group by category_id;
--
-- Current Mount Rushmore (top picks + % of lists) for one category:
-- select c.name, count(p.ballot_id) as picks,
--        round(100.0 * count(p.ballot_id) /
--              (select count(*) from ballots where category_id = 'us-cities'), 1)
--          as pct_of_lists
-- from candidates c
-- left join ballot_picks p on p.candidate_id = c.id
-- where c.category_id = 'us-cities'
-- group by c.name
-- order by picks desc, c.name
-- limit 10;
