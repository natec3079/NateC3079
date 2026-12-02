/**
 * Matching engine (pure: no database access, deterministic for a given `today`).
 *
 * For each parsed line:
 *   1. resolve the catalog item and convert the request to the item's base unit
 *   2. collect candidate listings (exact item or its varieties; parent/sibling varieties as substitutes)
 *   3. drop listings the restaurant can't receive (delivery day, delivery radius, incomparable units)
 *   4. score: price per base unit, distance, freshness, preferences, favorites, substitute penalty
 *   5. explain each candidate in plain words
 * Then for the whole list:
 *   6. best-price plan: fill each line from the cheapest exact matches first, splitting across suppliers
 *   7. respect supplier minimums: drop suppliers whose total is under their minimum when the lines can
 *      still be covered without them, and warn otherwise
 *   8. single-supplier options: what each supplier could cover on its own, and for how much
 */
import { exactItemIds, resolveItem, substituteItemIds, type CatalogIndex, type ItemMatch } from "@/lib/catalog-index";
import { haversineMi } from "@/lib/geo-math";
import { convert, formatQty, round, unitLabel, type Unit } from "@/lib/units";
import type { ParsedLine } from "@/lib/parse/types";

export type Weights = { price: number; distance: number; freshness: number };
export const DEFAULT_WEIGHTS: Weights = { price: 0.5, distance: 0.3, freshness: 0.2 };

/** Distance (mi) at which the distance score reaches zero. */
const DISTANCE_REF_MI = 60;
/** Bonus when a listing has a certification the chef asked for ("organic spinach"). */
const REQUESTED_CERT_BONUS = 0.15;
/** Bonus for the restaurant's favorite suppliers; roughly worth 20 miles of distance. */
const FAVORITE_BONUS = 0.12;
/** Penalty for a substitute variety. */
const SUBSTITUTE_PENALTY = 0.1;
const LOW_PARSE_CONFIDENCE = 0.7;
const LOW_ITEM_CONFIDENCE = 0.75;
const DISCRETE_UNITS: Unit[] = ["EACH", "BUNCH", "CASE", "DOZEN"];
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WEEKDAY_NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type SupplierInput = {
  id: string;
  name: string;
  type: "FARM" | "FOOD_HUB";
  lat: number | null;
  lng: number | null;
  deliveryRadiusMi: number;
  deliveryDays: string[];
  minOrderCents: number;
  certifications: string[];
};

export type ListingInput = {
  id: string;
  catalogItemId: string;
  quantity: number;
  unit: Unit;
  priceCents: number;
  priceUnit: Unit;
  readyDate: Date;
  certifications: string[];
  variety: string | null;
  supplier: SupplierInput;
};

export type RestaurantInput = { lat: number | null; lng: number | null; deliveryDays: string[] };

export type MatchContext = {
  index: CatalogIndex;
  listings: ListingInput[];
  restaurant: RestaurantInput;
  favoriteSupplierIds: Set<string>;
  today: Date;
  weights?: Weights;
};

export type Candidate = {
  listing: ListingInput;
  isSubstitute: boolean;
  availableBase: number;
  pricePerBaseCents: number;
  distanceMi: number | null;
  daysSinceReady: number;
  score: number;
  explanation: string;
  features: { priceScore: number; distanceScore: number; freshnessScore: number; bonus: number; coverage: number };
};

export type Allocation = {
  candidate: Candidate;
  qtyBase: number;
  qtyListingUnit: number;
  totalCents: number;
};

export type Exclusion = { listingId: string; supplierName: string; reason: string };

export type LineStatus = "OK" | "NO_MATCH" | "PARTIAL" | "SUBSTITUTE" | "LOW_CONFIDENCE";

export type LineResult = {
  parsed: ParsedLine;
  item: ItemMatch | null;
  itemName: string | null;
  baseUnit: Unit | null;
  requestedBase: number | null;
  unitAssumed: Unit | null;
  conversionProblem: string | null;
  candidates: Candidate[]; // ranked by score, best first
  excluded: Exclusion[];
  plan: Allocation[];
  shortfallBase: number;
  status: LineStatus;
  confidence: number;
};

