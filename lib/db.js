// Server-side only. Never import this from client components:
// DATABASE_URL is a secret and must stay on the server.
import { neon } from "@neondatabase/serverless";
import data from "./data.json";

export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

let readyPromise = null;

// Create tables if needed and seed categories/candidates from
// lib/data.json ONLY when the candidates table is empty, so manual
// edits Matthew makes later in the Neon console are never overwritten.
export function ensureReady(sql) {
  if (!readyPromise) {
    readyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS categories (
          id    text PRIMARY KEY,
          name  text NOT NULL,
          emoji text
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS candidates (
          id          text PRIMARY KEY,
          category_id text NOT NULL REFERENCES categories (id),
          name        text NOT NULL,
          subtitle    text,
          aliases     text
        )`;
      await sql`
        CREATE INDEX IF NOT EXISTS candidates_category_idx
          ON candidates (category_id)`;
      await sql`
        CREATE TABLE IF NOT EXISTS ballots (
          id          serial PRIMARY KEY,
          category_id text NOT NULL REFERENCES categories (id),
          device_id   text NOT NULL,
          created_at  timestamptz NOT NULL DEFAULT now(),
          UNIQUE (category_id, device_id)
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS ballot_picks (
          ballot_id    integer NOT NULL REFERENCES ballots (id) ON DELETE CASCADE,
          candidate_id text NOT NULL REFERENCES candidates (id),
          PRIMARY KEY (ballot_id, candidate_id)
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS suggestions (
          id          serial PRIMARY KEY,
          category_id text NOT NULL REFERENCES categories (id),
          text        text NOT NULL,
          device_id   text,
          created_at  timestamptz NOT NULL DEFAULT now(),
          status      text NOT NULL DEFAULT 'pending'
        )`;

      const [{ count }] = await sql`SELECT count(*)::int AS count FROM candidates`;
      if (count === 0) {
        for (const cat of data.categories) {
          await sql`
            INSERT INTO categories (id, name, emoji)
            VALUES (${cat.id}, ${cat.title}, ${cat.emoji})
            ON CONFLICT (id) DO NOTHING`;
          await sql.query(
            `INSERT INTO candidates (id, category_id, name, subtitle, aliases)
             SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
             ON CONFLICT (id) DO NOTHING`,
            [
              cat.candidates.map((c) => c.id),
              cat.candidates.map(() => cat.id),
              cat.candidates.map((c) => c.name),
              cat.candidates.map((c) => c.subtitle ?? null),
              cat.candidates.map((c) => JSON.stringify(c.aliases ?? [])),
            ]
          );
        }
      }
    })().catch((err) => {
      readyPromise = null; // allow retry on next request
      throw err;
    });
  }
  return readyPromise;
}

export const CATEGORY_IDS = new Set(data.categories.map((c) => c.id));
