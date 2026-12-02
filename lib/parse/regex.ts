/**
 * Deterministic prep-list line parser. Always runs; the LLM parser only re-reads lines this
 * parser is unsure about. Handles the formats chefs actually type:
 *   "40 lb roma tomatoes", "10 bunches cilantro", "case of eggs", "40# onions",
 *   "1 1/2 lb chives", "½ case apples", "10-12 lb kale", "2 x 25 lb sweet potatoes",
 *   "roma tomatoes 40 lb", "cilantro x10", "eggs - 10 dozen", "3 heads cauliflower".
 */
import { parseUnitWord, type Unit } from "@/lib/units";
import type { ParsedLine } from "@/lib/parse/types";

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, half: 0.5,
};

const UNICODE_FRACTIONS: Record<string, string> = {
  "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8",
};

const NUM = String.raw`\d+(?:\.\d+)?`;
const FRACTION = String.raw`\d+\/\d+`;

/** Parses "40", "1.5", "1/2", "1 1/2" tokens starting at i. Returns value and tokens consumed. */
function readNumber(tokens: string[], i: number): { value: number; used: number } | null {
  const t = tokens[i];
  if (t === undefined) return null;
  const frac = (s: string) => {
    const [n, d] = s.split("/").map(Number);
    return d ? n / d : NaN;
  };
  if (new RegExp(`^${NUM}$`).test(t)) {
    const next = tokens[i + 1];
    if (next && new RegExp(`^${FRACTION}$`).test(next)) return { value: Number(t) + frac(next), used: 2 };
    return { value: Number(t), used: 1 };
  }
  if (new RegExp(`^${FRACTION}$`).test(t)) return { value: frac(t), used: 1 };
  const range = t.match(new RegExp(`^(${NUM})[-–](${NUM})$`));
  if (range) return { value: Number(range[2]), used: 1 }; // order the upper bound
  if (t in NUMBER_WORDS) return { value: NUMBER_WORDS[t], used: 1 };
  return null;
}

function cleanItem(text: string): string {
  return text
    .replace(/^(of|x)\s+/i, "")
    .replace(/[\s,;:\-–]+$/, "")
    .replace(/^[\s,;:\-–]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function regexParse(raw: string): ParsedLine | null {
  let line = raw.trim();
  if (!line) return null;
  // Section headers like "PRODUCE:" or "Dairy:" carry no order.
  if (/^[^\d]{1,40}:$/.test(line)) return null;

  // Bullets and numbering: "- ", "* ", "• ", "1. ", "2) ".
  line = line.replace(/^\s*(?:[-*•·]+|\d+[.)])\s+/, "");

  const notes: string[] = [];
  line = line.replace(/\(([^)]*)\)/g, (_, n: string) => {
    if (n.trim()) notes.push(n.trim());
    return " ";
  });

  const preferences: string[] = [];
  line = line.replace(/\b(certified\s+)?organic\b/gi, () => {
    if (!preferences.includes("Organic")) preferences.push("Organic");
    return " ";
  });

  for (const [u, f] of Object.entries(UNICODE_FRACTIONS)) line = line.replaceAll(u, ` ${f}`);
  let ranged = false;
  line = line
    .replace(new RegExp(`(${NUM})\\s*(?:-|–|to)\\s*(${NUM})`, "gi"), (_, a, b) => {
      ranged = true;
      return `${a}-${b}`;
    })
    .replace(/(\d)\s*#/g, "$1 # ") // 40# -> 40 #
    .replace(/(\d)([a-z]+)/gi, "$1 $2") // 40lb -> 40 lb, 2x -> 2 x
    .replace(/\bx(\d)/gi, "x $1") // x10 -> x 10
    .replace(/\s+/g, " ")
    .trim();

  const tokens = line.split(" ");
  const lower = tokens.map((t) => t.toLowerCase());

  let quantity: number | null = null;
  let unit: Unit | null = null;
  let itemText = "";
  let i = 0;

  // ---- Leading quantity: "2 x 25 lb ...", "40 lb ...", "a case of ...", "10 cucumbers" ----
  const first = readNumber(lower, 0);
  if (first) {
    i = first.used;
    quantity = first.value;
    if (lower[i] === "x") {
      const second = readNumber(lower, i + 1);
      if (second) {
        quantity *= second.value;
        i += 1 + second.used;
      } else {
        i += 1; // "10 x roma tomatoes"
      }
    }
    const u = lower[i] ? parseUnitWord(lower[i]) : null;
    if (u) {
      unit = u.unit;
      quantity *= u.mult;
      i += 1;
    }
    itemText = cleanItem(tokens.slice(i).join(" "));
    // "a" / "an" / "one" with no unit is just an article: "an onion" -> 1 onion is still fine.
  }

  // ---- Leading unit with implied quantity 1: "case of eggs", "dozen eggs", "bunch of thyme" ----
  if (quantity === null) {
    const u = parseUnitWord(lower[0] ?? "");
    if (u && tokens.length > 1) {
      quantity = u.mult;
      unit = u.unit;
      itemText = cleanItem(tokens.slice(1).join(" "));
    }
  }

  // ---- Trailing quantity: "roma tomatoes 40 lb", "cilantro x 10", "eggs - 10 dozen", "squash, 4" ----
  if (quantity === null) {
    const m = line.match(
      new RegExp(`^(.*?)[\\s,:;\\-–]*(?:\\bx\\s*)?((?:${NUM}(?:\\s+${FRACTION})?)|${FRACTION}|${NUM}-${NUM})\\s*([a-z#]+\\.?)?$`, "i"),
    );
    if (m && m[1].trim()) {
      const unitWord = m[3] ? parseUnitWord(m[3]) : null;
      if (!m[3] || unitWord) {
        const n = readNumber(m[2].split(" "), 0);
        if (n) {
          quantity = n.value * (unitWord?.mult ?? 1);
          unit = unitWord?.unit ?? null;
          itemText = cleanItem(m[1]);
        }
      }
    }
  }

  if (quantity === null) itemText = cleanItem(line);
  if (!itemText) {
    return {
      raw, itemText: "", quantity, unit, notes: notes.join("; ") || null, preferences,
      confidence: 0, method: "REGEX",
    };
  }

  let confidence: number;
  if (quantity !== null && unit !== null) confidence = 0.95;
  else if (quantity !== null) confidence = 0.75; // unit resolved from the catalog item later
  else confidence = 0.5; // no quantity at all
  if (ranged) {
    confidence -= 0.05;
    notes.push("range given; using the upper amount");
  }
  if (quantity !== null && !(quantity > 0)) confidence = 0.2;

  return {
    raw,
    itemText,
    quantity: quantity === null ? null : Math.round(quantity * 1000) / 1000,
    unit,
    notes: notes.join("; ") || null,
    preferences,
    confidence,
    method: "REGEX",
  };
}