export type SupplierTotal = {
  supplierId: string;
  name: string;
  totalCents: number;
  minOrderCents: number;
  belowMinimum: boolean;
};

export type SingleSupplierOption = {
  supplierId: string;
  name: string;
  linesCovered: number;
  linesRequested: number;
  totalCents: number;
};

export type ListResult = {
  lines: LineResult[];
  planTotalCents: number;
  supplierTotals: SupplierTotal[];
  singleSupplierOptions: SingleSupplierOption[];
  warnings: string[];
};

// ---------------------------------------------------------------------------------------------

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function startOfDayUtc(d: Date) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Unit to assume when the chef gave a number but no unit ("10 cucumbers", "4 butternut squash"). */
function defaultUnit(itemId: string, baseUnit: Unit, index: CatalogIndex): Unit | null {
  if (baseUnit === "EACH" || baseUnit === "BUNCH") return baseUnit;
  if (convert(1, "EACH", baseUnit, itemId, index.conversions) !== null) return "EACH"; // counted pieces
  return null;
}

/** Resolve item, base unit, and the requested amount in base units. */
function resolveRequest(parsed: ParsedLine, index: CatalogIndex) {
  const item = parsed.itemText ? resolveItem(parsed.itemText, index) : null;
  if (!item) return { item: null, entry: null, requestedBase: null, unitAssumed: null, conversionProblem: null };
  const entry = index.items.get(item.itemId)!;

  let unitAssumed: Unit | null = null;
  let unit = parsed.unit;
  if (parsed.quantity !== null && unit === null) {
    unit = defaultUnit(entry.id, entry.baseUnit, index);
    unitAssumed = unit;
  }

  let requestedBase: number | null = null;
  let conversionProblem: string | null = null;
  if (parsed.quantity !== null && unit !== null) {
    requestedBase = convert(parsed.quantity, unit, entry.baseUnit, entry.id, index.conversions);
    if (requestedBase === null) {
      conversionProblem = `Can't convert ${unitLabel(unit)} to ${unitLabel(entry.baseUnit)} for ${entry.name}`;
    }
  } else if (parsed.quantity !== null) {
    conversionProblem = `No unit given; ${entry.name} is sold by the ${unitLabel(entry.baseUnit, 1)}`;
  }
  return { item, entry, requestedBase, unitAssumed, conversionProblem };
}

