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

export function ThemeChip({ theme, children, className = "" }) {
  return (
    <Link to={`/?theme=${theme.slug}`} className={`theme-chip theme-${theme.group} ${className}`}
      title={theme.matches ? `Detected from: ${theme.matches.join(", ")}` : undefined}>
      {theme.name}{children}
    </Link>
  );
}

function dateParts(iso) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return {
    day: d,
    month: date.toLocaleDateString(undefined, { month: "short" }),
    year: y,
  };
}

/** A dream in a list, styled like a journal entry: date on the side, dream text in the serif. */
export function DreamCard({ dream }) {
  const excerpt = dream.content.length > 260 ? dream.content.slice(0, 260).replace(/\s\S*$/, "") + "…" : dream.content;
  const { day, month, year } = dateParts(dream.dream_date);
  const themes = (dream.themes || []).filter((t) => !t.rejected).slice(0, 3);
  const thisYear = new Date().getFullYear();
  return (
    <article className="entry">
      <time className="entry-date" dateTime={dream.dream_date}>
        <span className="entry-day">{day}</span>
        <span className="entry-month">{month}{year !== thisYear ? ` ${year}` : ""}</span>
      </time>
      <div className="entry-body">
        <DreamBadges dream={dream} />
        <h2 className="entry-title">
          <Link to={`/dreams/${dream.id}`}>{dream.title}</Link>
        </h2>
        <p className="entry-text">{excerpt}</p>
        <div className="entry-foot">
          <Author dream={dream} />
          {themes.map((t) => <ThemeChip key={t.slug} theme={t} />)}
          <Link to={`/dreams/${dream.id}`} className="entry-comments">
            {dream.comment_count ? `${dream.comment_count} comment${dream.comment_count === 1 ? "" : "s"}` : "Reply"}
          </Link>
        </div>
      </div>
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
