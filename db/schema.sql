-- Rushmore — Neon (Postgres) schema sketch for the next step.
-- Not wired up yet: the prototype stores votes in localStorage.
-- Run this in the Neon SQL editor when connecting the database,
-- then seed categories/candidates from lib/data.json.

create table categories (
  id          text primary key,          -- e.g. 'christmas-movies'
  title       text not null,
  emoji       text,
  featured_on date,                      -- daily featured rotation (optional override)
  created_at  timestamptz not null default now()
);

create table candidates (
  id          text primary key,          -- slug from lib/data.json
  category_id text not null references categories (id),
  name        text not null,
  subtitle    text,
  aliases     text[] not null default '{}',
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index candidates_category_idx on candidates (category_id);

-- One row per ballot; picks are unordered (exactly 4, enforced in app + check).
create table votes (
  id          bigint generated always as identity primary key,
  category_id text not null references categories (id),
  -- Anonymous device id for now; user_id arrives with optional accounts.
  device_id   text not null,
  user_id     text,
  picks       text[] not null check (cardinality(picks) = 4),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (category_id, device_id)        -- one vote per category per device
);
create index votes_category_idx on votes (category_id);

create table suggestions (
  id          bigint generated always as identity primary key,
  category_id text not null references categories (id),
  text        text not null,
  device_id   text,
  status      text not null default 'pending',  -- pending | approved | rejected
  created_at  timestamptz not null default now()
);

-- Quiz unlock check per category (unlocks at 200 votes):
-- select category_id, count(*) as votes from votes group by category_id;
--
-- Current Mount Rushmore (top 4) per category:
-- select category_id, pick, count(*) as votes
-- from votes, unnest(picks) as pick
-- group by category_id, pick
-- order by category_id, votes desc;
