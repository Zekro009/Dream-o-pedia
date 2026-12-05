// Reddit-style building blocks: votes, reports and nested comment threads.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "./api";
import { useAuth } from "./auth";
import { Translatable } from "./translate";

export function timeAgo(iso) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const units = [
    ["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60],
  ];
  for (const [name, size] of units) {
    const n = Math.floor(seconds / size);
    if (n >= 1) return `${n} ${name}${n > 1 ? "s" : ""} ago`;
  }
  return "just now";
}

function useRequireLogin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (user) return true;
    navigate("/login", { state: { from: location.pathname } });
    return false;
  };
}

export function VoteButtons({ url, score, myVote, disabled, onChange, horizontal = false }) {
  const requireLogin = useRequireLogin();
  const [state, setState] = useState({ score, myVote });
  const [busy, setBusy] = useState(false);

  useEffect(() => setState({ score, myVote }), [score, myVote]);

  async function vote(value) {
    if (disabled || busy || !requireLogin()) return;
    const next = state.myVote === value ? 0 : value;
    setBusy(true);
    // Update immediately, then confirm with the server.
    setState((s) => ({ score: s.score - s.myVote + next, myVote: next }));
    try {
      const res = await api(url, { method: "POST", body: { value: next } });
      setState({ score: res.score, myVote: res.my_vote });
      onChange && onChange(res);
    } catch {
      setState({ score, myVote });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`votes ${horizontal ? "votes-row" : ""}`}>
      <button type="button" className={`vote up ${state.myVote === 1 ? "on" : ""}`}
        aria-label="Upvote" aria-pressed={state.myVote === 1} disabled={disabled} onClick={() => vote(1)}>▲</button>
      <span className="vote-score">{state.score}</span>
      <button type="button" className={`vote down ${state.myVote === -1 ? "on" : ""}`}
        aria-label="Downvote" aria-pressed={state.myVote === -1} disabled={disabled} onClick={() => vote(-1)}>▼</button>
    </div>
  );
}

const REPORT_REASONS = [
  ["harassment", "Harassment or hate"],
  ["identifies", "Reveals someone's identity"],
  ["minors", "Sexual content involving minors"],
  ["self_harm", "Someone may be at risk"],
  ["spam", "Spam or advertising"],
  ["other", "Something else"],
];

