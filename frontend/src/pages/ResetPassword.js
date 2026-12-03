import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, setToken } from "../api";
import { FieldError, FormError } from "../components";
import { usePageTitle } from "../seo";

export default function ResetPassword() {
  usePageTitle("Choose a new password");
  const { uid, token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const res = await api("/auth/password-reset/confirm/", {
        method: "POST",
        body: { uid, token, new_password: password },
      });
      setToken(res.token);
      // Full reload so the whole app picks up the signed-in user.
      window.location.assign("/my-dreams");
    } catch (err) {
      setErrors(err.data || {});
      setError(err.data?.new_password ? null : err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card form auth-form" onSubmit={submit}>
      <h1>Choose a new password</h1>
      <FormError error={error} />
      {error && <p className="center"><Link to="/forgot-password">Request a new link</Link></p>}
      <label>
        New password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password" minLength={8} required />
      </label>
      <FieldError errors={errors} name="new_password" />
      <button type="submit" className="button" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
      <p className="muted center"><button type="button" className="link-button" onClick={() => navigate("/login")}>Back to log in</button></p>
    </form>
  );
}
