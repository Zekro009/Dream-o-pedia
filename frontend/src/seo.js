import { useEffect } from "react";

const SITE = "Dream-o-pedia";
const DEFAULT_DESCRIPTION =
  "Share your dreams and read dreams from people around the world. Lucid dreams, nightmares, recurring dreams and more.";

function setMeta(selector, attr, value) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

/** Set the browser tab title and description for the current page. */
export function usePageTitle(title, description) {
  useEffect(() => {
    const full = title ? `${title} · ${SITE}` : `${SITE}: share and explore dreams`;
    document.title = full;
    const desc = (description || DEFAULT_DESCRIPTION).replace(/\s+/g, " ").slice(0, 160);
    setMeta('meta[name="description"]', "content", desc);
    setMeta('meta[property="og:title"]', "content", full);
    setMeta('meta[property="og:description"]', "content", desc);
  }, [title, description]);
}
