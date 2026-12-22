"use client";

import { useEffect, useMemo, useState } from "react";
import data from "../lib/data.json";

const CATEGORIES = data.categories;
const QUIZ_UNLOCK_VOTES = 200;
const VOTES_KEY = "rushmore:votes";
const SUGGESTIONS_KEY = "rushmore:suggestions";

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Deterministic daily pick: rotates through the categories by calendar date.
function dailyCategory() {
  const now = new Date();
  const dayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
  );
  return CATEGORIES[((dayNumber % CATEGORIES.length) + CATEGORIES.length) % CATEGORIES.length];
}

function Mountain({ picks, onRemove }) {
  return (
    <div className="cliff">
      <div className="ridge" aria-hidden="true">
        {[12, 22, 15, 24, 17, 23, 13].map((h, i) => (
          <div key={i} style={{ height: h }} />
        ))}
      </div>
      <div className="niches">
        {[0, 1, 2, 3].map((i) => {
          const pick = picks[i];
          const inner = (
            <>
              <div className="head" aria-hidden="true" />
              <div className={`plaque${pick ? "" : " empty"}`}>
                {pick ? pick.name : `PICK ${i + 1}`}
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
      <div className="talus" aria-hidden="true" />
    </div>
  );
}

function Progress({ localVotes }) {
  const pct = Math.min(100, (localVotes / QUIZ_UNLOCK_VOTES) * 100);
  return (
    <>
      <div className="progress-label">
        <span>Quiz unlocks at {QUIZ_UNLOCK_VOTES} votes</span>
        <span>{localVotes} / {QUIZ_UNLOCK_VOTES}</span>
      </div>
      <div className="bar"><div className="fill" style={{ width: `${pct}%` }} /></div>
      <p className="proto-note">
        Prototype count: votes on this device only. Real totals arrive with the database.
      </p>
    </>
  );
}

export default function Home() {
  const [categoryId, setCategoryId] = useState(null); // null = home
  const [votes, setVotes] = useState({}); // categoryId -> [candidateId x4]
  const [drafts, setDrafts] = useState({}); // categoryId -> [candidateId]
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [suggestMsg, setSuggestMsg] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setVotes(loadJson(VOTES_KEY, {}));
    setReady(true);
  }, []);

  const daily = useMemo(dailyCategory, []);
  const category = CATEGORIES.find((c) => c.id === categoryId) ?? null;

  function openCategory(id) {
    setCategoryId(id);
    setEditing(false);
    setQuery("");
    setSuggestion("");
    setSuggestMsg("");
    window.scrollTo(0, 0);
  }

  function saveVotes(next) {
    setVotes(next);
    localStorage.setItem(VOTES_KEY, JSON.stringify(next));
  }

  if (!category) {
    return (
      <main className="wrap">
        <Header onHome={() => openCategory(null)} />
        <div className="daily-label">★ TODAY&apos;S MOUNTAIN ★</div>
        <h1>{daily.emoji} {daily.title}</h1>
        <p className="tagline">Pick your four. Carve them in stone.</p>
        <button type="button" className="card" onClick={() => openCategory(daily.id)}>
          <h2>{daily.emoji} {daily.title}</h2>
          <p>{daily.candidates.length} candidates · pick exactly 4</p>
          {ready && votes[daily.id] && <span className="voted-tag">✓ You carved this one</span>}
        </button>

        <div className="daily-label">BROWSE ALL CATEGORIES</div>
        <div className="browse">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className="card" onClick={() => openCategory(c.id)}>
              <h2>{c.emoji} {c.title}</h2>
              <p>{c.candidates.length} candidates</p>
              {ready && votes[c.id] && <span className="voted-tag">✓ Carved</span>}
            </button>
          ))}
        </div>
        <Footer />
      </main>
    );
  }

  const byId = new Map(category.candidates.map((c) => [c.id, c]));
  const myVote = votes[category.id] ?? null;
  const showResults = ready && myVote && !editing;
  const draftIds = drafts[category.id] ?? (editing && myVote ? myVote : []);
  const picks = draftIds.map((id) => byId.get(id)).filter(Boolean);
  const localVotes = myVote ? 1 : 0;

  const q = query.trim().toLowerCase();
  const matches = category.candidates.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.subtitle.toLowerCase().includes(q) ||
      c.aliases.some((a) => a.toLowerCase().includes(q))
  );

  function toggle(id) {
    const next = draftIds.includes(id)
      ? draftIds.filter((x) => x !== id)
      : draftIds.length < 4
        ? [...draftIds, id]
        : draftIds;
    setDrafts({ ...drafts, [category.id]: next });
  }

  function carve() {
    if (draftIds.length !== 4) return;
    saveVotes({ ...votes, [category.id]: draftIds });
    setEditing(false);
    window.scrollTo(0, 0);
  }

  function resetVote() {
    const next = { ...votes };
    delete next[category.id];
    saveVotes(next);
    setDrafts({ ...drafts, [category.id]: [] });
    setEditing(false);
  }

  function submitSuggestion() {
    const text = suggestion.trim();
    if (!text) return;
    const all = loadJson(SUGGESTIONS_KEY, []);
    all.push({ category: category.id, text, at: new Date().toISOString() });
    localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(all));
    setSuggestion("");
    setSuggestMsg(`Thanks! “${text}” saved on this device for review.`);
  }

  return (
    <main className="wrap">
      <Header onHome={() => openCategory(null)} />
      <button type="button" className="back" onClick={() => openCategory(null)}>
        ← All categories
      </button>
      <div className="daily-label">
        {category.id === daily.id ? "★ TODAY'S MOUNTAIN ★" : "MOUNT RUSHMORE OF"}
      </div>
      <h1>{category.emoji} {category.title}</h1>

      <Mountain
        picks={showResults ? myVote.map((id) => byId.get(id)).filter(Boolean) : picks}
        onRemove={showResults ? null : toggle}
      />
      <Progress localVotes={localVotes} />

      {showResults ? (
        <section className="card results" style={{ marginTop: 16 }}>
          <h2>✓ Carved!</h2>
          <p style={{ marginBottom: 10 }}>
            Your Mount Rushmore of {category.title}. Counts below are prototype
            counts from this device only.
          </p>
          <ul>
            {myVote.map((id) => (
              <li key={id}>
                <span>{byId.get(id)?.name}</span>
                <span className="count">1 vote · 100%</span>
              </li>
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
                No matches. Only listed candidates can be picked — suggest the missing one below.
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

      <section className="suggest">
        <h3>Missing someone?</h3>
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

function Header({ onHome }) {
  return (
    <div className="top">
      <button type="button" className="logo" onClick={onHome}>🗿 RUSHMORE</button>
      <div className="placeholders">
        <span className="soon" title="Coming soon">🔥 Streak soon</span>
        <span className="soon" title="Coming soon">Sign in soon</span>
      </div>
    </div>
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
