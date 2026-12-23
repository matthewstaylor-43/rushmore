"use client";

import { useEffect, useMemo, useState } from "react";
import data from "../lib/data.json";

// Bundled fallback (all 88 categories). On load the client swaps in
// Neon categories from /api/categories when available, so Matthew's
// Neon console edits show without a redeploy.
const BUNDLED_CATEGORIES = data.categories;
const BUNDLED_GROUPS = data.groups ?? [];
const QUIZ_UNLOCK_VOTES = 200;
const VOTES_KEY = "rushmore:votes";
const SUGGESTIONS_KEY = "rushmore:suggestions";
const DEVICE_KEY = "rushmore:deviceId";

// Persistent anonymous id so the database keeps one ballot per device
// per category. Not an account; just a random UUID in localStorage.
function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Picker order is alphabetical so list position doesn't nudge picks.
// Case-insensitive, leading "The " ignored ("The Grinch" files under G).
function alphaKey(name) {
  return (name ?? "").trim().toLowerCase().replace(/^the\s+/, "");
}
function byNameAlpha(a, b) {
  return alphaKey(a.name).localeCompare(alphaKey(b.name)) ||
    (a.name ?? "").localeCompare(b.name ?? "");
}

// Deterministic daily pick: rotates through live categories by date.
function dailyCategory(categories) {
  const now = new Date();
  const dayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
  );
  return categories[((dayNumber % categories.length) + categories.length) % categories.length];
}

function CategoryCard({ c, daily, votes, ready, onOpen }) {
  return (
    <button type="button" className="card" onClick={() => onOpen(c.id)}>
      <h2>{c.emoji} {c.title}</h2>
      <p>{c.candidates.length} candidates{c.id === daily.id ? " · today's daily" : ""}</p>
      {ready && votes[c.id] && <span className="voted-tag">✓ Carved</span>}
    </button>
  );
}

/* Original pixel carved-cliff / letter-R mark. Swappable art:
   replace this component (and Scene/Bust) with Matthew's own sprites later. */
function LogoMark() {
  const px = [
    // [x,y,w,h,fill] stepped granite peaks on an 32x22 grid
    [2,18,28,4,"#7e8ca0"],[4,14,24,4,"#93a1b5"],[6,10,6,4,"#aeb9c9"],
    [12,12,6,4,"#93a1b5"],[16,6,6,6,"#c0c9d6"],[22,10,6,4,"#aeb9c9"],
    [8,8,4,2,"#e8eef5"],[18,4,4,2,"#ffffff"],[24,8,4,2,"#e8eef5"],
    [4,20,24,2,"#626f85"],[10,14,2,4,"#626f85"],[24,14,2,4,"#626f85"],
  ];
  return (
    <svg className="logo-mark" viewBox="0 0 32 22" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {px.map(([x,y,w,h,f],i)=>(<rect key={i} x={x} y={y} width={w} height={h} fill={f}/>))}
      <text x="16" y="20" textAnchor="middle" fontSize="11" fill="#1d2733" className="logo-r">R</text>
    </svg>
  );
}

/* 16-bit pixel backdrop. All art is generated rects (crispEdges) in
   this one component + globals.css, so Matthew can swap in his own
   pixel sprites later without touching game logic. */
function PixelPine({ x, y, s = 1, tone = 0 }) {
  // Tiered pixel pine rooted at (x, y): 4 branch tiers + trunk.
  const greens = tone ? ["#3d7a4a", "#2f5d3a", "#24492e"] : ["#2f6b3e", "#245434", "#1b4027"];
  const tiers = [[22,0],[18,5],[13,10],[8,15]]; // [halfWidth, rowsFromBottom] in units
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2" y="-6" width="4" height="6" fill="#5a4030" />
      {tiers.map(([hw, up], i) => (
        <g key={i}>
          <rect x={-hw} y={-6-up-5} width={hw*2} height="5" fill={greens[Math.min(i,2)]} />
          <rect x={-hw} y={-6-up-5} width="3" height="5" fill={greens[0]} opacity="0.8" />
          <rect x={hw-3} y={-6-up-5} width="3" height="5" fill="#122b1a" opacity="0.55" />
        </g>
      ))}
      <rect x="-2" y="-30" width="4" height="4" fill={greens[0]} />
    </g>
  );
}

