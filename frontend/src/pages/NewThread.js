import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { FieldError, FormError } from "../components";
import { useCategories } from "./Forum";
import { usePageTitle } from "../seo";

export default function NewThread() {
  usePageTitle("Start a discussion");
  const categories = useCategories();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    category: searchParams.get("category") || "",
    title: "",
    body: "",
    is_anonymous: false,
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const thread = await api("/forum/threads/", { method: "POST", body: form });
      navigate(`/forum/t/${thread.id}`);
    } catch (err) {
      setErrors(err.data || {});
      setError(err.status === 429 ? "You're posting too fast. Please wait a while and try again." :
        err.status === 400 ? "Please fix the highlighted fields." : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h1>Start a discussion</h1>
      <FormError error={error} />
      <label>
        Category
        <select value={form.category} onChange={set("category")} required>
          <option value="">Choose a category…</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </label>
      <FieldError errors={errors} name="category" />
      <label>
        Title
        <input value={form.title} onChange={set("title")} maxLength={300} required placeholder="What do you want to talk about?" />
      </label>
      <FieldError errors={errors} name="title" />
      <label>
        Text <span className="muted small">(optional)</span>
        <textarea rows={8} value={form.body} onChange={set("body")} maxLength={20000} />
      </label>
      <FieldError errors={errors} name="body" />
      <label className="check">
        <input type="checkbox" checked={form.is_anonymous} onChange={set("is_anonymous")} />
        Post anonymously (other users won't see your pen name)
      </label>
      <div className="form-actions">
        <button type="button" className="button button-ghost" onClick={() => navigate(-1)}>Cancel</button>
        <button type="submit" className="button" disabled={busy}>{busy ? "Posting…" : "Post thread"}</button>
      </div>
    </form>
  );
}
