import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, setToken } from "../api";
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

export default function Account() {
  usePageTitle("Your account");
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [password, setPassword] = useState("");
  const [deleteErrors, setDeleteErrors] = useState({});
  const [deleting, setDeleting] = useState(false);
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaved, setPwSaved] = useState(false);

  async function changePassword(e) {
    e.preventDefault();
    setPwErrors({});
    setPwSaved(false);
    try {
      const res = await api("/auth/change-password/", { method: "POST", body: pw });
      setToken(res.token);
      setPw({ current_password: "", new_password: "" });
      setPwSaved(true);
    } catch (err) {
      setPwErrors(err.data || {});
    }
  }

  useEffect(() => {
    api("/auth/me/").then(setProfile).catch((e) => setError(e.message));
  }, []);

  const set = (field) => (e) => {
    setSaved(false);
    setProfile((p) => ({ ...p, [field]: e.target.value }));
  };

  async function saveProfile(e) {
    e.preventDefault();
    setError(null);
    try {
      const { gender, country, bio } = profile;
      setProfile(await api("/auth/me/", { method: "PATCH", body: { gender, country, bio } }));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteAccount(e) {
    e.preventDefault();
    if (!window.confirm("Delete your account and all your dreams permanently? This can't be undone.")) return;
    setDeleting(true);
    setDeleteErrors({});
    try {
      await api("/auth/me/", { method: "DELETE", body: { password } });
      setToken(null);
      window.location.assign("/");
    } catch (err) {
      setDeleteErrors(err.data || {});
      setDeleting(false);
    }
  }

  if (!profile) return error ? <FormError error={error} /> : <p className="muted center">Loading…</p>;

  return (
    <>
      <form className="card form" onSubmit={saveProfile}>
        <h1>Your account</h1>
        <p>
          Pen name: <strong>{user.username}</strong>
          <br />
          Email: {profile.email} <span className="muted small">(private)</span>
        </p>
        <FormError error={error} />
        <fieldset>
          <legend>Optional details</legend>
          <p className="hint">Never shown to other users. You can clear these at any time.</p>
          <label>
            Gender
            <select value={profile.gender} onChange={set("gender")}>
              {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>
            Country
            <input value={profile.country} onChange={set("country")} />
          </label>
          <label>
            About you <span className="muted small">(optional, e.g. sleep habits)</span>
            <textarea rows={3} value={profile.bio} onChange={set("bio")} maxLength={1000} />
          </label>
        </fieldset>
        <div className="form-actions">
          {saved && <span className="muted">Saved ✓</span>}
          <button type="submit" className="button">Save</button>
        </div>
      </form>

      <div className="card">
        <h2>Your dreams</h2>
        <p className="muted">
          Edit or delete any of your dreams from its page.
        </p>
        <button className="button button-ghost" onClick={() => navigate("/my-dreams")}>Go to my dreams</button>
      </div>

      <form className="card form" onSubmit={changePassword}>
        <h2>Change password</h2>
        <label>
          Current password
          <input type="password" value={pw.current_password} autoComplete="current-password" required
            onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
        </label>
        <FieldError errors={pwErrors} name="current_password" />
        <label>
          New password
          <input type="password" value={pw.new_password} autoComplete="new-password" minLength={8} required
            onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
        </label>
        <FieldError errors={pwErrors} name="new_password" />
        <div className="form-actions">
          {pwSaved && <span className="muted">Password changed ✓ Other devices have been signed out.</span>}
          <button type="submit" className="button">Change password</button>
        </div>
      </form>

      <form className="card form danger-zone" onSubmit={deleteAccount}>
        <h2>Delete account</h2>
        <p className="muted">
          This permanently deletes your account and every dream you've posted. Copies of dreams
          already shared for research in de-identified form can't be recalled. See the{" "}
          <Link to="/privacy">Privacy Policy</Link>.
        </p>
        <label>
          Confirm your password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password" required />
        </label>
        <FieldError errors={deleteErrors} name="password" />
        <div className="form-actions">
          <button type="submit" className="button button-danger" disabled={deleting}>
            {deleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </form>
    </>
  );
}