function PixelCloud({ x, y, s = 1, o = 1 }) {
  const blocks = [[0,6,44,8],[8,2,26,6],[14,0,14,4],[4,12,34,4]];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
      {blocks.map(([bx,by,w,h],i)=>(<rect key={i} x={bx} y={by} width={w} height={h} fill="#ffffff"/>))}
      <rect x="4" y="14" width="36" height="3" fill="#cfe6f5" />
    </g>
  );
}

function Scene() {
  // Dithered sky: flat bands with checkerboard seams (classic 16-bit).
  const bands = ["#4a9fd8","#5cabdf","#74bce8","#93cdf0","#b3dcf2","#cfeac9"];
  const bandH = 34;
  const dither = [];
  bands.forEach((c, bi) => {
    if (bi === 0) return;
    for (let x = (bi % 2) * 4; x < 480; x += 8) {
      dither.push(<rect key={`${bi}-${x}`} x={x} y={bi*bandH-4} width="4" height="4" fill={c} />);
    }
  });
  // Stepped hill silhouettes (staircase polygons, no smooth slopes).
  const step = (pts, base) => {
    let d = `M0 ${base}`;
    pts.forEach(([x,y]) => { d += ` L${x} ${y}`; });
    return d + ` L480 ${base} Z`;
  };
  const backPines = [8,44,84,128,168,214,258,302,346,390,432,466];
  const frontPines = [-6,30,72,116,158,204,248,294,338,382,426,464];
  const grassPx = [];
  for (let i = 0; i < 90; i++) {
    const gx = (i * 53) % 476, gy = 282 + ((i * 29) % 16);
    grassPx.push(<rect key={i} x={gx} y={gy} width="3" height="3" fill={i%3 ? "#6fa855" : "#8fbf6a"} />);
  }
  return (
    <div className="scene" aria-hidden="true">
      <svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" focusable="false">
        {bands.map((c,i)=>(<rect key={c} x="0" y={i*bandH} width="480" height={bandH+2} fill={c}/>))}
        {dither}
        {/* square pixel sun with stepped halo */}
        <g>
          <rect x="392" y="18" width="56" height="56" fill="#fff3c4" opacity="0.45" />
          <rect x="398" y="12" width="44" height="68" fill="#fff3c4" opacity="0.35" />
          <rect x="386" y="24" width="68" height="44" fill="#fff3c4" opacity="0.35" />
          <rect x="404" y="24" width="32" height="32" fill="#ffe9a3" />
          <rect x="408" y="20" width="24" height="40" fill="#ffe9a3" />
          <rect x="400" y="28" width="40" height="24" fill="#ffe9a3" />
          <rect x="410" y="30" width="12" height="12" fill="#fff7d6" />
        </g>
        <PixelCloud x={28} y={26} s={1.5} />
        <PixelCloud x={196} y={14} s={1.15} o={0.95} />
        <PixelCloud x={300} y={58} s={0.95} o={0.8} />
        <PixelCloud x={96} y={72} s={0.8} o={0.7} />
        {/* stepped distant hills */}
        <path d={step([[0,196],[60,196],[60,178],[120,178],[120,190],[190,190],[190,168],[260,168],[260,186],[330,186],[330,172],[400,172],[400,188],[480,188]],300)} fill="#8fb573" />
        <path d={step([[0,232],[80,232],[80,212],[160,212],[160,226],[250,226],[250,206],[340,206],[340,224],[420,224],[420,214],[480,214]],300)} fill="#67984f" />
        {/* back pine row (smaller, lighter) rooted on the hill band */}
        <rect x="0" y="252" width="480" height="48" fill="#527f3e" />
        {backPines.map((x,i)=>(<PixelPine key={x} x={x} y={264} s={0.72} tone={1} />))}
        {/* front pine row (larger, darker) rooted in the ground band */}
        <rect x="0" y="276" width="480" height="24" fill="#3f6b31" />
        {frontPines.map((x,i)=>(<PixelPine key={x} x={x} y={292} s={1.05} />))}
        <rect x="0" y="292" width="480" height="8" fill="#33592a" />
        {grassPx}
      </svg>
    </div>
  );
}

