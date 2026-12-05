// Tidies dictated or hastily typed dream text, entirely in the browser.
// Nothing is sent anywhere. Rule-based, so it fixes the mechanical things
// (capitals, spacing, stutters, filler sounds) and leaves wording alone.

// Sounds people make while thinking, not words: safe to drop.
const FILLERS = /(^|[\s,])(?:u+m+|u+h+m*|e+r+m+|e+r{2,}|h+m{2,}|m{3,})(?=[\s,.!?]|$)[,]?/gi;

// Real repeated words in English, which must not be "fixed".
const KEEP_DOUBLES = new Set(["had", "that", "is", "very", "so", "no", "bye", "far", "again", "more", "really", "go", "ha", "na", "hai"]);

export function tidyRules(input) {
  let t = input.replace(/\r\n?/g, "\n");

  // Filler sounds.
  t = t.replace(FILLERS, "$1");

  // Stutters: "the the" -> "the" (one or more repeats).
  t = t.replace(/\b([\p{L}']+)(?:\s+\1\b)+/giu, (match, word) =>
    KEEP_DOUBLES.has(word.toLowerCase()) ? match : word
  );

  // Spacing: collapse runs, no space before punctuation, one space after.
  t = t
    .replace(/[ \t]+/g, " ")
    .replace(/ +([,.!?;:])/g, "$1")
    .replace(/([,;:])(?=[\p{L}])/gu, "$1 ")
    .replace(/([.!?])(?=[A-Za-z])/g, "$1 ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/,{2,}/g, ",")
    .replace(/^[ ,]+/gm, "");

  // English "i" on its own, and its contractions.
  t = t.replace(/\bi\b(?=('m|'ve|'d|'ll|\s|[,.!?;:]|$))/g, "I");

  // Capital letter at the start of each sentence and paragraph.
  t = t.replace(/(^|[.!?]["')\]]?\s+|\n)([a-z])/g, (m, before, ch) => before + ch.toUpperCase());

  // Finish each paragraph with punctuation (Latin script only, so Hindi
  // and Tamil keep their own conventions).
  t = t
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed || !/[A-Za-z0-9]["')\]]?$/.test(trimmed)) return trimmed;
      return trimmed + ".";
    })
    .join("\n");

  return t.trim();
}

/**
 * Rules first; then, where the browser has its own on-device proofreader
 * (some desktop Chrome versions), let it fix grammar too. Still no network.
 */
export async function tidyText(input) {
  let text = tidyRules(input);
  try {
    if (typeof window !== "undefined" && "Proofreader" in window) {
      const availability = await window.Proofreader.availability?.({ expectedInputLanguages: ["en"] });
      if (availability === "available") {
        const proofreader = await window.Proofreader.create({ expectedInputLanguages: ["en"] });
        const result = await proofreader.proofread(text);
        if (result?.correctedInput) text = result.correctedInput;
        proofreader.destroy?.();
      }
    }
  } catch {
    /* keep the rule-based result */
  }
  return text;
}
