import React from "react";
import { Link } from "react-router-dom";

export function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function DreamBadges({ dream }) {
  return (
    <div className="badges">
      {dream.is_lucid && <span className="badge badge-lucid">Lucid</span>}
      {dream.is_nightmare && <span className="badge badge-nightmare">Nightmare</span>}
      {dream.is_recurring && <span className="badge badge-recurring">Recurring</span>}
      {dream.sleep_type === "nap" && <span className="badge">Nap</span>}
      {dream.visibility === "private" && <span className="badge badge-private">Private</span>}
    </div>
  );
}

export function Author({ dream }) {
  return dream.author ? <span>@{dream.author}</span> : <span className="muted">Anonymous dreamer</span>;
}

const GROUP_ICONS = { theme: "✦", setting: "⌂", character: "☺" };

export function ThemeChip({ theme, children, className = "" }) {
  return (
    <Link to={`/?theme=${theme.slug}`} className={`theme-chip theme-${theme.group} ${className}`}
      title={theme.matches ? `Detected from: ${theme.matches.join(", ")}` : undefined}>
      <span aria-hidden="true">{GROUP_ICONS[theme.group]}</span> {theme.name}{children}
    </Link>
  );
}

export function DreamCard({ dream }) {
  const excerpt = dream.content.length > 220 ? dream.content.slice(0, 220).trimEnd() + "…" : dream.content;
  return (
    <article className="card dream-card">
      <DreamBadges dream={dream} />
      <h2>
        <Link to={`/dreams/${dream.id}`}>{dream.title}</Link>
      </h2>
      <p className="meta">
        <Author dream={dream} /> · dreamt {formatDate(dream.dream_date)}
      </p>
      <p className="excerpt">{excerpt}</p>
      {dream.themes?.filter((t) => !t.rejected).length > 0 && (
        <div className="tags">
          {dream.themes.filter((t) => !t.rejected).slice(0, 4).map((t) => <ThemeChip key={t.slug} theme={t} />)}
        </div>
      )}
      {dream.tag_names.length > 0 && (
        <div className="tags">
          {dream.tag_names.map((t) => (
            <Link key={t} to={`/?tag=${encodeURIComponent(t)}`} className="tag">#{t}</Link>
          ))}
        </div>
      )}
      <Link to={`/dreams/${dream.id}`} className="muted small comments-link">
        💬 {dream.comment_count || 0} comment{dream.comment_count === 1 ? "" : "s"}
      </Link>
    </article>
  );
}

export function FieldError({ errors, name }) {
  const msg = errors && errors[name];
  if (!msg) return null;
  return <p className="field-error">{Array.isArray(msg) ? msg.join(" ") : msg}</p>;
}

export function FormError({ error }) {
  if (!error) return null;
  return <div className="alert">{error}</div>;
}
