import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { FormError } from "../components";
import { usePageTitle } from "../seo";

export default function Login() {
  usePageTitle("Log in");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
      navigate(location.state?.from || "/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form auth-form" onSubmit={handleSubmit}>
      <h1>Welcome back</h1>
      {location.state?.from && <p className="muted">Log in to continue.</p>}
      <FormError error={error} />
      <label>
        Pen name or email
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
      </label>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </label>
      <p className="small right"><Link to="/forgot-password">Forgot password?</Link></p>
      <button type="submit" className="button" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      <p className="muted center">
        New here? <Link to="/signup" state={location.state}>Create an account</Link>
      </p>
    </form>
  );
}
