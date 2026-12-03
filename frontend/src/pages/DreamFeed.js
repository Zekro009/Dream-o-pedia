import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { DreamCard } from "../components";
import { usePageTitle } from "../seo";

const GROUP_LABELS = { theme: "Themes", setting: "Settings", character: "Characters" };

const FILTER_KEYS = ["q", "type", "theme", "emotion", "tag", "sleep_type"];

export default function DreamFeed({ mine = false }) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [options, setOptions] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");

  const page = Number(searchParams.get("page") || 1);
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || ""]));
  const filterKey = searchParams.toString();
  usePageTitle(mine ? "My dreams" : filters.theme && options ? `Dreams about ${((options.themes || []).find((t) => t.slug === filters.theme)?.name || "").toLowerCase()}` : null);

  useEffect(() => {
    api("/dream-options/").then(setOptions).catch(() => {});
  }, []);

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

  return (
    <>
      {mine ? (
        <section className="page-title">
          <h1>My dreams</h1>
          <p className="muted">All your dreams, including private ones.</p>
        </section>
      ) : (
        <section className="hero">
          <h1>Wander into the world of dreams</h1>
          <p>
            Read dreams shared by people around the world, and share your own, under a pen
            name or completely anonymously.
          </p>
          {!user && (
            <p>
              <Link to="/signup" className="button">Join and share a dream</Link>
            </p>
          )}
        </section>
      )}

      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          updateFilter("q", searchText.trim());
        }}
      >
        <input
          type="search"
          placeholder="Search dreams…"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          aria-label="Search dreams"
        />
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
          <option value="">Any emotion</option>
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
        <button type="submit" className="button">Search</button>
      </form>

      {(filters.tag || hasFilters) && (
        <p className="active-filters">
          {filters.tag && <span className="tag">#{filters.tag}</span>}
          {filters.theme && options && (
            <span className="theme-chip">{(options.themes || []).find((t) => t.slug === filters.theme)?.name || filters.theme}</span>
          )}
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

      {!mine && !hasFilters && options?.themes?.some((t) => t.count > 0) && (
        <div className="tags popular-tags">
          <span className="muted">Common themes:</span>
          {[...options.themes].filter((t) => t.count > 0).sort((a, b) => b.count - a.count).slice(0, 8).map((t) => (
            <button key={t.slug} className={`theme-chip theme-${t.group}`} onClick={() => updateFilter("theme", t.slug)}>
              {t.name} <span className="muted">{t.count}</span>
            </button>
          ))}
          <Link to="/themes" className="small">All themes →</Link>
        </div>
      )}

      {!mine && options?.popular_tags.length > 0 && !filters.tag && (
        <div className="tags popular-tags">
          <span className="muted">Popular:</span>
          {options.popular_tags.map((t) => (
            <button key={t} className="tag" onClick={() => updateFilter("tag", t)}>#{t}</button>
          ))}
        </div>
      )}

      {error && <div className="alert">Couldn't load dreams: {error}</div>}
      {!data && !error && <p className="muted center">Loading dreams…</p>}

      {data && data.results.length === 0 && (
        <div className="card center">
          <p>{hasFilters ? "No dreams match these filters." : mine ? "You haven't shared any dreams yet." : "No dreams yet. Be the first to share one!"}</p>
          <Link to="/publish" className="button">Publish a dream</Link>
        </div>
      )}

      <div className="dream-list">
        {data?.results.map((d) => <DreamCard key={d.id} dream={d} />)}
      </div>

      {data && (data.next || data.previous) && (
        <nav className="pagination">
          <button className="button button-ghost" disabled={!data.previous} onClick={() => goToPage(page - 1)}>
            ← Newer
          </button>
          <span className="muted">Page {page}</span>
          <button className="button button-ghost" disabled={!data.next} onClick={() => goToPage(page + 1)}>
            Older →
          </button>
        </nav>
      )}
    </>
  );
}
