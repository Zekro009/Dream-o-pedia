import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { FieldError, FormError } from "../components";
import { usePageTitle } from "../seo";

const GENDERS = [
  ["", "Prefer not to say"],
  ["female", "Female"],
  ["male", "Male"],
  ["non_binary", "Non-binary"],
  ["other", "Other"],
];

export default function Signup() {
  usePageTitle("Sign up");
  const { signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    date_of_birth: "",
    gender: "",
    country: "",
    accept_terms: false,
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const suggestName = useCallback(() => {
    api("/auth/suggest-username/")
      .then(({ username }) => username && setForm((f) => ({ ...f, username })))
      .catch(() => {});
  }, []);

  useEffect(suggestName, [suggestName]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      await signup({ ...form, username: form.username.trim(), email: form.email.trim() });
      navigate(location.state?.from || "/publish");
    } catch (err) {
      setErrors(err.data || {});
      setError(err.status === 400 ? "Please fix the highlighted fields." : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form auth-form" onSubmit={handleSubmit}>
      <h1>Join Dream-o-pedia</h1>
      <p className="muted">
        Reading is free for everyone. An account lets you publish your own dreams.
        You must be 18 or older to sign up.
      </p>
      <FormError error={error} />

      <label htmlFor="username">Pen name</label>
      <div className="input-with-button">
        <input id="username" value={form.username} onChange={set("username")} autoComplete="username"
          required minLength={3} maxLength={30} />
        <button type="button" className="button button-ghost" onClick={suggestName} title="Suggest another pen name">
          🎲 New
        </button>
      </div>
      <p className="hint">
        This is the only name other users will see. Don't use your real name. You can also post
        any dream anonymously.
      </p>
      <FieldError errors={errors} name="username" />
      <label>
        Email <span className="muted small">(never shown to other users)</span>
        <input type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
      </label>
      <FieldError errors={errors} name="email" />
      <label>
        Password
        <input type="password" value={form.password} onChange={set("password")} autoComplete="new-password" minLength={8} required />
      </label>
      <FieldError errors={errors} name="password" />
      <FieldError errors={errors} name="non_field_errors" />
      <label>
        Date of birth
        <input type="date" value={form.date_of_birth} onChange={set("date_of_birth")} required />
      </label>
      <FieldError errors={errors} name="date_of_birth" />

      <details className="optional">
        <summary>Optional details</summary>
        <p className="muted small">
          Never shown to other users. See the <Link to="/privacy" target="_blank">Privacy Policy</Link> for how they're used.
        </p>
        <label>
          Gender
          <select value={form.gender} onChange={set("gender")}>
            {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>
          Country
          <input value={form.country} onChange={set("country")} autoComplete="country-name" />
        </label>
      </details>

      <label className="check">
        <input type="checkbox" checked={form.accept_terms} onChange={set("accept_terms")} />
        <span>
          I'm 18 or older, and I agree to the <Link to="/terms" target="_blank">Terms of Use</Link> and
          the <Link to="/privacy" target="_blank">Privacy Policy</Link>.
        </span>
      </label>
      <FieldError errors={errors} name="accept_terms" />

      <button type="submit" className="button" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
      <p className="muted center">
        Already have an account? <Link to="/login" state={location.state}>Log in</Link>
      </p>
    </form>
  );
}
