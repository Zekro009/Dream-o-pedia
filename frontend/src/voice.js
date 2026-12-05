// Speak-your-dream and tidy-up tools for the dream text box.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { tidyText } from "./tidy";

const Recognition =
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

const LANGUAGES = [
  ["en-IN", "English (India)"],
  ["en-US", "English (US)"],
  ["en-GB", "English (UK)"],
  ["hi-IN", "हिन्दी (Hindi)"],
  ["ta-IN", "தமிழ் (Tamil)"],
];
const LANG_KEY = "dreamopedia_voice_lang";

function savedLang() {
  try {
    return localStorage.getItem(LANG_KEY) || "en-IN";
  } catch {
    return "en-IN";
  }
}

function joinText(base, addition) {
  if (!addition) return base;
  if (!base.trim()) return addition.replace(/^\s+/, "");
  return base.replace(/\s*$/, "") + (/[\n]$/.test(base) ? "" : " ") + addition.replace(/^\s+/, "");
}

/**
 * Browser speech recognition, appended to existing text.
 * Chrome, Edge, Samsung Internet and Safari support it; Firefox doesn't.
 */
function useDictation(value, onChange, lang) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);
  const recRef = useRef(null);
  const wantRef = useRef(false);
  const baseRef = useRef("");
  const valueRef = useRef(value);
  valueRef.current = value;

  const startSession = useCallback(() => {
    const rec = new Recognition();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    baseRef.current = valueRef.current;

    rec.onresult = (event) => {
      let finals = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const r = event.results[i];
        if (r.isFinal) finals += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      onChange(joinText(baseRef.current, (finals + interim).trim()));
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wantRef.current = false;
        setError("Microphone access is blocked. Allow it in your browser's site settings and try again.");
      } else if (e.error === "network") {
        wantRef.current = false;
        setError("Voice typing needs an internet connection.");
      } else if (e.error === "audio-capture") {
        wantRef.current = false;
        setError("No microphone was found.");
      }
      // "no-speech" and "aborted" are normal; onend handles restarting.
    };
    rec.onend = () => {
      // Phones stop listening after a pause; keep going until the user taps stop.
      if (wantRef.current) {
        try {
          startSession();
          return;
        } catch {
          /* fall through */
        }
      }
      recRef.current = null;
      setListening(false);
    };
    recRef.current = rec;
    rec.start();
  }, [lang, onChange]);

  const start = useCallback(() => {
    if (!Recognition) return;
    setError(null);
    wantRef.current = true;
    setListening(true);
    try {
      startSession();
    } catch {
      wantRef.current = false;
      setListening(false);
      setError("Couldn't start voice typing. Try again.");
    }
  }, [startSession]);

  const stop = useCallback(() => {
    wantRef.current = false;
    recRef.current?.stop();
  }, []);

  useEffect(() => () => {
    wantRef.current = false;
    recRef.current?.abort();
  }, []);

  return { supported: Boolean(Recognition), listening, error, start, stop };
}

function TidyCompare({ original, tidied, onUse, onKeep }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal card tidy-modal" role="dialog" aria-modal="true" aria-labelledby="tidy-title">
        <h2 id="tidy-title">Tidied version</h2>
        <p className="muted small">
          Capitals, spacing, repeated words and filler sounds fixed, right here on your device. Check it reads the way you meant.
        </p>
        <GrammarTip />
        <div className="tidy-columns">
          <section>
            <h3>Yours</h3>
            <div className="tidy-text">{original}</div>
          </section>
          <section>
            <h3>Tidied</h3>
            <div className="tidy-text">{tidied}</div>
          </section>
        </div>
        <div className="modal-actions">
          <button type="button" className="button button-ghost" onClick={onKeep}>Keep mine</button>
          <button type="button" className="button" onClick={onUse}>Use tidied version</button>
        </div>
      </div>
    </div>
  );
}

/** Tools shown under the dream text box: speak and tidy up. */
export function DreamTextTools({ value, onChange }) {
  const [lang, setLang] = useState(savedLang);
  const dictation = useDictation(value, onChange, lang);
  const [tidying, setTidying] = useState(false);
  const [tidyError, setTidyError] = useState(null);
  const [compare, setCompare] = useState(null);
  const [undo, setUndo] = useState(null);

  function changeLang(e) {
    setLang(e.target.value);
    try {
      localStorage.setItem(LANG_KEY, e.target.value);
    } catch {
      /* ignore */
    }
  }

  async function tidy() {
    if (dictation.listening) dictation.stop();
    setTidying(true);
    setTidyError(null);
    try {
      const tidied = await tidyText(value);
      if (tidied.trim() === value.trim()) setTidyError("Looks tidy already: nothing to fix. For grammar, see the tip below.");
      else setCompare({ original: value, tidied });
    } catch {
      setTidyError("Couldn't tidy the text. Your dream is unchanged.");
    } finally {
      setTidying(false);
    }
  }

  return (
    <div className="text-tools">
      <div className="text-tools-row">
        {dictation.supported ? (
          dictation.listening ? (
            <button type="button" className="button button-small mic-button listening" onClick={dictation.stop}>
              <span className="mic-dot" aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="button" className="button button-small button-ghost mic-button" onClick={dictation.start}>
              <MicIcon /> Speak your dream
            </button>
          )
        ) : null}
        {dictation.supported && !dictation.listening && (
          <select className="lang-select" value={lang} onChange={changeLang} aria-label="Language you're speaking">
            {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        )}
        {(
          <button type="button" className="button button-small button-ghost" onClick={tidy}
            disabled={tidying || dictation.listening || value.trim().length < 10}>
            {tidying ? "Tidying…" : "Tidy up text"}
          </button>
        )}
        {undo !== null && (
          <button type="button" className="link-button small" onClick={() => { onChange(undo); setUndo(null); }}>
            Undo tidy-up
          </button>
        )}
      </div>
      {dictation.listening && (
        <p className="hint listening-hint" role="status">
          Listening. Tell the dream in your own words; you can pause. Tap Stop when you're done.
        </p>
      )}
      {!dictation.supported && (
        <p className="hint">
          Tip: to speak instead of typing, tap the microphone on your phone's keyboard.
        </p>
      )}
      {dictation.supported && !dictation.listening && !dictation.error && (
        <p className="hint">
          Voice typing uses your browser's speech service (Google in Chrome, Apple in Safari). Dream-o-pedia
          never receives the recording.
        </p>
      )}
      {(dictation.error || tidyError) && (
        <p className={!dictation.error && tidyError.startsWith("Looks tidy") ? "hint" : "field-error"}>
          {dictation.error || tidyError}
        </p>
      )}
      {!dictation.error && tidyError?.startsWith("Looks tidy") && <GrammarTip />}
      {compare && (
        <TidyCompare
          original={compare.original}
          tidied={compare.tidied}
          onKeep={() => setCompare(null)}
          onUse={() => {
            setUndo(compare.original);
            onChange(compare.tidied);
            setCompare(null);
          }}
        />
      )}
    </div>
  );
}

/** Points writers to the grammar check their own keyboard or browser already has. */
function GrammarTip() {
  return (
    <p className="hint">
      For grammar suggestions, turn on your keyboard's grammar and spell check: in Gboard, Settings, then
      Text correction; on iPhone, Settings, General, Keyboard. Mistakes get underlined as you type, on your phone.
    </p>
  );
}

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
