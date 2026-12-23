"use client";

import { useEffect, useMemo, useState } from "react";
import data from "../lib/data.json";

// Bundled fallback (all 23 categories). On load the client swaps in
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

/* Original carved-cliff / letter-R mark. No emoji, no borrowed art. */
function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 64 44" aria-hidden="true" focusable="false">
      <polygon points="2,42 10,18 18,10 26,16 34,7 43,14 52,9 62,42" fill="#9aa7b8" stroke="#1d2733" strokeWidth="3" strokeLinejoin="round" />
      <polygon points="10,18 18,10 22,42 8,42" fill="#7e8ca0" opacity="0.75" />
      <polygon points="34,7 43,14 46,42 33,42" fill="#b7c1cf" opacity="0.8" />
      <path d="M6 30 L58 26 M12 37 L56 34" stroke="#5d6b7f" strokeWidth="2" fill="none" />
      <text x="32" y="34" textAnchor="middle" fontSize="19" fontWeight="900" fill="#1d2733" fontFamily="ui-monospace, Menlo, monospace">R</text>
    </svg>
  );
}

/* Layered textured backdrop: sky, sun, clouds, distant hills, pine forest. */
function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6fb7e8" />
            <stop offset="0.45" stopColor="#a5d6f2" />
            <stop offset="0.72" stopColor="#d9eec9" />
            <stop offset="1" stopColor="#7fae62" />
          </linearGradient>
          <pattern id="grassTex" width="46" height="30" patternUnits="userSpaceOnUse">
            <path d="M6 30 L10 16 L14 30 M24 30 L28 12 L33 30 M38 30 L41 19 L45 30" stroke="#4c7a3d" strokeWidth="2.4" fill="none" opacity="0.55" />
          </pattern>
          <pattern id="pineTex" width="90" height="120" patternUnits="userSpaceOnUse">
            <polygon points="45,4 66,48 56,48 74,84 58,84 78,116 12,116 32,84 16,84 34,48 24,48" fill="#2f5d3a" />
            <rect x="41" y="112" width="8" height="10" fill="#5a4030" />
          </pattern>
        </defs>
        <rect width="1440" height="900" fill="url(#sky)" />
        <circle cx="1210" cy="118" r="58" fill="#ffe9a3" opacity="0.95" />
        <circle cx="1210" cy="118" r="92" fill="#fff3c4" opacity="0.35" />
        <g fill="#ffffff" opacity="0.88">
          <ellipse cx="210" cy="110" rx="120" ry="34" />
          <ellipse cx="285" cy="92" rx="82" ry="30" />
          <ellipse cx="700" cy="74" rx="105" ry="28" />
          <ellipse cx="770" cy="60" rx="66" ry="24" />
          <ellipse cx="1050" cy="190" rx="92" ry="24" opacity="0.7" />
          <ellipse cx="430" cy="205" rx="76" ry="20" opacity="0.65" />
        </g>
        <polygon points="0,560 240,430 470,545 720,415 980,540 1210,445 1440,545 1440,900 0,900" fill="#8fb573" opacity="0.75" />
        <polygon points="0,650 300,545 620,645 930,540 1200,635 1440,565 1440,900 0,900" fill="#67984f" opacity="0.9" />
        <rect y="700" width="1440" height="200" fill="url(#pineTex)" opacity="0.5" />
        <rect y="790" width="1440" height="110" fill="#527f3e" />
        <rect y="790" width="1440" height="110" fill="url(#grassTex)" />
      </svg>
    </div>
  );
}

function Bust() {
  return (
    <svg className="bust" viewBox="0 0 80 92" aria-hidden="true" focusable="false">
      <path d="M40 6 C55 6 63 18 63 34 C63 46 58 54 51 59 L56 68 C68 72 76 79 78 92 L2 92 C4 79 12 72 24 68 L29 59 C22 54 17 46 17 34 C17 18 25 6 40 6 Z"
        fill="#c8d0dc" stroke="#46536a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 22 C30 13 50 13 56 22 M27 62 C34 67 46 67 53 62 M14 82 C28 76 52 76 66 82"
        stroke="#8d99ae" strokeWidth="2.4" fill="none" />
      <path d="M40 6 L40 58" stroke="#aab5c6" strokeWidth="2" opacity="0.7" />
    </svg>
  );
}

