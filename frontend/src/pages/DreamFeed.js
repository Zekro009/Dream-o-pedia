import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { DreamCard } from "../components";
import { usePageTitle } from "../seo";

const GROUP_LABELS = { theme: "Themes", setting: "Settings", character: "Characters" };
const FILTER_KEYS = ["q", "type", "theme", "emotion", "tag", "sleep_type"];

/** First sentence-ish of a dream, short enough to set large. */
function dreamLine(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentence = clean.split(/(?<=[.!?])\s/)[0];
  return sentence.length > 150 ? sentence.slice(0, 150).replace(/\s\S*$/, "") + "…" : sentence;
}

function DreamHero({ dreams }) {
  const { user } = useAuth();
  const [index, setIndex] = useState(0);
  const lines = dreams.slice(0, 6).filter((d) => d.content.trim());

  useEffect(() => {
    if (lines.length < 2) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % lines.length), 7000);
    return () => clearInterval(timer);
  }, [lines.length]);

  const current = lines[index];

  return (
    <section className="hero">
      {current ? (
        <figure className="hero-dream" key={current.id}>
          <figcaption className="hero-lead">
            {current.author ? `@${current.author}` : "Someone"} dreamt
          </figcaption>
          <blockquote>
            <Link to={`/dreams/${current.id}`}>{dreamLine(current.content)}</Link>
          </blockquote>
        </figure>
      ) : (
        <figure className="hero-dream">
          <figcaption className="hero-lead">Last night, someone dreamt</figcaption>
          <blockquote>…and woke up wanting to tell someone. Be the first to write it down here.</blockquote>
        </figure>
      )}
      <p className="hero-sub">
        Write down your dreams, read other people's, and find the ones that feel like yours.
        Under a pen name, or anonymously.
      </p>
      <div className="hero-actions">
        <Link to="/publish" className="button">Share a dream</Link>
        {!user && <Link to="/signup" className="button button-ghost">Create an account</Link>}
      </div>
      {lines.length > 1 && (
        <div className="hero-dots" aria-hidden="true">
          {lines.map((d, i) => <span key={d.id} className={i === index ? "on" : ""} />)}
        </div>
      )}
    </section>
  );
}

