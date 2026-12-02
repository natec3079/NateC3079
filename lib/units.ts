/**
 * Units and conversion. Pure functions, no database access, so they are easy to unit-test.
 * Conversions are a graph: each row "1 from = factor to" is an edge, usable in both directions.
 * Item-specific rows (e.g. a case of eggs = 30 dozen) apply only to that catalog item.
 */

export const UNITS = ["OZ", "LB", "G", "KG", "EACH", "DOZEN", "BUNCH", "CASE", "QUART"] as const;
export type Unit = (typeof UNITS)[number];

export type ConversionRow = {
  catalogItemId: string | null;
  fromUnit: Unit;
  toUnit: Unit;
  factor: number;
};

export const UNIT_LABELS: Record<Unit, { one: string; many: string }> = {
  OZ: { one: "oz", many: "oz" },
  LB: { one: "lb", many: "lb" },
  G: { one: "g", many: "g" },
  KG: { one: "kg", many: "kg" },
  EACH: { one: "each", many: "each" },
  DOZEN: { one: "dozen", many: "dozen" },
  BUNCH: { one: "bunch", many: "bunches" },
  CASE: { one: "case", many: "cases" },
  QUART: { one: "quart", many: "quarts" },
};

export function unitLabel(unit: Unit, qty = 2): string {
  return qty === 1 ? UNIT_LABELS[unit].one : UNIT_LABELS[unit].many;
}

/** Words chefs and suppliers use for units, mapped to a canonical unit and a multiplier. */
const UNIT_WORDS: Record<string, { unit: Unit; mult?: number }> = {
  lb: { unit: "LB" }, lbs: { unit: "LB" }, pound: { unit: "LB" }, pounds: { unit: "LB" }, "#": { unit: "LB" },
  oz: { unit: "OZ" }, ozs: { unit: "OZ" }, ounce: { unit: "OZ" }, ounces: { unit: "OZ" },
  g: { unit: "G" }, gr: { unit: "G" }, gram: { unit: "G" }, grams: { unit: "G" },
  kg: { unit: "KG" }, kgs: { unit: "KG" }, kilo: { unit: "KG" }, kilos: { unit: "KG" }, kilogram: { unit: "KG" }, kilograms: { unit: "KG" },
  ea: { unit: "EACH" }, each: { unit: "EACH" }, ct: { unit: "EACH" }, count: { unit: "EACH" }, pc: { unit: "EACH" }, pcs: { unit: "EACH" },
  piece: { unit: "EACH" }, pieces: { unit: "EACH" }, head: { unit: "EACH" }, heads: { unit: "EACH" }, bulb: { unit: "EACH" }, bulbs: { unit: "EACH" },
  dozen: { unit: "DOZEN" }, dozens: { unit: "DOZEN" }, doz: { unit: "DOZEN" }, dz: { unit: "DOZEN" },
  bunch: { unit: "BUNCH" }, bunches: { unit: "BUNCH" }, bu: { unit: "BUNCH" }, bn: { unit: "BUNCH" }, bnch: { unit: "BUNCH" },
  case: { unit: "CASE" }, cases: { unit: "CASE" }, cs: { unit: "CASE" }, box: { unit: "CASE" }, boxes: { unit: "CASE" },
  qt: { unit: "QUART" }, qts: { unit: "QUART" }, quart: { unit: "QUART" }, quarts: { unit: "QUART" },
  pt: { unit: "QUART", mult: 0.5 }, pint: { unit: "QUART", mult: 0.5 }, pints: { unit: "QUART", mult: 0.5 },
  gal: { unit: "QUART", mult: 4 }, gallon: { unit: "QUART", mult: 4 }, gallons: { unit: "QUART", mult: 4 },
};

/** Maps a unit word ("lbs", "bunches", "#") to a canonical unit, or null if it isn't a unit. */
export function parseUnitWord(word: string): { unit: Unit; mult: number } | null {
  const hit = UNIT_WORDS[word.toLowerCase().replace(/\.$/, "")];
  return hit ? { unit: hit.unit, mult: hit.mult ?? 1 } : null;
}

export function isUnit(value: unknown): value is Unit {
  return typeof value === "string" && (UNITS as readonly string[]).includes(value);
}

/**
 * Converts qty from one unit to another for a catalog item, using item-specific rows first
 * and global rows otherwise. Finds the shortest chain (e.g. case -> dozen -> each).
 * Returns null when no conversion path exists.
 */
export function convert(
  qty: number,
  from: Unit,
  to: Unit,
  catalogItemId: string | null,
  rows: ConversionRow[],
): number | null {
  if (from === to) return qty;

  // Build adjacency: item-specific rows override global rows for the same unit pair.
  const edges = new Map<Unit, Map<Unit, number>>();
  const add = (a: Unit, b: Unit, f: number, override: boolean) => {
    if (!edges.has(a)) edges.set(a, new Map());
    const m = edges.get(a)!;
    if (override || !m.has(b)) m.set(b, f);
  };
  for (const r of rows) {
    if (r.catalogItemId !== null && r.catalogItemId !== catalogItemId) continue;
    const specific = r.catalogItemId !== null;
    if (!(r.factor > 0)) continue;
    add(r.fromUnit, r.toUnit, r.factor, specific);
    add(r.toUnit, r.fromUnit, 1 / r.factor, specific);
  }

  // Breadth-first search for the shortest path.
  const seen = new Set<Unit>([from]);
  let frontier: Array<{ unit: Unit; factor: number }> = [{ unit: from, factor: 1 }];
  while (frontier.length) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      for (const [u, f] of edges.get(node.unit) ?? []) {
        if (seen.has(u)) continue;
        const factor = node.factor * f;
        if (u === to) return round(qty * factor, 6);
        seen.add(u);
        next.push({ unit: u, factor });
      }
    }
    frontier = next;
  }
  return null;
}

export function round(n: number, digits = 2): number {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

/** Formats a quantity for display: drops trailing zeros (2.50 -> 2.5, 3.00 -> 3). */
export function formatQty(n: number): string {
  return String(round(n, 2));
}