function explain(c: Candidate, all: Candidate[], itemName: string, today: Date, requestedBase: number | null, baseUnit: Unit): string {
  const parts: string[] = [];
  const known = all.filter((o) => o.distanceMi !== null);
  const kind = c.listing.supplier.type === "FOOD_HUB" ? "hub" : "farm";
  if (c.distanceMi !== null) {
    const closest = known.length > 1 && known.every((o) => o.distanceMi! >= c.distanceMi!);
    parts.push(closest ? `closest ${kind}, ${Math.round(c.distanceMi)} mi` : `${Math.round(c.distanceMi)} mi`);
  }
  const ready = c.listing.readyDate;
  const day = WEEKDAY_NAME[ready.getUTCDay()];
  parts.push(startOfDayUtc(ready) <= startOfDayUtc(today) ? `harvested ${day}` : `ready ${day}`);
  if (all.length > 1 && all.every((o) => o.pricePerBaseCents >= c.pricePerBaseCents)) parts.push("lowest price");
  const certs = new Set([...c.listing.certifications, ...c.listing.supplier.certifications]);
  for (const cert of certs) parts.push(cert);
  if (c.isSubstitute) parts.push(`substitute for ${itemName}`);
  if (requestedBase !== null && c.availableBase < requestedBase) {
    parts.push(`only ${formatQty(c.availableBase)} ${unitLabel(baseUnit, c.availableBase)} available`);
  }
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function scoreCandidates(
  raw: Omit<Candidate, "score" | "explanation" | "features">[],
  parsed: ParsedLine,
  requestedBase: number | null,
  ctx: MatchContext,
): Candidate[] {
  if (!raw.length) return [];
  const w = ctx.weights ?? DEFAULT_WEIGHTS;
  const minPrice = Math.min(...raw.map((c) => c.pricePerBaseCents));
  const prefs = parsed.preferences.map((p) => p.toLowerCase());

  return raw.map((c) => {
    const priceScore = c.pricePerBaseCents > 0 ? minPrice / c.pricePerBaseCents : 1;
    const distanceScore = c.distanceMi === null ? 0.5 : clamp01(1 - c.distanceMi / DISTANCE_REF_MI);
    const freshnessScore = c.daysSinceReady <= 0 ? 1 : clamp01(1 - c.daysSinceReady / 7);
    const certs = [...c.listing.certifications, ...c.listing.supplier.certifications].map((x) => x.toLowerCase());
    let bonus = 0;
    for (const p of prefs) if (certs.includes(p)) bonus += REQUESTED_CERT_BONUS;
    if (ctx.favoriteSupplierIds.has(c.listing.supplier.id)) bonus += FAVORITE_BONUS;
    if (c.isSubstitute) bonus -= SUBSTITUTE_PENALTY;
    const coverage = requestedBase ? clamp01(c.availableBase / requestedBase) : 1;
    const base = w.price * priceScore + w.distance * distanceScore + w.freshness * freshnessScore + bonus;
    const score = round(base * (0.85 + 0.15 * coverage), 4);
    return { ...c, score, explanation: "", features: { priceScore, distanceScore, freshnessScore, bonus, coverage } };
  });
}

/**
 * Can this supplier deliver to this restaurant? Checks shared delivery days and delivery radius.
 * Distance is null when either side has no coordinates (then the radius isn't enforced).
 */
export function checkReach(
  restaurant: RestaurantInput,
  s: Pick<SupplierInput, "lat" | "lng" | "deliveryDays" | "deliveryRadiusMi">,
): { ok: true; distanceMi: number | null } | { ok: false; reason: string } {
  if (restaurant.deliveryDays.length && s.deliveryDays.length && !s.deliveryDays.some((d) => restaurant.deliveryDays.includes(d))) {
    return { ok: false, reason: `delivers ${s.deliveryDays.join("/")}, you receive ${restaurant.deliveryDays.join("/")}` };
  }
  if (restaurant.lat === null || restaurant.lng === null || s.lat === null || s.lng === null) {
    return { ok: true, distanceMi: null };
  }
  const distanceMi = round(haversineMi(restaurant.lat, restaurant.lng, s.lat, s.lng), 1);
  if (distanceMi > s.deliveryRadiusMi) {
    return { ok: false, reason: `${Math.round(distanceMi)} mi away, delivers within ${s.deliveryRadiusMi} mi` };
  }
  return { ok: true, distanceMi };
}

/** Builds the ranked candidate list for one line. */
export function matchLine(parsed: ParsedLine, ctx: MatchContext): Omit<LineResult, "plan" | "shortfallBase" | "status"> {
  const { index, restaurant } = ctx;
  const { item, entry, requestedBase, unitAssumed, conversionProblem } = resolveRequest(parsed, index);
  const base = {
    parsed,
    item,
    itemName: entry?.name ?? null,
    baseUnit: entry?.baseUnit ?? null,
    requestedBase,
    unitAssumed,
    conversionProblem,
    candidates: [] as Candidate[],
    excluded: [] as Exclusion[],
    confidence: round(Math.min(parsed.confidence, item?.confidence ?? 0), 3),
  };
  if (!entry) return base;

  const exact = exactItemIds(entry.id, index);
  const subs = substituteItemIds(entry.id, index);
  const raw: Omit<Candidate, "score" | "explanation" | "features">[] = [];

  for (const l of ctx.listings) {
    const isExact = exact.has(l.catalogItemId);
    if (!isExact && !subs.has(l.catalogItemId)) continue;
    const s = l.supplier;
    const exclude = (reason: string) => base.excluded.push({ listingId: l.id, supplierName: s.name, reason });

    if (!(l.quantity > 0)) {
      exclude("none left");
      continue;
    }
    const reach = checkReach(restaurant, s);
    if (!reach.ok) {
      exclude(reach.reason);
      continue;
    }
    const distanceMi = reach.distanceMi;
    const availableBase = convert(l.quantity, l.unit, entry.baseUnit, l.catalogItemId, index.conversions);
    const basePerPriceUnit = convert(1, l.priceUnit, entry.baseUnit, l.catalogItemId, index.conversions);
    if (availableBase === null || !basePerPriceUnit) {
      exclude(`sold by the ${unitLabel(l.unit, 1)}, which can't be compared to ${unitLabel(entry.baseUnit)}`);
      continue;
    }
    raw.push({
      listing: l,
      isSubstitute: !isExact,
      availableBase,
      pricePerBaseCents: l.priceCents / basePerPriceUnit,
      distanceMi,
      daysSinceReady: Math.round((startOfDayUtc(ctx.today) - startOfDayUtc(l.readyDate)) / DAY_MS),
    });
  }

  const scored = scoreCandidates(raw, parsed, requestedBase, ctx).sort(
    (a, b) => b.score - a.score || a.pricePerBaseCents - b.pricePerBaseCents,
  );
  for (const c of scored) {
    c.explanation = explain(c, scored, entry.name, ctx.today, requestedBase, entry.baseUnit);
    if (ctx.favoriteSupplierIds.has(c.listing.supplier.id)) c.explanation += ", favorite supplier";
  }
  base.candidates = scored;
  return base;
}

/** Converts a base-unit amount to the listing's unit, rounding up to whole pieces for discrete units. */
export function toListingUnit(qtyBase: number, c: Candidate, baseUnit: Unit, index: CatalogIndex) {
  const l = c.listing;
  let qty = convert(qtyBase, baseUnit, l.unit, l.catalogItemId, index.conversions) ?? 0;
  if (DISCRETE_UNITS.includes(l.unit)) qty = Math.min(Math.ceil(qty - 1e-9), l.quantity);
  qty = round(qty, 2);
  const effectiveBase = convert(qty, l.unit, baseUnit, l.catalogItemId, index.conversions) ?? qtyBase;
  return { qtyListingUnit: qty, effectiveBase, totalCents: Math.round(effectiveBase * c.pricePerBaseCents) };
}

/** Fills one line from the cheapest exact matches first, then substitutes. */
export function allocate(
  line: Pick<LineResult, "candidates" | "requestedBase" | "baseUnit">,
  index: CatalogIndex,
  excludedSuppliers: Set<string> = new Set(),
): { plan: Allocation[]; shortfallBase: number } {
  if (line.requestedBase === null || !line.baseUnit || !(line.requestedBase > 0)) return { plan: [], shortfallBase: 0 };
  const usable = line.candidates.filter((c) => !excludedSuppliers.has(c.listing.supplier.id));
  const order = [...usable].sort(
    (a, b) =>
      Number(a.isSubstitute) - Number(b.isSubstitute) || a.pricePerBaseCents - b.pricePerBaseCents || b.score - a.score,
  );
  const plan: Allocation[] = [];
  let remaining = line.requestedBase;
  for (const c of order) {
    if (remaining <= 1e-9) break;
    const take = Math.min(remaining, c.availableBase);
    if (take <= 0) continue;
    const { qtyListingUnit, effectiveBase, totalCents } = toListingUnit(take, c, line.baseUnit, index);
    if (qtyListingUnit <= 0) continue;
    plan.push({ candidate: c, qtyBase: round(effectiveBase, 3), qtyListingUnit, totalCents });
    remaining -= effectiveBase;
  }
  return { plan, shortfallBase: round(Math.max(0, remaining), 3) };
}

function lineStatus(l: Omit<LineResult, "status">): LineStatus {
  if (!l.item || !l.candidates.length) return "NO_MATCH";
  if (
    l.parsed.confidence < LOW_PARSE_CONFIDENCE ||
    l.item.confidence < LOW_ITEM_CONFIDENCE ||
    l.requestedBase === null
  ) {
    return "LOW_CONFIDENCE";
  }
  if (l.shortfallBase > 0) return "PARTIAL";
  if (l.plan.some((a) => a.candidate.isSubstitute)) return "SUBSTITUTE";
  return "OK";
}

function supplierTotals(lines: { plan: Allocation[] }[]): Map<string, SupplierTotal> {
  const totals = new Map<string, SupplierTotal>();
  for (const line of lines) {
    for (const a of line.plan) {
      const s = a.candidate.listing.supplier;
      const t = totals.get(s.id) ?? { supplierId: s.id, name: s.name, totalCents: 0, minOrderCents: s.minOrderCents, belowMinimum: false };
      t.totalCents += a.totalCents;
      totals.set(s.id, t);
    }
  }
  for (const t of totals.values()) t.belowMinimum = t.totalCents < t.minOrderCents;
  return totals;
}

/** Matches a whole list and builds the best-price plan, respecting supplier minimums where possible. */
export function matchList(parsedLines: ParsedLine[], ctx: MatchContext): ListResult {
  const matched = parsedLines.map((p) => matchLine(p, ctx));

  // Iteratively drop suppliers that fall under their minimum, when every line they serve can
  // still be fully covered by someone else. Suppliers that can't be dropped are kept with a warning.
  const excluded = new Set<string>();
  const kept = new Set<string>();
  let plans = matched.map((m) => allocate(m, ctx.index, excluded));
  for (let iter = 0; iter < 20; iter++) {
    const totals = supplierTotals(plans);
    const under = [...totals.values()]
      .filter((t) => t.belowMinimum && !kept.has(t.supplierId))
      .sort((a, b) => a.totalCents / Math.max(1, a.minOrderCents) - b.totalCents / Math.max(1, b.minOrderCents));
    if (!under.length) break;
    const target = under[0].supplierId;
    const trial = new Set([...excluded, target]);
    const trialPlans = matched.map((m) => allocate(m, ctx.index, trial));
    const stillCovered = matched.every((m, i) => {
      const usedTarget = plans[i].plan.some((a) => a.candidate.listing.supplier.id === target);
      return !usedTarget || trialPlans[i].shortfallBase <= plans[i].shortfallBase;
    });
    if (stillCovered) {
      excluded.add(target);
      plans = trialPlans;
    } else {
      kept.add(target);
    }
  }

  const lines: LineResult[] = matched.map((m, i) => {
    const partial = { ...m, plan: plans[i].plan, shortfallBase: plans[i].shortfallBase };
    return { ...partial, status: lineStatus(partial) };
  });

  const totals = [...supplierTotals(lines).values()].sort((a, b) => b.totalCents - a.totalCents);
  const warnings: string[] = [];
  for (const t of totals) {
    if (t.belowMinimum) {
      warnings.push(
        `${t.name} has a $${(t.minOrderCents / 100).toFixed(0)} minimum; your items from them total $${(t.totalCents / 100).toFixed(2)}.`,
      );
    }
  }

  // Single-supplier options: what each supplier could cover alone.
  const options = new Map<string, SingleSupplierOption>();
  const requested = lines.filter((l) => l.requestedBase !== null && l.requestedBase > 0);
  for (const line of requested) {
    for (const c of line.candidates) {
      const s = c.listing.supplier;
      if (!options.has(s.id)) {
        options.set(s.id, { supplierId: s.id, name: s.name, linesCovered: 0, linesRequested: requested.length, totalCents: 0 });
      }
    }
  }
  for (const opt of options.values()) {
    for (const line of requested) {
      const own = { ...line, candidates: line.candidates.filter((c) => c.listing.supplier.id === opt.supplierId) };
      if (!own.candidates.length) continue;
      const { plan, shortfallBase } = allocate(own, ctx.index);
      if (shortfallBase > 0 || !plan.length) continue;
      opt.linesCovered += 1;
      opt.totalCents += plan.reduce((sum, a) => sum + a.totalCents, 0);
    }
  }
  const singleSupplierOptions = [...options.values()]
    .filter((o) => o.linesCovered > 0)
    .sort((a, b) => b.linesCovered - a.linesCovered || a.totalCents - b.totalCents)
    .slice(0, 5);

  return {
    lines,
    planTotalCents: lines.reduce((sum, l) => sum + l.plan.reduce((s, a) => s + a.totalCents, 0), 0),
    supplierTotals: totals,
    singleSupplierOptions,
    warnings,
  };
}

/** The weekday code ("TUE") for a date, used for delivery-day display. */
export function weekdayCode(d: Date): string {
  return WEEKDAY[d.getUTCDay()];
}
