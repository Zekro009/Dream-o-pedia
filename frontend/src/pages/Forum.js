import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { timeAgo, VoteButtons } from "../discussion";
import { usePageTitle } from "../seo";

const SORTS = [["hot", "Hot"], ["new", "New"], ["top", "Top"]];

export function useCategories() {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    api("/forum/categories/").then(setCategories).catch(() => {});
  }, []);
  return categories;
}

function ThreadRow({ thread }) {
  return (
    <article className="thread-row">
      <VoteButtons url={`/forum/threads/${thread.id}/vote/`} score={thread.score} myVote={thread.my_vote} />
      <div className="thread-row-main">
        <div className="thread-meta muted small">
          <Link to={`/forum?category=${thread.category}`} className="category-link">{thread.category_name}</Link>
          {" · "}{thread.author || "anonymous"} · {timeAgo(thread.created_at)}
          {thread.is_locked && " · 🔒 locked"}
        </div>
        <h2><Link to={`/forum/t/${thread.id}`}>{thread.title}</Link></h2>
        {thread.body && <p className="thread-excerpt">{thread.body.length > 200 ? thread.body.slice(0, 200).trimEnd() + "…" : thread.body}</p>}
        <Link to={`/forum/t/${thread.id}`} className="muted small comments-link">
          {thread.comment_count ? `${thread.comment_count} comment${thread.comment_count === 1 ? "" : "s"}` : "No replies yet"}
        </Link>
      </div>
    </article>
  );
}

export default function Forum() {
  const categories = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");

  const category = searchParams.get("category") || "";
  const sort = searchParams.get("sort") || "hot";
  const q = searchParams.get("q") || "";
  const page = Number(searchParams.get("page") || 1);
  const current = categories.find((c) => c.slug === category);
  usePageTitle(current ? `${current.name} discussions` : "Discussions", current?.description);

  useEffect(() => {
    setData(null);
    setError(null);
    api("/forum/threads/", { params: { category, sort, q, page } })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [category, sort, q, page]);

  function update(changes) {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("page" in changes)) next.delete("page");
    setSearchParams(next);
  }

  return (
    <div className="forum">
      <section className="forum-head">
        <div>
          <h1>{current ? current.name : "Discussions"}</h1>
          <p className="muted">{current ? current.description : "Talk about dreams, sleep and everything in between."}</p>
        </div>
        <Link to={`/forum/new${category ? `?category=${category}` : ""}`} className="button">Start a thread</Link>
      </section>

      <nav className="category-pills" aria-label="Categories">
        <button className={`chip ${!category ? "on" : ""}`} onClick={() => update({ category: "" })}>All</button>
        {categories.map((c) => (
          <button key={c.slug} className={`chip ${category === c.slug ? "on" : ""}`} onClick={() => update({ category: c.slug })}>
            {c.name}
          </button>
        ))}
      </nav>

      <div className="forum-toolbar">
        <div className="sort-tabs" role="tablist">
          {SORTS.map(([value, label]) => (
            <button key={value} role="tab" aria-selected={sort === value} className={`sort-tab ${sort === value ? "on" : ""}`}
              onClick={() => update({ sort: value === "hot" ? "" : value })}>{label}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); update({ q: searchText.trim() }); }}>
          <input type="search" placeholder="Search discussions" value={searchText}
            onChange={(e) => setSearchText(e.target.value)} aria-label="Search discussions" />
        </form>
      </div>

      {error && <div className="alert">Couldn't load threads: {error}</div>}
      {!data && !error && <p className="muted center">Loading…</p>}
      {data && data.results.length === 0 && (
        <div className="card center">
          <p>{q ? "No threads match your search." : "No threads here yet. Start the first one!"}</p>
          <Link to={`/forum/new${category ? `?category=${category}` : ""}`} className="button">Start a thread</Link>
        </div>
      )}
      <div className="thread-list">
        {data?.results.map((t) => <ThreadRow key={t.id} thread={t} />)}
      </div>
      {data && (data.next || data.previous) && (
        <nav className="pagination">
          <button className="button button-ghost" disabled={!data.previous} onClick={() => update({ page: page - 1 })}>Newer</button>
          <span className="muted">Page {page}</span>
          <button className="button button-ghost" disabled={!data.next} onClick={() => update({ page: page + 1 })}>Older</button>
        </nav>
      )}
    </div>
  );
}
