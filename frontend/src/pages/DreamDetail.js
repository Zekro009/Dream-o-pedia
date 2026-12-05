import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { Author, DreamBadges, formatDate, ThemeChip } from "../components";
import { CommentSection, ReportButton } from "../discussion";
import { usePageTitle } from "../seo";
import { Translatable } from "../translate";

function Rating({ label, value }) {
  if (!value) return null;
  return (
    <div className="stat">
      <span className="muted">{label}</span>
      <span className="dots" aria-label={`${value} out of 5`}>
        {"●".repeat(value)}<span className="dots-empty">{"●".repeat(5 - value)}</span>
      </span>
    </div>
  );
}

export default function DreamDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [dream, setDream] = useState(null);
  const [emotionLabels, setEmotionLabels] = useState({});
  const [error, setError] = useState(null);
  usePageTitle(dream?.title, dream?.content);

  useEffect(() => {
    api(`/dreams/${id}/`)
      .then(setDream)
      .catch((e) => setError(e.status === 404 ? "This dream doesn't exist or is private." : e.message));
    api("/dream-options/")
      .then((o) => setEmotionLabels(Object.fromEntries(o.emotions.map((e) => [e.code, e.label]))))
      .catch(() => {});
  }, [id]);

  async function toggleTheme(slug) {
    const rejected = dream.themes.filter((t) => t.rejected).map((t) => t.slug);
    const next = rejected.includes(slug) ? rejected.filter((s) => s !== slug) : [...rejected, slug];
    try {
      setDream(await api(`/dreams/${id}/`, { method: "PATCH", body: { rejected_themes: next } }));
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this dream permanently? This can't be undone.")) return;
    try {
      await api(`/dreams/${id}/`, { method: "DELETE" });
      navigate("/my-dreams");
    } catch (e) {
      setError(e.message);
    }
  }

  if (error) {
    return (
      <div className="card center">
        <p>{error}</p>
        <Link to="/" className="button">Back to Explore</Link>
      </div>
    );
  }
  if (!dream) return <p className="muted center">Loading…</p>;

  const sleepWindow = [dream.bedtime, dream.wake_time].every(Boolean)
    ? `${dream.bedtime.slice(0, 5)} to ${dream.wake_time.slice(0, 5)}`
    : null;

  return (
    <article className="card dream-detail">
      <DreamBadges dream={dream} />
      <h1>{dream.title}</h1>
      <p className="meta">
        <Author dream={dream} /> · dreamt {formatDate(dream.dream_date)}
        {dream.sleep_type === "nap" ? " during a nap" : ""}
      </p>

      <Translatable text={dream.content} className="dream-content" paragraphs main />

      <div className="stats">
        <Rating label="Vividness" value={dream.vividness} />
        <Rating label="Sleep quality" value={dream.sleep_quality} />
        {sleepWindow && (
          <div className="stat">
            <span className="muted">Slept</span>
            <span>{sleepWindow}</span>
          </div>
        )}
      </div>

      {dream.themes.length > 0 && (
        <div className="themes-box">
          <div className="themes-head">
            <span className="muted small">Detected themes</span>
            {dream.is_owner && <span className="muted small">Wrong one? Click ✕ to remove it.</span>}
          </div>
          <div className="tags">
            {dream.themes.map((t) =>
              dream.is_owner ? (
                <span key={t.slug} className={`theme-chip-wrap ${t.rejected ? "rejected" : ""}`}>
                  <ThemeChip theme={t} />
                  <button className="chip-x" onClick={() => toggleTheme(t.slug)}
                    aria-label={t.rejected ? `Restore ${t.name}` : `Remove ${t.name}`}
                    title={t.rejected ? "Restore" : "Remove"}>{t.rejected ? "↺" : "✕"}</button>
                </span>
              ) : (
                <ThemeChip key={t.slug} theme={t} />
              )
            )}
          </div>
        </div>
      )}

      {dream.emotions.length > 0 && (
        <div className="tags">
          <span className="muted">Felt:</span>
          {dream.emotions.map((e) => (
            <Link key={e} to={`/?emotion=${e}`} className="tag tag-emotion">{emotionLabels[e] || e}</Link>
          ))}
        </div>
      )}
      {dream.tag_names.length > 0 && (
        <div className="tags">
          {dream.tag_names.map((t) => (
            <Link key={t} to={`/?tag=${encodeURIComponent(t)}`} className="tag">#{t}</Link>
          ))}
        </div>
      )}

      {dream.is_owner && (
        <div className="owner-bar">
          <span className="muted">
            {dream.visibility === "private" ? "Only you can see this." : dream.visibility === "anonymous" ? "Shared anonymously." : "Shared publicly."}{" "}
            {dream.research_consent ? "Shared for research (without your pen name)." : "Not shared for research."}
          </span>
          <span>
            <Link to={`/dreams/${dream.id}/edit`} className="button button-ghost">Edit</Link>{" "}
            <button className="button button-danger" onClick={handleDelete}>Delete</button>
          </span>
        </div>
      )}

      {user && !dream.is_owner && (
        <div className="comment-actions"><ReportButton target={{ dream: dream.id }} /></div>
      )}

      {dream.visibility !== "private" && <CommentSection target={{ dream: dream.id }} />}
    </article>
  );
}