function Bust() {
  // Blocky pixel bust: stepped head/neck/shoulders, column shading.
  const rows = [
    // [y, halfWidth, height]
    [2,7,4],[6,10,6],[12,11,8],[20,10,6],[26,7,4],[30,5,4], // head+chin
    [34,6,4], // neck
    [38,13,4],[42,18,5],[47,21,6], // shoulders/base
  ];
  return (
    <svg className="bust" viewBox="0 0 48 54" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {rows.map(([y,hw,h],i)=>(
        <g key={i}>
          <rect x={24-hw} y={y} width={hw*2} height={h} fill="#c8d0dc" />
          <rect x={24-hw} y={y} width="4" height={h} fill="#e2e8f1" />
          <rect x={24+hw-4} y={y} width="4" height={h} fill="#93a1b5" />
        </g>
      ))}
      <rect x="14" y="8" width="20" height="3" fill="#aab5c6" />
      <rect x="10" y="44" width="28" height="3" fill="#aab5c6" />
    </svg>
  );
}

// Plaque names auto-fit: longer names (and longer single words) get a
// smaller font so they wrap at spaces instead of hyphen-breaking.
// Longest candidate in the data is 59 chars (Children's Books).
function plaqueNameClass(name) {
  const len = (name ?? "").length;
  const longestWord = Math.max(0, ...(name ?? "").split(/\s+/).map((w) => w.length));
  const score = len + Math.max(0, longestWord - 10) * 2;
  if (score > 38) return "plaque-name name-xxs";
  if (score > 26) return "plaque-name name-xs";
  if (score > 18) return "plaque-name name-sm";
  if (score > 12) return "plaque-name name-md";
  return "plaque-name";
}

