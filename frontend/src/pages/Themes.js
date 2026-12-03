import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { usePageTitle } from "../seo";

const GROUPS = [
  ["theme", "Themes", "What happens in dreams"],
  ["setting", "Settings", "Where dreams take place"],
  ["character", "Characters", "Who appears in dreams"],
];

export default function Themes() {
  usePageTitle("Browse dreams by theme", "Dreams sorted by theme: being chased, falling, flying, teeth falling out, lucid dreams, nightmares and more.");
  const [themes, setThemes] = useState(null);

  useEffect(() => {
    api("/dream-options/").then((o) => setThemes(o.themes)).catch(() => setThemes([]));
  }, []);

  return (
    <>
      <section className="page-title">
        <h1>Browse by theme</h1>
        <p className="muted">
          Dreams are sorted into themes automatically, based on what they describe. Pick one to
          see everyone's dreams about it.
        </p>
      </section>
      {!themes && <p className="muted center">Loading…</p>}
      {themes && GROUPS.map(([group, title, subtitle]) => {
        const items = themes.filter((t) => t.group === group);
        const max = Math.max(1, ...items.map((t) => t.count));
        return (
          <section key={group} className="card theme-group">
            <h2>{title}</h2>
            <p className="muted small">{subtitle}</p>
            <div className="theme-grid">
              {[...items].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).map((t) => (
                <Link key={t.slug} to={`/?theme=${t.slug}`} className={`theme-tile theme-${group}`}>
                  <span>{t.name}</span>
                  <span className="muted small">{t.count} dream{t.count === 1 ? "" : "s"}</span>
                  <span className="theme-bar" style={{ width: `${(t.count / max) * 100}%` }} />
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
