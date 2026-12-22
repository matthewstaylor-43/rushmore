# 🗿 Rushmore — poll prototype

Pick your Mount Rushmore (top 4) for a category and carve it in stone.
Poll side only for now; the quiz side unlocks per category at 200 votes.

Categories: U.S. Presidents (45), U.S. Cities (133), Christmas Movies (143),
U.S. First Ladies (57). Candidate lists come from the approved CSVs in
`../candidates/` — `lib/data.json` is generated from them, never hand-edited.

**Prototype storage:** votes and suggestions live in the browser's
`localStorage` (one vote per category per device, change/reset included for
testing). Counts shown are on-this-device only. No accounts, no database yet.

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
3. **Neon (later):** project `rushmore` already exists. When wiring real
   vote storage:
   - Run `db/schema.sql` in the Neon SQL editor.
   - Seed `categories` / `candidates` from `lib/data.json`.
   - In Vercel → Project → Settings → Environment Variables, add
     `DATABASE_URL` with the Neon connection string (paste it there only —
     never commit it or send it through chat).
   - Swap the `localStorage` vote code in `app/page.js` for API routes
     that read/write Neon.

## Layout

- `app/page.js` — the whole prototype UI (home, poll, results, suggestions)
- `app/globals.css` — pixel-ish styling, cliff face + word plaques
- `lib/data.json` — generated candidate data (do not hand-edit)
- `scripts/build-data.mjs` — CSV → `lib/data.json` generator
- `db/schema.sql` — Neon table sketch for the database step
