// Generates lib/data.json from the approved candidate CSVs in ../candidates/.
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
    title: "U.S. First Ladies",
    emoji: "🌸",
    candidates: load("us-first-ladies.csv", (r) => ({
      name: r.display_name,
      subtitle: `${r.president} · ${r.tenure}${r.status === "acting" ? " · acting" : ""}`,
      aliases: aliases(r.search_aliases),
    })),
  },
];

writeFileSync(join(root, "lib", "data.json"), JSON.stringify({ categories }, null, 2) + "\n");
for (const c of categories) console.log(`${c.title}: ${c.candidates.length} candidates`);
console.log("Wrote lib/data.json");
