import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { FieldError, FormError } from "../components";
import { usePageTitle } from "../seo";
import { DreamTextTools } from "../voice";

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const EMPTY = {
  title: "",
  content: "",
  dream_date: today(),
  sleep_type: "night",
  bedtime: "",
  wake_time: "",
  sleep_quality: "",
  is_lucid: false,
  is_nightmare: false,
  is_recurring: false,
  vividness: "",
  emotions: [],
  tags: "",
  visibility: "public",
  research_consent: false,
};

function RatingPicker({ name, value, onChange, low, high }) {
  return (
    <div className="rating-picker">
      <span className="muted small">{low}</span>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          className={`rating-dot ${Number(value) >= n ? "on" : ""}`}
          aria-label={`${name}: ${n} of 5`}
          aria-pressed={Number(value) === n}
          onClick={() => onChange(Number(value) === n ? "" : n)}
        >
          {n}
        </button>
      ))}
      <span className="muted small">{high}</span>
    </div>
  );
}

export default function DreamForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  usePageTitle(editing ? "Edit dream" : "Publish a dream");
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [options, setOptions] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  const [askConsent, setAskConsent] = useState(false);

  useEffect(() => {
    api("/dream-options/").then(setOptions).catch(() => {});
  }, []);

  useEffect(() => {
    if (!editing) return;
    api(`/dreams/${id}/`)
      .then((d) => {
        if (!d.is_owner) {
          navigate(`/dreams/${id}`, { replace: true });
          return;
        }
        setForm({
          ...EMPTY,
          ...d,
          bedtime: d.bedtime?.slice(0, 5) || "",
          wake_time: d.wake_time?.slice(0, 5) || "",
          sleep_quality: d.sleep_quality || "",
          vividness: d.vividness || "",
          tags: d.tag_names.join(", "),
        });
        setLoaded(true);
      })
      .catch((e) => setFormError(e.message));
  }, [editing, id, navigate]);

  const set = (field) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
  };

  function toggleEmotion(code) {
    setForm((f) => ({
      ...f,
      emotions: f.emotions.includes(code) ? f.emotions.filter((c) => c !== code) : [...f.emotions, code],
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (editing) save(form.research_consent);
    else setAskConsent(true);
  }

  async function save(researchConsent) {
    setAskConsent(false);
    setSaving(true);
    setErrors({});
    setFormError(null);
    const body = {
      ...form,
      research_consent: researchConsent,
      bedtime: form.bedtime || null,
      wake_time: form.wake_time || null,
      sleep_quality: form.sleep_quality || null,
      vividness: form.vividness || null,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    try {
      const saved = await api(editing ? `/dreams/${id}/` : "/dreams/", {
        method: editing ? "PATCH" : "POST",
        body,
      });
      navigate(`/dreams/${saved.id}`);
    } catch (err) {
      setErrors(err.data || {});
      setFormError(err.status === 400 ? "Please fix the highlighted fields." : err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return formError ? <FormError error={formError} /> : <p className="muted center">Loading…</p>;

  return (
    <form className="card form dream-form" onSubmit={handleSubmit}>
      <h1>{editing ? "Edit your dream" : "Publish a dream"}</h1>
      <p className="muted">
        Write it down as soon as you can after waking. Every field except the title and the
        dream itself is optional, but the more you add, the easier it is to spot patterns in your dreams.
      </p>
      <FormError error={formError} />

      <fieldset>
        <legend>The dream</legend>
        <label>
          Title
          <input value={form.title} onChange={set("title")} maxLength={200} required placeholder="e.g. The library under the sea" />
        </label>
        <FieldError errors={errors} name="title" />
        <label>
          What happened?
          <textarea value={form.content} onChange={set("content")} rows={9} required
            spellCheck autoCapitalize="sentences" autoCorrect="on"
            placeholder="Describe the dream, or tap Speak your dream and tell it out loud: places, people, what you did, how it felt." />
        </label>
        <DreamTextTools
          value={form.content}
          onChange={(text) => setForm((f) => ({ ...f, content: text }))}
        />
        <FieldError errors={errors} name="content" />
      </fieldset>

      <fieldset>
        <legend>Your sleep</legend>
        <div className="row">
          <label>
            Date of the night / nap
            <input type="date" value={form.dream_date} max={today()} onChange={set("dream_date")} required />
          </label>
          <label>
            Sleep type
            <select value={form.sleep_type} onChange={set("sleep_type")}>
              {(options?.sleep_types || [{ code: "night", label: "Night sleep" }, { code: "nap", label: "Nap" }]).map((s) => (
                <option key={s.code} value={s.code}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
        <FieldError errors={errors} name="dream_date" />
        <div className="row">
          <label>
            Went to sleep at
            <input type="time" value={form.bedtime} onChange={set("bedtime")} />
          </label>
          <label>
            Woke up at
            <input type="time" value={form.wake_time} onChange={set("wake_time")} />
          </label>
        </div>
        <div className="label">Sleep quality</div>
        <RatingPicker name="Sleep quality" value={form.sleep_quality} low="Poor" high="Great"
          onChange={(v) => setForm((f) => ({ ...f, sleep_quality: v }))} />
      </fieldset>

      <fieldset>
        <legend>About the dream</legend>
        <div className="checks">
          <label className="check"><input type="checkbox" checked={form.is_lucid} onChange={set("is_lucid")} /> Lucid (I knew I was dreaming)</label>
          <label className="check"><input type="checkbox" checked={form.is_nightmare} onChange={set("is_nightmare")} /> Nightmare</label>
          <label className="check"><input type="checkbox" checked={form.is_recurring} onChange={set("is_recurring")} /> Recurring dream</label>
        </div>
        <div className="label">Vividness</div>
        <RatingPicker name="Vividness" value={form.vividness} low="Faint" high="Vivid"
          onChange={(v) => setForm((f) => ({ ...f, vividness: v }))} />
        <FieldError errors={errors} name="vividness" />

        <div className="label">Emotions you felt</div>
        <div className="chips">
          {options?.emotions.map((em) => (
            <button type="button" key={em.code}
              className={`chip ${form.emotions.includes(em.code) ? "on" : ""}`}
              aria-pressed={form.emotions.includes(em.code)}
              onClick={() => toggleEmotion(em.code)}>
              {em.label}
            </button>
          ))}
        </div>
        <FieldError errors={errors} name="emotions" />

        <label>
          Tags <span className="muted small">(comma-separated, e.g. flying, ocean, school)</span>
          <input value={form.tags} onChange={set("tags")} placeholder="flying, ocean" />
        </label>
        <FieldError errors={errors} name="tags" />
      </fieldset>

      <fieldset>
        <legend>Privacy</legend>
        <p className="hint">
          Controls what other users see. The site team can always see who posted a dream.{" "}
          <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>
        </p>
        {(options?.visibility || []).map((v) => (
          <label key={v.code} className="check">
            <input type="radio" name="visibility" value={v.code} checked={form.visibility === v.code} onChange={set("visibility")} />
            {v.label}
          </label>
        ))}
        {editing && (
        <label className="check consent">
          <input type="checkbox" checked={form.research_consent} onChange={set("research_consent")} />
          <span>
            Optional: allow this dream to be used for dream research, without your pen name or
            other details that identify you.
          </span>
        </label>
        )}
      </fieldset>

      {askConsent && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="consent-title">
            <h2 id="consent-title">One last question</h2>
            <p>
              Can this dream be used for <strong>dream research</strong>? It would be included
              without your pen name, email or anything else that identifies you.
            </p>
            <p className="muted small">
              Your answer doesn't change anything else. Your dream is published either way, and
              you can change this later by editing the dream.{" "}
              <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>
            </p>
            <div className="modal-actions">
              <button type="button" className="button button-ghost" onClick={() => save(false)}>No, don't use it</button>
              <button type="button" className="button" onClick={() => save(true)}>Yes, it can be used</button>
            </div>
            <button type="button" className="link-button small modal-close" onClick={() => setAskConsent(false)}>
              Back to editing
            </button>
          </div>
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="button button-ghost" onClick={() => navigate(-1)}>Cancel</button>
        <button type="submit" className="button" disabled={saving}>
          {saving ? "Saving…" : editing ? "Save changes" : "Publish dream"}
        </button>
      </div>
    </form>
  );
}
