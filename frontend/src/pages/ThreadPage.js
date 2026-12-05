import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { AuthorLine, CommentSection, ReportButton, VoteButtons } from "../discussion";
import { usePageTitle } from "../seo";
import { Translatable } from "../translate";

export default function ThreadPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [thread, setThread] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: "", body: "" });
  usePageTitle(thread?.title, thread?.body);

  useEffect(() => {
    api(`/forum/threads/${id}/`)
      .then(setThread)
      .catch((e) => setError(e.status === 404 ? "This thread doesn't exist." : e.message));
  }, [id]);

  async function save(e) {
    e.preventDefault();
    try {
      setThread(await api(`/forum/threads/${id}/`, { method: "PATCH", body: draft }));
      setEditing(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this thread? Comments will stay visible.")) return;
    await api(`/forum/threads/${id}/`, { method: "DELETE" });
    setThread(await api(`/forum/threads/${id}/`));
  }

  if (error) {
    return (
      <div className="card center">
        <p>{error}</p>
        <Link to="/forum" className="button">Back to discussions</Link>
      </div>
    );
  }
  if (!thread) return <p className="muted center">Loading…</p>;

  const hidden = thread.body === "[deleted]" || thread.body === "[removed]";

  return (
    <>
      <p className="breadcrumb small">
        <Link to="/forum">Discussions</Link> › <Link to={`/forum?category=${thread.category}`}>{thread.category_name}</Link>
      </p>
      <article className="card thread-page">
        <div className="thread-row">
          <VoteButtons url={`/forum/threads/${thread.id}/vote/`} score={thread.score} myVote={thread.my_vote} disabled={hidden} />
          <div className="thread-row-main">
            <AuthorLine item={thread} />
            {editing ? (
              <form className="form" onSubmit={save}>
                <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={300} required />
                <textarea rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
                <div className="form-actions">
                  <button type="button" className="button button-ghost" onClick={() => setEditing(false)}>Cancel</button>
                  <button type="submit" className="button">Save</button>
                </div>
              </form>
            ) : (
              <>
                <h1>{thread.title}</h1>
                {thread.body && (hidden
                  ? <div className="thread-body muted">{thread.body}</div>
                  : <Translatable text={thread.body} className="thread-body" main />)}
              </>
            )}
            {!editing && !hidden && (
              <div className="comment-actions">
                {thread.is_owner && (
                  <>
                    <button className="link-button small" onClick={() => { setDraft({ title: thread.title, body: thread.body }); setEditing(true); }}>Edit</button>
                    <button className="link-button small" onClick={remove}>Delete</button>
                  </>
                )}
                {user && !thread.is_owner && <ReportButton target={{ thread: thread.id }} />}
              </div>
            )}
          </div>
        </div>
        <CommentSection target={{ thread: thread.id }} locked={thread.is_locked || hidden} />
      </article>
    </>
  );
}