function Mountain({ picks, onRemove }) {
  return (
    <div className="cliff">
      <svg className="cliff-art" viewBox="0 0 340 150" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="graniteDither" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill="#ffffff" opacity="0.10" />
            <rect x="4" y="4" width="4" height="4" fill="#1d2733" opacity="0.10" />
          </pattern>
        </defs>
        {/* stepped cliff top + flat granite strata bands */}
        <path d="M0 26 L34 26 L34 16 L76 16 L76 22 L118 22 L118 10 L162 10 L162 18 L206 18 L206 8 L250 8 L250 16 L294 16 L294 12 L340 12 L340 150 L0 150 Z" fill="#93a1b5" />
        <rect x="0" y="34" width="340" height="16" fill="#aeb9c9" opacity="0.65" />
        <rect x="0" y="66" width="340" height="16" fill="#78869c" opacity="0.65" />
        <rect x="0" y="98" width="340" height="16" fill="#626f85" opacity="0.55" />
        <rect x="0" y="128" width="340" height="22" fill="#54637a" opacity="0.6" />
        {/* vertical facet columns */}
        <rect x="0" y="26" width="84" height="124" fill="#7c8aa0" opacity="0.5" />
        <rect x="162" y="18" width="66" height="132" fill="#c0c9d6" opacity="0.45" />
        <rect x="272" y="16" width="68" height="134" fill="#5f6d84" opacity="0.5" />
        <rect x="0" y="0" width="340" height="150" fill="url(#graniteDither)" />
        {/* stepped cracks (axis-aligned only) */}
        <g stroke="#46536a" strokeWidth="2" fill="none" opacity="0.7">
          <path d="M58 24 L58 52 L50 52 L50 84 L58 84 L58 118" />
          <path d="M146 20 L146 48 L154 48 L154 80 L146 80 L146 112" />
          <path d="M236 16 L236 44 L228 44 L228 76 L236 76 L236 108" />
          <path d="M306 14 L306 42 L314 42 L314 74 L306 74 L306 104" />
        </g>
        {/* snow caps on the steps */}
        <g fill="#eef3f9">
          <rect x="34" y="13" width="42" height="3" /><rect x="118" y="7" width="44" height="3" />
          <rect x="206" y="5" width="44" height="3" /><rect x="294" y="9" width="46" height="3" />
        </g>
      </svg>
      <div className="niches">
        {[0, 1, 2, 3].map((i) => {
          const pick = picks[i];
          const inner = (
            <>
              <Bust />
              <div className={`plaque${pick ? "" : " empty"}`}>
                {pick ? (
                  <>
                    <span className={plaqueNameClass(pick.name)}>{pick.name}</span>
                    {pick.pct != null && (
                      <span className="plaque-pct">
                        <strong>{pick.pct}%</strong>
                        <small>of lists</small>
                      </span>
                    )}
                  </>
                ) : (
                  `PICK ${i + 1}`
                )}
              </div>
            </>
          );
          return pick && onRemove ? (
            <button
              key={i}
              type="button"
              className="niche"
              title={`Remove ${pick.name}`}
              onClick={() => onRemove(pick.id)}
            >
              {inner}
            </button>
          ) : (
            <div key={i} className="niche">{inner}</div>
          );
        })}
      </div>
      <div className="scree" aria-hidden="true" />
    </div>
  );
}

function Progress({ votes, pooled }) {
  const pct = Math.min(100, (votes / QUIZ_UNLOCK_VOTES) * 100);
  return (
    <>
      <div className="progress-label">
        <span>Quiz unlocks at {QUIZ_UNLOCK_VOTES} votes</span>
        <span>{votes} / {QUIZ_UNLOCK_VOTES}</span>
      </div>
      <div className="bar"><div className="fill" style={{ width: `${pct}%` }} /></div>
      <p className="proto-note">
        {pooled
          ? `${votes} ${votes === 1 ? "list" : "lists"} so far, counting everyone.`
          : "Counting lists on this device."}
      </p>
    </>
  );
}

function ResultRow({ candidate, pct, count, total, mine }) {
  return (
    <li className={mine ? "mine" : ""}>
      <div className="result-top">
        <span className="result-name">{candidate.name}{mine ? " ★" : ""}</span>
        <span className="count">{pct}% of lists</span>
      </div>
      <div className="pct-bar" role="img" aria-label={`${candidate.name} is on ${pct}% of lists`}>
        <div className="pct-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="result-sub">on {count} of {total} {total === 1 ? "list" : "lists"}</div>
    </li>
  );
}

// Share via the native sheet when available, else copy to clipboard.
function ShareButton({ text, label = "Share", className = "secondary share-btn" }) {
  const [msg, setMsg] = useState("");
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ text });
        setMsg("Shared!");
        return;
      }
      throw new Error("no native share");
    } catch (err) {
      if (err && err.name === "AbortError") return; // user closed the sheet
      try {
        await navigator.clipboard.writeText(text);
        setMsg("Copied!");
      } catch {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        setMsg("Copied!");
      }
    }
    setTimeout(() => setMsg(""), 2500);
  }
  return (
    <button type="button" className={className} onClick={share} aria-live="polite">
      {msg || `↗ ${label}`}
    </button>
  );
}

function shareUrl(categoryId) {
  const base = typeof window !== "undefined" ? window.location.origin + window.location.pathname : "";
  return `${base}?cat=${encodeURIComponent(categoryId)}`;
}

