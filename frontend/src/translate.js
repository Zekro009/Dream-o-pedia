// Translate dreams, threads and comments on the reader's own device, using the
// browser's built-in Translator and Language Detector (desktop Chrome and Edge).
// Nothing is sent to Dream-o-pedia or any translation service. Where the browser
// has no built-in translator, we point readers to the browser's own Translate.
import React, { useEffect, useState } from "react";

export const READ_LANGUAGES = [
  ["en", "English"],
  ["hi", "हिन्दी (Hindi)"],
  ["ta", "தமிழ் (Tamil)"],
  ["te", "తెలుగు (Telugu)"],
  ["kn", "ಕನ್ನಡ (Kannada)"],
  ["mr", "मराठी (Marathi)"],
  ["bn", "বাংলা (Bengali)"],
  ["es", "Español"],
  ["fr", "Français"],
  ["de", "Deutsch"],
  ["pt", "Português"],
  ["ru", "Русский"],
  ["ar", "العربية"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["zh", "中文"],
];
const LANG_KEY = "dreamopedia_read_lang";
const LANG_EVENT = "dreamopedia-read-lang";

const hasTranslator = () => typeof window !== "undefined" && "Translator" in window;
export const translatorSupported = hasTranslator;

export function languageName(code) {
  return (READ_LANGUAGES.find(([c]) => c === code) || [code, code])[1];
}

function defaultLanguage() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved) return saved;
  } catch {
    /* ignore */
  }
  const browser = (typeof navigator !== "undefined" && navigator.language) || "en";
  const base = browser.split("-")[0].toLowerCase();
  return READ_LANGUAGES.some(([c]) => c === base) ? base : "en";
}

/** The reader's chosen language, shared by every Translate button on the page. */
export function useReadLanguage() {
  const [lang, setLangState] = useState(defaultLanguage);
  useEffect(() => {
    const onChange = (e) => setLangState(e.detail);
    window.addEventListener(LANG_EVENT, onChange);
    return () => window.removeEventListener(LANG_EVENT, onChange);
  }, []);
  const setLang = (code) => {
    try {
      localStorage.setItem(LANG_KEY, code);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent(LANG_EVENT, { detail: code }));
  };
  return [lang, setLang];
}

let detectorPromise = null;
const translators = new Map();
const cache = new Map();

async function detectLanguage(text) {
  if (!("LanguageDetector" in window)) return null;
  try {
    if (!detectorPromise) detectorPromise = window.LanguageDetector.create();
    const detector = await detectorPromise;
    const [best] = await detector.detect(text.slice(0, 1000));
    if (!best || best.detectedLanguage === "und" || best.confidence < 0.4) return null;
    return best.detectedLanguage.split("-")[0];
  } catch {
    detectorPromise = null;
    return null;
  }
}

async function getTranslator(source, target, onProgress) {
  const key = `${source}>${target}`;
  if (!translators.has(key)) {
    const promise = (async () => {
      const availability = await window.Translator.availability({ sourceLanguage: source, targetLanguage: target });
      if (availability === "unavailable") {
        const err = new Error("pair-unavailable");
        err.code = "pair-unavailable";
        throw err;
      }
      return window.Translator.create({
        sourceLanguage: source,
        targetLanguage: target,
        monitor(m) {
          m.addEventListener("downloadprogress", (e) => onProgress?.(e.loaded));
        },
      });
    })();
    translators.set(key, promise);
    promise.catch(() => translators.delete(key));
  }
  return translators.get(key);
}

/**
 * Returns { text, source } or throws an Error with code
 * "same-language" | "pair-unavailable" | "failed".
 */
export async function translateText(text, target, onProgress) {
  const cacheKey = `${target}\u0000${text}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const source = (await detectLanguage(text)) || "en";
  if (source === target) {
    const err = new Error("same-language");
    err.code = "same-language";
    err.source = source;
    throw err;
  }
  const translator = await getTranslator(source, target, onProgress);
  // Paragraph by paragraph keeps the layout and suits the on-device model.
  const parts = text.split(/(\n+)/);
  const out = [];
  for (const part of parts) {
    out.push(part.trim() ? await translator.translate(part) : part);
  }
  const result = { text: out.join(""), source };
  cache.set(cacheKey, result);
  return result;
}

function BrowserTranslateTip() {
  return (
    <p className="hint translate-tip">
      Use your browser's own Translate, which does the whole page including comments. In Chrome on a phone,
      tap <strong>⋮</strong> and choose <strong>Translate</strong>. In Safari, tap <strong>aA</strong>{" "}
      (or the translate icon in the address bar) and choose <strong>Translate</strong>.
    </p>
  );
}

function Paragraphs({ text }) {
  return text.split(/\n+/).map((para, i) => <p key={i}>{para}</p>);
}

/**
 * Text with a Translate control.
 * `paragraphs` renders <p> per paragraph (dreams); otherwise plain text (comments).
 * `main` marks the page's main text: it gets the language picker and, in
 * browsers without a built-in translator, a tip about the browser's Translate.
 */
export function Translatable({ text, className, paragraphs = false, main = false }) {
  const [lang, setLang] = useReadLanguage();
  const [state, setState] = useState({ status: "idle" });
  const [showTip, setShowTip] = useState(false);
  const supported = hasTranslator();

  // A new target language invalidates what's shown.
  useEffect(() => {
    setState((s) => (s.status === "idle" ? s : { status: "idle" }));
  }, [lang, text]);

  async function translate() {
    setState({ status: "working", progress: null });
    try {
      const result = await translateText(text, lang, (p) => setState({ status: "working", progress: p }));
      setState({ status: "done", ...result });
    } catch (err) {
      if (err.code === "same-language") setState({ status: "note", message: `This is already in ${languageName(lang)}.` });
      else if (err.code === "pair-unavailable")
        setState({ status: "unavailable", message: `Your browser can't translate into ${languageName(lang)} here.` });
      else setState({ status: "note", message: "Couldn't translate this. Try again." });
    }
  }

  const shown = state.status === "done" ? state.text : text;
  const body = paragraphs ? <Paragraphs text={shown} /> : shown;

  return (
    <>
      <div className={className} lang={state.status === "done" ? lang : undefined}>{body}</div>
      {(supported || main) && (
        <div className="translate-bar">
          {supported ? (
            <>
              {state.status === "done" ? (
                <>
                  <span className="translate-note">Translated on your device from {languageName(state.source)}.</span>
                  <button type="button" className="link-button small" onClick={() => setState({ status: "idle" })}>
                    Show original
                  </button>
                </>
              ) : (
                <button type="button" className="link-button small" onClick={translate} disabled={state.status === "working"}>
                  {state.status === "working"
                    ? state.progress != null && state.progress < 1
                      ? `Getting ${languageName(lang)} ready… ${Math.round(state.progress * 100)}%`
                      : "Translating…"
                    : `Translate to ${languageName(lang)}`}
                </button>
              )}
              {main && (
                <select className="lang-select small" value={lang} onChange={(e) => setLang(e.target.value)}
                  aria-label="Language to translate into">
                  {READ_LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </select>
              )}
              {(state.status === "note" || state.status === "unavailable") && (
                <span className="translate-note">{state.message}</span>
              )}
              {state.status === "unavailable" && <BrowserTranslateTip />}
            </>
          ) : (
            <>
              <button type="button" className="link-button small" onClick={() => setShowTip((v) => !v)} aria-expanded={showTip}>
                Read in another language
              </button>
              {showTip && <BrowserTranslateTip />}
            </>
          )}
        </div>
      )}
    </>
  );
}