function Mountain({ picks, onRemove }) {
  return (
    <div className="cliff">
      <svg className="cliff-art" viewBox="0 0 680 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="granite" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#aeb9c9" />
            <stop offset="0.35" stopColor="#93a1b5" />
            <stop offset="0.75" stopColor="#78869c" />
            <stop offset="1" stopColor="#626f85" />
          </linearGradient>
        </defs>
        <polygon points="0,58 70,26 150,44 235,16 330,38 425,12 520,36 600,20 680,48 680,300 0,300" fill="url(#granite)" />
        <polygon points="0,58 150,44 175,300 0,300" fill="#7c8aa0" opacity="0.65" />
        <polygon points="330,38 425,12 455,300 345,300" fill="#c0c9d6" opacity="0.55" />
        <polygon points="520,36 680,48 680,300 560,300" fill="#5f6d84" opacity="0.55" />
        <g stroke="#54637a" strokeWidth="2.4" opacity="0.65" fill="none">
          <path d="M8 104 L672 88 M4 152 L676 140 M10 204 L670 192 M6 252 L674 240" />
          <path d="M120 46 L104 128 L132 196 L112 292 M300 34 L322 118 L298 206 L318 296 M486 28 L466 116 L492 198 L474 294 M604 30 L624 122 L600 214" />
        </g>
        <g fill="#2f5d3a">
          {[18, 52, 612, 646].map((x) => (
            <g key={x}>
              <polygon points={`${x},238 ${x + 16},272 ${x + 8},272 ${x + 20},296 ${x - 4},296 ${x + 6},272 ${x - 2},272`} />
            </g>
          ))}
        </g>
        <g fill="#8d99ae" stroke="#46536a" strokeWidth="2">
          <polygon points="92,296 122,272 150,296" />
          <polygon points="500,296 534,268 566,296" />
          <polygon points="286,296 312,276 340,296" />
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
                    <span className="plaque-name">{pick.name}</span>
                    {pick.pct != null && (
                      <span className="plaque-pct">{pick.pct}% of lists</span>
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
          : "Prototype count: votes on this device only."}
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
  const [suggestion, setSuggestion] = useState("");
  const [suggestMsg, setSuggestMsg] = useState("");
  const [ready, setReady] = useState(false);
  // categoryId -> { totalBallots, results } from /api/results when the
  // database is connected; absent = fall back to on-device counts.
  const [pooled, setPooled] = useState({});

  useEffect(() => {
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
    setBrowsing(false);
    setEditing(false);
    setQuery("");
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
  const isPooled = Boolean(pooledCat && pooledCat.totalBallots > 0);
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

  return (
    <main className="wrap">
      {header}
      <div className="daily-label">
        {category.id === daily.id ? "★ TODAY'S MOUNTAIN ★" : "MOUNT RUSHMORE OF"}
      </div>
      <h1>{category.emoji} {category.title}</h1>
      <p className="tagline">Pick your four. Carve them in stone.</p>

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
              : `Right now this counts lists on this device only (${totalLists} ${totalLists === 1 ? "list" : "lists"} so far).`}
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
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setDrafts({ ...drafts, [category.id]: myVote });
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
          <div className="candidates">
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
          <div className="actions">
            <button type="button" className="carve" disabled={draftIds.length !== 4} onClick={carve}>
              CARVE MY 4 ({draftIds.length}/4)
            </button>
          </div>
        </>
      )}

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

      <section className="suggest">
        <h3>Missing something?</h3>
        <div className="suggest-row">
          <input
            type="text"
            placeholder="Suggest a missing candidate"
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

      <Footer />
    </main>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <span>Unofficial fan game · prototype</span>
      <button type="button" className="coffee" disabled title="Coming soon">
        ☕ Buy me a coffee (soon)
      </button>
    </footer>
  );
}