// Matthew's share template (Dec 23, 2026).
function myShareText(category, pickNames) {
  return [
    `Here's my Mount Rushmore of ${category.title}`,
    "",
    ...pickNames.map((n) => `👤 ${n}`),
    "",
    `Share yours at ${shareUrl(category.id)}`,
  ].join("\n");
}
function mountainShareText(category) {
  return `Mount Rushmore of ${category.title} — pick your four and carve them in stone:\n\nShare yours at ${shareUrl(category.id)}`;
}

export default function Home() {
  const [categories, setCategories] = useState(BUNDLED_CATEGORIES);
  const [groups, setGroups] = useState(BUNDLED_GROUPS);
  const daily = useMemo(() => dailyCategory(categories), [categories]);
  // Default screen: today's daily poll, open immediately.
  // categoryId null = follow the daily (also after Neon data loads).
  const [categoryId, setCategoryId] = useState(null);
  const [browsing, setBrowsing] = useState(false);
  const [votes, setVotes] = useState({}); // categoryId -> [candidateId x4]
  const [drafts, setDrafts] = useState({}); // categoryId -> [candidateId]
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  // Search-first picker (Taylor's idea): list hidden until typing or
  // the "Show all options" toggle is on.
  const [showAll, setShowAll] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [suggestMsg, setSuggestMsg] = useState("");
  const [ready, setReady] = useState(false);
  // categoryId -> { totalBallots, results } from /api/results when the
  // database is connected; absent = fall back to on-device counts.
  const [pooled, setPooled] = useState({});

  useEffect(() => {
    // Deep link: ?cat=<categoryId> opens that mountain (share links).
    try {
      const cat = new URLSearchParams(window.location.search).get("cat");
      if (cat && BUNDLED_CATEGORIES.some((c) => c.id === cat)) setCategoryId(cat);
    } catch {}
    setVotes(loadJson(VOTES_KEY, {}));
    getDeviceId();
    setReady(true);
    // Neon-driven categories; bundled data.json is the fallback.
    (async () => {
      try {
        const res = await fetch("/api/categories");
        const json = await res.json();
        if (json.pooled && Array.isArray(json.categories) && json.categories.length) {
          setCategories(json.categories);
          try {
            const cat = new URLSearchParams(window.location.search).get("cat");
            if (cat && json.categories.some((c) => c.id === cat)) setCategoryId(cat);
          } catch {}
          if (Array.isArray(json.groups)) setGroups(json.groups);
        }
      } catch {
        // No database / offline: bundled categories carry on.
      }
    })();
  }, []);

  async function refreshPooled(catId) {
    try {
      const res = await fetch(`/api/results?categoryId=${encodeURIComponent(catId)}`);
      const json = await res.json();
      if (json.pooled) {
        setPooled((prev) => ({ ...prev, [catId]: json }));
      }
    } catch {
      // Offline or no database: local counts carry on.
    }
  }

  const category = categories.find((c) => c.id === categoryId) ?? daily;

  useEffect(() => {
    if (!browsing) refreshPooled(category.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category.id, browsing]);

  function openCategory(id) {
    setCategoryId(id);
    try {
      const url = id ? `?cat=${encodeURIComponent(id)}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {}
    setBrowsing(false);
    setEditing(false);
    setQuery("");
    setShowAll(false);
    setSuggestion("");
    setSuggestMsg("");
    window.scrollTo(0, 0);
  }

  function openBrowse() {
    setBrowsing(true);
    window.scrollTo(0, 0);
  }

  function saveVotes(next) {
    setVotes(next);
    localStorage.setItem(VOTES_KEY, JSON.stringify(next));
  }

  const header = (
    <>
      <Scene />
      <div className="top">
        <button type="button" className="logo" onClick={() => openCategory(null)} aria-label="Rushmore — today's daily">
          <LogoMark />
          <span>RUSHMORE</span>
        </button>
        <div className="placeholders">
          <span className="soon" title="Coming soon">🔥 Streak soon</span>
          <span className="soon" title="Coming soon">Sign in soon</span>
        </div>
      </div>
      <nav className="tabs" aria-label="Main">
        <button
          type="button"
          className={!browsing && category.id === daily.id ? "tab active" : "tab"}
          onClick={() => openCategory(null)}
        >
          ★ Daily
        </button>
        <button
          type="button"
          className={browsing ? "tab active" : "tab"}
          onClick={openBrowse}
        >
          Browse all
        </button>
      </nav>
    </>
  );

  if (browsing) {
    return (
      <main className="wrap">
        {header}
        <div className="daily-label">BROWSE ALL CATEGORIES</div>
        <h1>Pick a mountain</h1>
        <p className="tagline">Today&apos;s daily is {daily.title}. Every category is open to carve.</p>
        {groups.map((g) => {
          const inGroup = categories.filter((c) => c.parentId === g.id);
          if (!inGroup.length) return null;
          return (
            <section key={g.id} className="browse-group">
              <h2 className="group-heading">{g.title}</h2>
              {g.subtitle && <p className="group-sub">{g.subtitle}</p>}
              <div className="browse">
                {inGroup.map((c) => (
                  <CategoryCard key={c.id} c={c} daily={daily} votes={votes} ready={ready} onOpen={openCategory} />
                ))}
              </div>
            </section>
          );
        })}
        {categories.some((c) => !groups.some((g) => g.id === c.parentId)) && (
          <section className="browse-group">
            <h2 className="group-heading">More Mountains</h2>
            <div className="browse">
              {categories
                .filter((c) => !groups.some((g) => g.id === c.parentId))
                .map((c) => (
                  <CategoryCard key={c.id} c={c} daily={daily} votes={votes} ready={ready} onOpen={openCategory} />
                ))}
            </div>
          </section>
        )}
        <Footer />
      </main>
    );
  }

  const byId = new Map(category.candidates.map((c) => [c.id, c]));
  const myVote = votes[category.id] ?? null;
  const showResults = ready && myVote && !editing;
  const draftIds = drafts[category.id] ?? (editing && myVote ? myVote : []);
  const picks = draftIds.map((id) => byId.get(id)).filter(Boolean);

  // Pooled results from Neon when available; otherwise this device only.
  const pooledCat = pooled[category.id] ?? null;
  // Pooled counts are known once /api/results answers — including a real
  // 0 before anyone carves. If I voted but the pool still says 0, my
  // ballot didn't reach the database, so fall back to on-device counts.
  const isPooled = Boolean(pooledCat && (pooledCat.totalBallots > 0 || !myVote));
  const ballots = myVote ? [myVote] : [];
  const totalLists = isPooled ? pooledCat.totalBallots : ballots.length;
  const counts = new Map();
  const pcts = new Map();
  if (isPooled) {
    for (const r of pooledCat.results) {
      counts.set(r.candidateId, r.count);
      pcts.set(r.candidateId, Math.round(r.pct));
    }
  } else {
    for (const ballot of ballots) {
      for (const id of ballot) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const pctOf = (id) =>
    isPooled
      ? pcts.get(id) ?? 0
      : totalLists
        ? Math.round(((counts.get(id) ?? 0) / totalLists) * 100)
        : 0;
  const topResults = [...counts.entries()]
    .filter(([, count]) => count > 0)
    .map(([id, count]) => ({
      candidate: byId.get(id) ?? {
        id,
        name: pooledCat?.results.find((r) => r.candidateId === id)?.name ?? id,
      },
      count,
      pct: pctOf(id),
    }))
    .sort((a, b) => b.pct - a.pct || b.count - a.count || a.candidate.name.localeCompare(b.candidate.name))
    .slice(0, 10);
  const progressVotes = isPooled ? pooledCat.totalBallots : myVote ? 1 : 0;

  const q = query.trim().toLowerCase();
  // Available answers A-Z (display only; results stay ranked by votes,
  // plaques keep the user's pick order).
  const matches = category.candidates
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.subtitle ?? "").toLowerCase().includes(q) ||
        (c.aliases ?? []).some((a) => a.toLowerCase().includes(q))
    )
    .sort(byNameAlpha);

  function toggle(id) {
    const next = draftIds.includes(id)
      ? draftIds.filter((x) => x !== id)
      : draftIds.length < 4
        ? [...draftIds, id]
        : draftIds;
    setDrafts({ ...drafts, [category.id]: next });
  }

  async function carve() {
    if (draftIds.length !== 4) return;
    saveVotes({ ...votes, [category.id]: draftIds });
    setEditing(false);
    window.scrollTo(0, 0);
    // Pool the ballot in Neon when connected; local copy stays either way.
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: category.id,
          candidateIds: draftIds,
          deviceId: getDeviceId(),
        }),
      });
      const json = await res.json();
      if (json.pooled) await refreshPooled(category.id);
    } catch {
      // No database / offline: on-device vote already saved.
    }
  }

  async function resetVote() {
    const next = { ...votes };
    delete next[category.id];
    saveVotes(next);
    setDrafts({ ...drafts, [category.id]: [] });
    setEditing(false);
    try {
      const res = await fetch("/api/vote", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: category.id, deviceId: getDeviceId() }),
      });
      const json = await res.json();
      if (json.pooled) await refreshPooled(category.id);
    } catch {
      // Local reset already done.
    }
  }

  async function submitSuggestion() {
    const text = suggestion.trim();
    if (!text) return;
    setSuggestion("");
    try {
      const res = await fetch("/api/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: category.id,
          text,
          deviceId: getDeviceId(),
        }),
      });
      const json = await res.json();
      if (json.pooled && json.ok) {
        setSuggestMsg(`Thanks! “${text}” sent for review.`);
        return;
      }
      throw new Error("not pooled");
    } catch {
      const all = loadJson(SUGGESTIONS_KEY, []);
      all.push({ category: category.id, text, at: new Date().toISOString() });
      localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(all));
      setSuggestMsg(`Thanks! “${text}” saved on this device for review.`);
    }
  }

  // Search-first: list appears while typing, or via the toggle.
  const listVisible = showAll || q.length > 0;
  const suggestSection = (
    <section className="suggest">
      <h3>Missing something?</h3>
      <div className="suggest-row">
        <input
          type="text"
          placeholder="Suggest a missing candidate"
          maxLength={200}
          value={suggestion}
          onChange={(e) => setSuggestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submitSuggestion()}
          aria-label="Suggest a missing candidate"
        />
        <button type="button" className="secondary" onClick={submitSuggestion}>
          Suggest
        </button>
      </div>
      <div className="msg">{suggestMsg}</div>
    </section>
  );

  return (
    <main className="wrap">
      {header}
      <div className="daily-label">
        {category.id === daily.id ? "★ TODAY'S MOUNTAIN ★" : "MOUNT RUSHMORE OF"}
      </div>
      <h1>{category.emoji} {category.title}</h1>
      <p className="tagline">Pick your four. Carve them in stone.</p>
      <div className="share-row">
        <ShareButton
          label="Share this mountain"
          className="secondary share-btn share-small"
          text={
            myVote
              ? myShareText(category, myVote.map((id) => byId.get(id)?.name ?? id))
              : mountainShareText(category)
          }
        />
      </div>

      <Mountain
        picks={
          showResults
            ? myVote
                .map((id) => byId.get(id))
                .filter(Boolean)
                .map((c) => ({ ...c, pct: pctOf(c.id) }))
            : picks
        }
        onRemove={showResults ? null : toggle}
      />
      <Progress votes={progressVotes} pooled={isPooled} />

      {showResults ? (
        <section className="card results" style={{ marginTop: 16 }}>
          <h2>✓ Carved!</h2>
          <p style={{ marginBottom: 10 }}>
            Your Mount Rushmore of {category.title} — the % under each pick
            is how often it shows up on people&apos;s lists.{" "}
            {isPooled
              ? `${totalLists} ${totalLists === 1 ? "list" : "lists"} so far, counting everyone.`
              : `Counting lists on this device (${totalLists} ${totalLists === 1 ? "list" : "lists"} so far).`}
          </p>
          <h3 className="results-heading">Top of the mountain so far</h3>
          <ul>
            {topResults.map((r) => (
              <ResultRow
                key={r.candidate.id}
                candidate={r.candidate}
                pct={r.pct}
                count={r.count}
                total={totalLists}
                mine={myVote.includes(r.candidate.id)}
              />
            ))}
          </ul>
          <div className="actions">
            <ShareButton
              label="Share my four"
              className="carve share-btn"
              text={myShareText(category, myVote.map((id) => byId.get(id)?.name ?? id))}
            />
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setDrafts({ ...drafts, [category.id]: myVote });
                setQuery("");
                setShowAll(false);
                setEditing(true);
              }}
            >
              Change my 4
            </button>
            <button type="button" className="secondary" onClick={resetVote}>
              Reset vote
            </button>
          </div>
        </section>
      ) : (
        <>
          <input
            className="search"
            type="search"
            placeholder={`Search ${category.candidates.length} ${category.title.toLowerCase()}…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={`Search ${category.title}`}
          />
          <button
            type="button"
            className="secondary list-toggle"
            aria-expanded={showAll}
            aria-controls="candidate-list"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? "Hide list" : `Show all options (${category.candidates.length})`}
          </button>
          {!listVisible && (
            <p className="search-hint">
              Start typing to search — or show all options if you&apos;re stuck.
            </p>
          )}
          {listVisible && (
          <div className="candidates" id="candidate-list">
            {matches.length === 0 && (
              <div className="no-results">
                No matches. Only listed candidates can be picked — suggest what&apos;s missing below.
              </div>
            )}
            {matches.map((c) => {
              const on = draftIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`candidate${on ? " on" : ""}`}
                  disabled={!on && draftIds.length >= 4}
                  onClick={() => toggle(c.id)}
                >
                  <span>
                    <span className="name">{c.name}</span>
                    {c.subtitle && <><br /><span className="sub">{c.subtitle}</span></>}
                  </span>
                  <span className="mark">{on ? "✓" : "+"}</span>
                </button>
              );
            })}
          </div>
          )}
          <div className="actions">
            <button type="button" className="carve" disabled={draftIds.length !== 4} onClick={carve}>
              CARVE MY 4 ({draftIds.length}/4)
            </button>
          </div>
          {(showAll || (q.length > 0 && matches.length <= 3)) && suggestSection}
        </>
      )}
      {showResults && suggestSection}

      <section className="other-cats">
        <div className="daily-label">OTHER MOUNTAINS</div>
        <div className="browse">
          {categories
            .filter((c) => c.id !== category.id && c.parentId === category.parentId)
            .map((c) => (
              <CategoryCard key={c.id} c={c} daily={daily} votes={votes} ready={ready} onOpen={openCategory} />
            ))}
        </div>
        <div className="actions">
          <button type="button" className="secondary" onClick={openBrowse}>
            Browse all {categories.length} mountains
          </button>
        </div>
      </section>

      <Footer />
    </main>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-lines">
        <span>Unofficial fan game. Not affiliated with the National Park Service.</span>
        <span>Votes are anonymous; a random device ID prevents double-voting.</span>
      </div>
      <button type="button" className="coffee" disabled title="Coming soon">
        ☕ Buy me a coffee (soon)
      </button>
    </footer>
  );
}
