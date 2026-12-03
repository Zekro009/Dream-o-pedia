import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { FormError } from "../components";
import { usePageTitle } from "../seo";

export default function ForgotPassword() {
  usePageTitle("Forgot password");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api("/auth/password-reset/", { method: "POST", body: { email: email.trim() } });
      setSent(res.detail);
    } catch (err) {
      setError(err.status === 429 ? "Too many requests. Please wait a while and try again." : err.message);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card form auth-form">
        <h1>Check your email</h1>
        <p>{sent}</p>
        <p className="muted small">
          The link expires in 3 days. If nothing arrives within a few minutes, check your spam folder.
        </p>
        <Link to="/login" className="button">Back to log in</Link>
      </div>
    );
  }

  return (
    <form className="card form auth-form" onSubmit={submit}>
      <h1>Forgot your password?</h1>
      <p className="muted">Enter the email you signed up with and we'll send you a link to choose a new one.</p>
      <FormError error={error} />
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      <button type="submit" className="button" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      <p className="muted center"><Link to="/login">Back to log in</Link></p>
    </form>
  );
}
