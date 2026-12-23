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

// Create/extend tables and seed bundled groups/categories/candidates.
// Seeding is INSERT ... ON CONFLICT (id) DO NOTHING plus NULL-only
// backfills, so rows Matthew edits in the Neon console are never
// overwritten, while newly bundled categories (e.g. wave 2) appear
// on the first API hit after a deploy. After that, Neon is the
// source of truth: console edits show on the site without redeploy.
export function ensureReady(sql) {
  if (!readyPromise) {
    readyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS categories (
          id    text PRIMARY KEY,
          name  text NOT NULL,
          emoji text
        )`;
      await sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id text`;
      await sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS subtitle text`;
      await sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS status text`;
      await sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS sort_order integer`;
      await sql`
        CREATE TABLE IF NOT EXISTS candidates (
          id          text PRIMARY KEY,
          category_id text NOT NULL REFERENCES categories (id),
          name        text NOT NULL,
          subtitle    text,
          aliases     text
        )`;
      await sql`ALTER TABLE candidates ADD COLUMN IF NOT EXISTS sort_order integer`;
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

      const groups = data.groups ?? [];
      const cats = data.categories ?? [];
      const allCats = [
        ...groups.map((g) => ({
          id: g.id, title: g.title, emoji: null, parentId: null,
          subtitle: g.subtitle ?? null, status: g.status ?? "draft",
          sortOrder: g.sortOrder ?? 0,
        })),
        ...cats.map((c) => ({
          id: c.id, title: c.title, emoji: c.emoji ?? null,
          parentId: c.parentId ?? null, subtitle: c.subtitle ?? null,
          status: c.status ?? "live", sortOrder: c.sortOrder ?? 0,
        })),
      ];
      await sql.query(
        `INSERT INTO categories (id, name, emoji, parent_id, subtitle, status, sort_order)
         SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::int[])
         ON CONFLICT (id) DO NOTHING`,
        [
          allCats.map((c) => c.id),
          allCats.map((c) => c.title),
          allCats.map((c) => c.emoji),
          allCats.map((c) => c.parentId),
          allCats.map((c) => c.subtitle),
          allCats.map((c) => c.status),
          allCats.map((c) => c.sortOrder),
        ]
      );
      // Backfill metadata on pre-v5 rows only where still NULL, so
      // manual Neon edits (non-NULL) are preserved.
      await sql.query(
        `UPDATE categories c SET
           parent_id  = COALESCE(c.parent_id, v.parent_id),
           subtitle   = COALESCE(c.subtitle, v.subtitle),
           status     = COALESCE(c.status, v.status),
           sort_order = COALESCE(c.sort_order, v.sort_order),
           emoji      = COALESCE(c.emoji, v.emoji)
         FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::int[], $6::text[])
           AS v(id, parent_id, subtitle, status, sort_order, emoji)
         WHERE c.id = v.id`,
        [
          allCats.map((c) => c.id),
          allCats.map((c) => c.parentId),
          allCats.map((c) => c.subtitle),
          allCats.map((c) => c.status),
          allCats.map((c) => c.sortOrder),
          allCats.map((c) => c.emoji),
        ]
      );

      for (const cat of cats) {
        await sql.query(
          `INSERT INTO candidates (id, category_id, name, subtitle, aliases, sort_order)
           SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::int[])
           ON CONFLICT (id) DO NOTHING`,
          [
            cat.candidates.map((c) => c.id),
            cat.candidates.map(() => cat.id),
            cat.candidates.map((c) => c.name),
            cat.candidates.map((c) => c.subtitle ?? null),
            cat.candidates.map((c) => JSON.stringify(c.aliases ?? [])),
            cat.candidates.map((c, i) => c.sortOrder ?? i + 1),
          ]
        );
      }
    })().catch((err) => {
      readyPromise = null; // allow retry on next request
      throw err;
    });
  }
  return readyPromise;
}

// A category is playable when it exists in Neon with status 'live'
// (NULL status = legacy pre-v5 row, treated as live). Validation is
// against the database, not a hardcoded list, so categories Matthew
// adds in the Neon console work immediately.
export async function isLiveCategory(sql, categoryId) {
  if (typeof categoryId !== "string" || !categoryId) return false;
  await ensureReady(sql);
  const rows = await sql`
    SELECT id FROM categories
    WHERE id = ${categoryId} AND (status = 'live' OR status IS NULL)`;
  return rows.length > 0;
}

// Bundled ids, kept for reference/fallback checks.
export const CATEGORY_IDS = new Set((data.categories ?? []).map((c) => c.id));
