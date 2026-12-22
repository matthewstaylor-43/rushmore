# 🗿 Rushmore — poll prototype

Pick your Mount Rushmore (top 4) for a category and carve it in stone.
Poll side only for now; the quiz side unlocks per category at 200 votes.

Categories: U.S. Presidents (45), U.S. Cities (133), Christmas Movies (143),
U.S. First Ladies (57). Candidate lists come from the approved CSVs in
`../candidates/` — `lib/data.json` is generated from them, never hand-edited.

**Storage:** votes and suggestions pool in Neon Postgres when
`DATABASE_URL` is set (see below): one ballot per device per category,
re-voting replaces your four, results show each pick's % of lists across
everyone. Without `DATABASE_URL` (local dev/preview) everything falls back
to the browser's `localStorage` and counts are on-this-device only.
No accounts yet; devices are anonymous UUIDs.

## Run locally

```bash
cd ~/workspace/mount-rushmore/app
npm install
npm run dev        # http://localhost:3000
```

Production check:

```bash
npm run build
npm start          # http://localhost:3000
```

If a candidate CSV changes, regenerate the data file:

```bash
npm run build:data   # reads ../candidates/*.csv -> lib/data.json
```

## Deploy (next step)

1. **GitHub:** create a repo (e.g. `rushmore`) and push this `app/` folder
   as the repo root.
2. **Vercel:** team **Foghunter** → Add New Project → import the GitHub repo.
   Framework preset: Next.js (auto-detected). No settings to change.
   Every push to `main` then auto-deploys to a free `*.vercel.app` address.
3. **Neon:** project `rushmore` already exists, and the code is wired.
   The only step left is the connection string:
   - In Neon → project `rushmore` → Connect, copy the connection string.
   - In Vercel → Project → Settings → Environment Variables, add
     `DATABASE_URL` with that value, then redeploy. **The value goes in
     Vercel's env vars only — never in code, never in chat.**
   - Tables are created automatically on first API use, and
     categories/candidates seed from `lib/data.json` only if the
     candidates table is empty, so manual Neon-console edits are safe.
   - API routes: `POST /api/vote`, `GET /api/results?categoryId=...`,
     `POST /api/suggest`. Without `DATABASE_URL` they return
     `{ pooled: false }` and the client uses localStorage.

## Layout

- `app/page.js` — the whole UI (daily poll, browse, results, suggestions)
- `app/globals.css` — textured cliff/scene styling + word plaques
- `app/api/` — vote / results / suggest routes (Neon, pooled)
- `lib/db.js` — server-only Neon client, schema creation, seeding
- `lib/data.json` — generated candidate data (do not hand-edit)
- `scripts/build-data.mjs` — CSV → `lib/data.json` generator
- `db/schema.sql` — reference copy of the Neon tables
