/**
 * In-memory catalog index and item resolution (pure; loaded from the database by lib/catalog.ts).
 */
import { jaroWinkler, normalizeText } from "@/lib/normalize";
import type { ConversionRow, Unit } from "@/lib/units";

export type CatalogEntry = {
  id: string;
  name: string;
  category: string;
  baseUnit: Unit;
  parentId: string | null;
  synonyms: string[];
};

export type CatalogIndex = {
  items: Map<string, CatalogEntry>;
  /** normalized synonym -> item id */
  bySynonym: Map<string, string>;
  conversions: ConversionRow[];
};

export type ItemMatch = {
  itemId: string;
  confidence: number;
  method: "exact" | "phrase" | "fuzzy";
  matchedTerm: string;
};

export function buildIndex(items: CatalogEntry[], conversions: ConversionRow[]): CatalogIndex {
  const index: CatalogIndex = { items: new Map(), bySynonym: new Map(), conversions };
  for (const item of items) {
    index.items.set(item.id, item);
    for (const term of [item.name, ...item.synonyms]) {
      const key = normalizeText(term);
      // First writer wins, so a variety's synonym never overwrites its own canonical entry.
      if (key && !index.bySynonym.has(key)) index.bySynonym.set(key, item.id);
    }
  }
  return index;
}

const FUZZY_THRESHOLD = 0.88;

/**
 * Resolves free text ("heirloom roma tomatoes") to a catalog item.
 * 1) exact normalized synonym, 2) the longest phrase inside the text that is a synonym,
 * 3) fuzzy Jaro-Winkler against all synonyms (catches typos like "cilantor").
 */
export function resolveItem(text: string, index: CatalogIndex): ItemMatch | null {
  const norm = normalizeText(text);
  if (!norm) return null;

  const exact = index.bySynonym.get(norm);
  if (exact) return { itemId: exact, confidence: 1, method: "exact", matchedTerm: norm };

  const words = norm.split(" ");
  for (let len = words.length - 1; len >= 1; len--) {
    // Prefer phrases at the end ("organic roma tomato"), then anywhere.
    for (let start = words.length - len; start >= 0; start--) {
      const phrase = words.slice(start, start + len).join(" ");
      const id = index.bySynonym.get(phrase);
      if (id) {
        return { itemId: id, confidence: 0.75 + 0.2 * (len / words.length), method: "phrase", matchedTerm: phrase };
      }
    }
  }

  let best: ItemMatch | null = null;
  for (const [term, id] of index.bySynonym) {
    const sim = Math.max(jaroWinkler(norm, term), ...words.map((w) => (w.length >= 4 ? jaroWinkler(w, term) : 0)));
    if (sim >= FUZZY_THRESHOLD && (!best || sim * 0.9 > best.confidence)) {
      best = { itemId: id, confidence: sim * 0.9, method: "fuzzy", matchedTerm: term };
    }
  }
  return best;
}

/** Item ids that satisfy a request exactly: the item itself, plus its varieties if it is a parent. */
export function exactItemIds(itemId: string, index: CatalogIndex): Set<string> {
  const ids = new Set([itemId]);
  for (const item of index.items.values()) if (item.parentId === itemId) ids.add(item.id);
  return ids;
}

/** Close substitutes: the parent and sibling varieties of a variety. */
export function substituteItemIds(itemId: string, index: CatalogIndex): Set<string> {
  const item = index.items.get(itemId);
  const subs = new Set<string>();
  if (!item?.parentId) return subs;
  subs.add(item.parentId);
  for (const other of index.items.values()) {
    if (other.parentId === item.parentId && other.id !== itemId) subs.add(other.id);
  }
  return subs;
}
