/**
 * Text normalization shared by catalog synonyms and prep-list lines.
 * Both sides go through the same function, so exact lookups stay consistent.
 */

const STOPWORDS = new Set([
  "of", "the", "a", "an", "fresh", "local", "some", "about", "approx", "approximately",
  "please", "for", "and", "x", "ish", "lg", "large", "med", "medium", "sm", "small",
]);

/** Words that look plural but aren't (or whose singular we don't want). */
const NO_SINGULAR = new Set(["brussels", "asparagus", "hummus", "molasses", "swiss", "greens", "chives", "bok", "choy"]);

export function singularize(word: string): string {
  if (word.length <= 3 || NO_SINGULAR.has(word)) return word;
  if (word.endsWith("ies")) return word.slice(0, -3) + "y"; // berries -> berry
  if (word.endsWith("oes")) return word.slice(0, -2); // tomatoes -> tomato
  if (/(ch|sh|x|ss)es$/.test(word)) return word.slice(0, -2); // bunches -> bunch
  if (word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us")) return word.slice(0, -1);
  return word;
}

/** Lowercase, strip accents and punctuation, drop stopwords, singularize each word. */
export function normalizeText(input: string): string {
  return tokens(input).join(" ");
}

export function tokens(input: string): string[] {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // jalapeño -> jalapeno
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map(singularize);
}

/** Jaro-Winkler similarity in [0, 1]. */
export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatch = new Array<boolean>(a.length).fill(false);
  const bMatch = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(i + range + 1, b.length);
    for (let j = lo; j < hi; j++) {
      if (bMatch[j] || a[i] !== b[j]) continue;
      aMatch[i] = bMatch[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatch[i]) continue;
    while (!bMatch[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  const m = matches;
  const jaro = (m / a.length + m / b.length + (m - transpositions / 2) / m) / 3;
  let prefix = 0;
  while (prefix < 4 && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}
