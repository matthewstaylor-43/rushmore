// Generates lib/data.json from the approved candidate CSVs in ../candidates/
// (original 4) and ../candidates-wave2/ (19 more, import-template format).
// lib/data.json is the bundled fallback + Neon seed source; the live site
// reads categories/candidates from Neon via /api/categories when available.
// Run: npm run build:data   (re-run whenever a CSV changes)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvDir = join(root, "..", "candidates");

// Minimal CSV parser: handles quoted fields and "" escapes.
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const slug = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const aliases = (s) => (s ? s.split(";").map((a) => a.trim()).filter(Boolean) : []);

function load(file, map) {
  const rows = parseCsv(readFileSync(join(csvDir, file), "utf8"));
  const seen = new Map();
  return rows.map((r) => {
    const c = map(r);
    // Disambiguate duplicate slugs (e.g. same title, different years).
    const base = slug(c.name + (c.subtitle ? " " + c.subtitle : ""));
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { id: n > 1 ? `${base}-${n}` : base, ...c };
  });
}

const categories = [
  {
    id: "us-presidents",
    parentId: "classics",
    subtitle: "Every person who held the office",
    status: "live",
    sortOrder: 1,
    title: "U.S. Presidents",
    emoji: "🏛️",
    candidates: load("us-presidents.csv", (r) => ({
      name: r.display_name,
      subtitle: `#${r.presidency} · ${r.term_years}`,
      aliases: aliases(r.search_aliases),
    })),
  },
  {
    id: "us-cities",
    parentId: "classics",
    subtitle: "Top 100 by population plus state capitals",
    status: "live",
    sortOrder: 2,
    title: "U.S. Cities",
    emoji: "🌆",
    candidates: load("us-cities.csv", (r) => ({
      name: r.display_name,
      subtitle: [
        r.state_capital === "yes" ? "State capital" : null,
        r.population_rank_2024 ? `#${r.population_rank_2024} by population` : null,
      ].filter(Boolean).join(" · "),
      aliases: aliases(r.search_aliases),
    })),
  },
  {
    id: "christmas-movies",
    parentId: "classics",
    subtitle: "Features and classic TV specials (Die Hard counts)",
    status: "live",
    sortOrder: 3,
    title: "Christmas Movies",
    emoji: "🎄",
    candidates: load("christmas-movies.csv", (r) => ({
      name: r.display_name,
      subtitle: `${r.year} · ${r.type}`,
      aliases: aliases(r.search_aliases),
    })),
  },
  {
    id: "us-first-ladies",
    parentId: "classics",
    subtitle: "Official and acting first ladies",
    status: "live",
    sortOrder: 4,
    title: "U.S. First Ladies",
    emoji: "🌸",
    candidates: load("us-first-ladies.csv", (r) => ({
      name: r.display_name,
      subtitle: `${r.president} · ${r.tenure}${r.status === "acting" ? " · acting" : ""}`,
      aliases: aliases(r.search_aliases),
    })),
  },
];