export default function DreamFeed({ mine = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [options, setOptions] = useState(null);
  const [data, setData] = useState(null);
  const [heroDreams, setHeroDreams] = useState(null);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const page = Number(searchParams.get("page") || 1);
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || ""]));
  const filterKey = searchParams.toString();
  const themeName = (options?.themes || []).find((t) => t.slug === filters.theme)?.name;
  usePageTitle(mine ? "My dreams" : themeName ? `Dreams about ${themeName.toLowerCase()}` : null);

  useEffect(() => {
    api("/dream-options/").then(setOptions).catch(() => {});
  }, []);

  useEffect(() => {
    if (mine) return;
    api("/dreams/").then((d) => setHeroDreams(d.results)).catch(() => setHeroDreams([]));
  }, [mine]);

  useEffect(() => {
    setData(null);
    setError(null);
    api("/dreams/", { params: { ...filters, page, mine: mine ? "true" : undefined } })
      .then(setData)
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, mine]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setSearchParams(next);
  }

  function goToPage(p) {
    const next = new URLSearchParams(searchParams);
    next.set("page", p);
    setSearchParams(next);
    window.scrollTo(0, 0);
  }

  const hasFilters = FILTER_KEYS.some((k) => filters[k]);
  const activeSelectCount = ["type", "theme", "emotion", "sleep_type"].filter((k) => filters[k]).length;
  const topThemes = [...(options?.themes || [])].filter((t) => t.count > 0).sort((a, b) => b.count - a.count).slice(0, 10);

  return (
    <>
      {mine ? (
        <section className="page-title">
          <h1>My dreams</h1>
          <p className="muted">Everything you've written down, including private dreams.</p>
        </section>
      ) : (
        heroDreams && <DreamHero dreams={heroDreams} />
      )}

      {!mine && topThemes.length > 0 && (
        <nav className="theme-strip" aria-label="Common themes">
          {topThemes.map((t) => (
            <button key={t.slug} className={`theme-pill theme-${t.group} ${filters.theme === t.slug ? "on" : ""}`}
              aria-pressed={filters.theme === t.slug}
              onClick={() => updateFilter("theme", filters.theme === t.slug ? "" : t.slug)}>
              {t.name} <span className="count">{t.count}</span>
            </button>
          ))}
          <Link to="/themes" className="theme-pill theme-more">All themes</Link>
        </nav>
      )}

      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          updateFilter("q", searchText.trim());
        }}
      >
        <div className="search-row">
          <input
            type="search"
            placeholder="Search dreams"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            aria-label="Search dreams"
          />
          <button type="button" className={`button button-ghost filter-toggle ${filtersOpen ? "on" : ""}`}
            aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
            Filters{activeSelectCount ? ` (${activeSelectCount})` : ""}
          </button>
        </div>
        <div className={`filter-selects ${filtersOpen ? "open" : ""}`}>
          <select value={filters.type} onChange={(e) => updateFilter("type", e.target.value)} aria-label="Dream type">
            <option value="">All types</option>
            <option value="lucid">Lucid</option>
            <option value="nightmare">Nightmares</option>
            <option value="recurring">Recurring</option>
          </select>
          <select value={filters.theme} onChange={(e) => updateFilter("theme", e.target.value)} aria-label="Theme">
            <option value="">Any theme</option>
            {Object.entries(GROUP_LABELS).map(([group, label]) => (
              <optgroup key={group} label={label}>
                {options?.themes?.filter((t) => t.group === group).map((t) => (
                  <option key={t.slug} value={t.slug}>{t.name}{t.count ? ` (${t.count})` : ""}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <select value={filters.emotion} onChange={(e) => updateFilter("emotion", e.target.value)} aria-label="Emotion">
            <option value="">Any feeling</option>
            {options?.emotions.map((em) => (
              <option key={em.code} value={em.code}>{em.label}</option>
            ))}
          </select>
          <select value={filters.sleep_type} onChange={(e) => updateFilter("sleep_type", e.target.value)} aria-label="Sleep type">
            <option value="">Night or nap</option>
            {options?.sleep_types.map((s) => (
              <option key={s.code} value={s.code}>{s.label}</option>
            ))}
          </select>
        </div>
      </form>

      {hasFilters && (
        <p className="active-filters">
          {filters.q && <span className="tag">“{filters.q}”</span>}
          {filters.tag && <span className="tag">#{filters.tag}</span>}
          {themeName && <span className="tag">{themeName}</span>}
          <button
            className="link-button"
            onClick={() => {
              setSearchText("");
              setSearchParams({});
            }}
          >
            Clear filters
          </button>
        </p>
      )}

      {error && <div className="alert">Couldn't load dreams: {error}</div>}
      {!data && !error && <p className="muted center loading">Loading dreams…</p>}

      {data && data.results.length === 0 && (
        <div className="empty-state">
          <p>
            {hasFilters
              ? "No dreams match these filters yet."
              : mine
              ? "You haven't written down any dreams yet. The best time is right after waking up."
              : "No dreams yet. Yours could be the first."}
          </p>
          <Link to="/publish" className="button">Share a dream</Link>
        </div>
      )}

      <div className="dream-list">
        {data?.results.map((d) => <DreamCard key={d.id} dream={d} />)}
      </div>

      {data && (data.next || data.previous) && (
        <nav className="pagination">
          <button className="button button-ghost" disabled={!data.previous} onClick={() => goToPage(page - 1)}>
            Newer dreams
          </button>
          <span className="muted">Page {page}</span>
          <button className="button button-ghost" disabled={!data.next} onClick={() => goToPage(page + 1)}>
            Older dreams
          </button>
        </nav>
      )}
    </>
  );
}