export function ReportButton({ target }) {
  const requireLogin = useRequireLogin();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  if (done) return <span className="muted small">Reported. Thanks.</span>;
  if (!open) {
    return (
      <button type="button" className="link-button small" onClick={() => requireLogin() && setOpen(true)}>
        Report
      </button>
    );
  }
  async function submit(e) {
    e.preventDefault();
    try {
      await api("/reports/", { method: "POST", body: { ...target, reason, details } });
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <form className="report-form" onSubmit={submit}>
      <select value={reason} onChange={(e) => setReason(e.target.value)} required aria-label="Reason">
        <option value="">Why are you reporting this?</option>
        {REPORT_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <input value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Details (optional)" maxLength={1000} />
      <button type="submit" className="button button-small">Send report</button>
      <button type="button" className="link-button small" onClick={() => setOpen(false)}>Cancel</button>
      {error && <span className="field-error">{error}</span>}
    </form>
  );
}

export function AuthorLine({ item, children }) {
  return (
    <div className="author-line">
      {item.author ? <span className="author">{item.author}</span> : <span className="muted">{item.body === "[deleted]" || item.body === "[removed]" ? item.body : "anonymous"}</span>}
      {item.is_op && <span className="op-badge" title="Original poster">OP</span>}
      <span className="muted">· {timeAgo(item.created_at)}</span>
      {item.edited_at && <span className="muted">· edited</span>}
      {children}
    </div>
  );
}

function CommentForm({ target, parent, onPosted, onCancel, autoFocus, initial = "", submitLabel = "Comment", commentId }) {
  const [body, setBody] = useState(initial);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = commentId
        ? await api(`/comments/${commentId}/`, { method: "PATCH", body: { body } })
        : await api("/comments/", { method: "POST", body: { ...target, parent: parent || null, body, is_anonymous: anonymous } });
      setBody("");
      onPosted(saved);
    } catch (err) {
      const d = err.data || {};
      setError(d.body?.[0] || d.non_field_errors?.[0] || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      <textarea rows={parent || commentId ? 3 : 4} value={body} onChange={(e) => setBody(e.target.value)}
        placeholder={parent ? "Write a reply…" : "What are your thoughts?"} autoFocus={autoFocus} required maxLength={20000} />
      {error && <p className="field-error">{error}</p>}
      <div className="comment-form-actions">
        {!commentId && (
          <label className="check small">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            Post anonymously
          </label>
        )}
        <span>
          {onCancel && <button type="button" className="link-button" onClick={onCancel}>Cancel</button>}{" "}
          <button type="submit" className="button button-small" disabled={busy || !body.trim()}>
            {busy ? "Posting…" : submitLabel}
          </button>
        </span>
      </div>
    </form>
  );
}

function CommentNode({ comment, childrenOf, target, locked, onAdded, onUpdated, depth }) {
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const replies = childrenOf(comment.id);
  const hidden = comment.body === "[deleted]" || comment.body === "[removed]";

  async function remove() {
    if (!window.confirm("Delete this comment?")) return;
    await api(`/comments/${comment.id}/`, { method: "DELETE" });
    onUpdated({ ...comment, body: "[deleted]", author: null, is_owner: false, is_op: false });
  }

  return (
    <div className={`comment depth-${Math.min(depth, 6)}`}>
      <div className="comment-head">
        <button type="button" className="collapse" onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand" : "Collapse"}>{collapsed ? "[+]" : "[–]"}</button>
        <AuthorLine item={comment}>
          {collapsed && replies.length > 0 && <span className="muted">· {replies.length} more</span>}
        </AuthorLine>
      </div>
      {!collapsed && (
        <div className="comment-main">
          {editing ? (
            <CommentForm commentId={comment.id} initial={comment.body} submitLabel="Save" autoFocus
              onCancel={() => setEditing(false)} onPosted={(c) => { onUpdated(c); setEditing(false); }} />
          ) : (
            hidden
              ? <div className="comment-body muted">{comment.body}</div>
              : <Translatable text={comment.body} className="comment-body" />
          )}
          {!hidden && !editing && (
            <div className="comment-actions">
              <VoteButtons horizontal url={`/comments/${comment.id}/vote/`} score={comment.score} myVote={comment.my_vote} />
              {!locked && <button type="button" className="link-button small" onClick={() => requireLogin() && setReplying(!replying)}>Reply</button>}
              {comment.is_owner && <button type="button" className="link-button small" onClick={() => setEditing(true)}>Edit</button>}
              {comment.is_owner && <button type="button" className="link-button small" onClick={remove}>Delete</button>}
              {user && !comment.is_owner && <ReportButton target={{ comment: comment.id }} />}
            </div>
          )}
          {replying && (
            <CommentForm target={target} parent={comment.id} autoFocus onCancel={() => setReplying(false)}
              submitLabel="Reply" onPosted={(c) => { onAdded(c); setReplying(false); }} />
          )}
          {replies.map((r) => (
            <CommentNode key={r.id} comment={r} childrenOf={childrenOf} target={target} locked={locked}
              onAdded={onAdded} onUpdated={onUpdated} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Full discussion for a thread or a dream. `target` is {thread: id} or {dream: id}. */
export function CommentSection({ target, locked = false, onCountChange }) {
  const { user } = useAuth();
  const [comments, setComments] = useState(null);
  const [sort, setSort] = useState("top");
  const [error, setError] = useState(null);
  const key = target.thread ? `thread=${target.thread}` : `dream=${target.dream}`;

  useEffect(() => {
    setComments(null);
    api(`/comments/?${key}`, { params: { sort } }).then(setComments).catch((e) => setError(e.message));
  }, [key, sort]);

  const childrenOf = useMemo(() => {
    const map = {};
    (comments || []).forEach((c) => (map[c.parent || "root"] ||= []).push(c));
    return (id) => map[id || "root"] || [];
  }, [comments]);

  const onAdded = useCallback((c) => setComments((list) => [c, ...(list || [])]), []);
  const onUpdated = useCallback((c) => setComments((list) => list.map((x) => (x.id === c.id ? { ...x, ...c } : x))), []);

  const visibleCount = (comments || []).filter((c) => c.body !== "[deleted]" && c.body !== "[removed]").length;
  useEffect(() => { comments && onCountChange && onCountChange(visibleCount); }, [visibleCount, comments, onCountChange]);

  return (
    <section className="discussion">
      <div className="discussion-head">
        <h2>{comments ? `${visibleCount} comment${visibleCount === 1 ? "" : "s"}` : "Comments"}</h2>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort comments">
          <option value="top">Top</option>
          <option value="new">New</option>
        </select>
      </div>
      {locked ? (
        <p className="muted">This discussion is locked.</p>
      ) : user ? (
        <CommentForm target={target} onPosted={onAdded} />
      ) : (
        <LoginToComment />
      )}
      {error && <div className="alert">{error}</div>}
      {!comments && !error && <p className="muted">Loading comments…</p>}
      {comments && comments.length === 0 && <p className="muted">No comments yet. Start the conversation.</p>}
      {comments && childrenOf(null).map((c) => (
        <CommentNode key={c.id} comment={c} childrenOf={childrenOf} target={target} locked={locked}
          onAdded={onAdded} onUpdated={onUpdated} depth={0} />
      ))}
    </section>
  );
}

function LoginToComment() {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <div className="login-prompt">
      <span className="muted">Log in or sign up to join the discussion.</span>
      <button className="button button-small" onClick={() => navigate("/login", { state: { from: location.pathname } })}>Log in</button>
    </div>
  );
}