// --- Waves 2+3: import-template CSVs (categories.csv + one CSV per category) ---
const EMOJI = {
  fruits: "🍎", vegetables: "🥕", "ice-cream-flavors": "🍦",
  pirates: "🏴‍☠️", "green-skinned-characters": "🟢", elves: "🧝",
  "fictional-cowboys": "🤠", speedsters: "⚡", "fictional-jon-john": "👤",
  "european-countries": "🌍", "european-cities": "🏙️",
  "famous-zoos": "🦁", "dog-breeds": "🐕", "domestic-cat-breeds": "🐈",
  "shades-of-red": "🔴", "dr-seuss-characters": "🎩", ballets: "🩰",
  "fast-food-mascots": "🍔", "insurance-mascots": "🛡️", "cereal-mascots": "🥣",
  "country-artists": "🤠", "rock-bands": "🎸", "boy-bands": "🎤",
  "girl-groups": "💃", rappers: "🎙️", "jazz-musicians": "🎷",
  "classical-composers": "🎼", "wind-instruments": "🎺",
  "string-instruments": "🎻", "one-hit-wonders": "💿",
  "nfl-all-time-qbs": "🏈", "nfl-current-qbs": "🏈", "nba-all-time-players": "🏀",
  "mlb-all-time-players": "⚾", "soccer-players": "⚽", "f1-drivers": "🏎️",
  "nfl-teams": "🏟️", "nba-teams": "🏀",
  "horror-villains": "🔪", "animated-movies": "🎞️", sitcoms: "📺",
  "disney-princesses": "👑", "pixar-movies": "💡", "marvel-heroes": "🦸",
  "star-wars-characters": "🌌", "movie-villains": "😈",
  "fictional-detectives": "🕵️", "tv-shows": "📺",
  "us-states": "🗺️", rivers: "🏞️", mountains: "⛰️", islands: "🏝️",
  "us-national-parks": "🌲", "famous-landmarks": "🗽", "world-capitals": "🏙️",
  "fast-food-chains": "🍟", cereals: "🥣", "candy-bars": "🍫", sodas: "🥤",
  "pizza-toppings": "🍕", "breakfast-foods": "🥞", cheeses: "🧀",
  "big-cats": "🐅", birds: "🦉", "ocean-animals": "🐙", dinosaurs: "🦖",
  "mythical-creatures": "🐉", trees: "🌳",
  "nintendo-characters": "🍄", "video-game-villains": "👾",
  "mario-characters": "🍄", "video-game-consoles": "🎮", "board-games": "🎲",
  authors: "✍️", "childrens-books": "📖", "comic-book-heroes": "💥",
  "literary-villains": "📚",
  explorers: "🧭", inventions: "💡", "planets-moons": "🪐",
  "chemical-elements": "⚗️", constellations: "✨",
  "halloween-costumes": "🎃", "thanksgiving-foods": "🦃",
};
const waveDirs = ["candidates-wave2", "candidates-wave3"].map((d) => join(root, "..", d));
const waveCats = waveDirs.flatMap((dir) =>
  parseCsv(readFileSync(join(dir, "categories.csv"), "utf8")).map((r) => ({ ...r, _dir: dir }))
);
const groups = [
  { id: "classics", title: "Original Mountains", subtitle: "The first four", status: "draft", sortOrder: 0 },
  ...waveCats
    .filter((r) => !r.parent_id)
    .map((r) => ({
      id: r.category_id,
      title: r.title,
      subtitle: r.subtitle,
      status: r.status || "draft",
      sortOrder: Number(r.sort_order) || 0,
    })),
].sort((a, b) => a.sortOrder - b.sortOrder);
for (const r of waveCats.filter((r) => r.parent_id)) {
  const rows = parseCsv(readFileSync(join(r._dir, `${r.category_id}.csv`), "utf8"));
  categories.push({
    id: r.category_id,
    parentId: r.parent_id,
    title: r.title,
    subtitle: r.subtitle,
    status: r.status || "draft",
    sortOrder: Number(r.sort_order) || 0,
    emoji: EMOJI[r.category_id] ?? "🏔️",
    candidates: rows
      .filter((c) => c.active !== "no")
      .map((c) => ({
        id: c.candidate_id,
        name: c.name,
        subtitle: c.subtitle,
        aliases: c.aliases ? c.aliases.split("|").map((a) => a.trim()).filter(Boolean) : [],
        sortOrder: Number(c.sort_order) || 0,
      })),
  });
}
categories.sort((a, b) => a.sortOrder - b.sortOrder);

writeFileSync(join(root, "lib", "data.json"), JSON.stringify({ groups, categories }, null, 2) + "\n");
for (const c of categories) console.log(`${c.title}: ${c.candidates.length} candidates`);
console.log("Wrote lib/data.json");
