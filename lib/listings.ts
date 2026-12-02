/**
 * Validation shared by the supplier quick-add form and CSV import.
 */
import { z } from "zod";
import { DAYS, type Day } from "@/lib/constants";
import { resolveItem, type CatalogIndex } from "@/lib/catalog-index";
import { convert, isUnit, parseUnitWord, unitLabel, type Unit } from "@/lib/units";

export type ListingDraft = {
  catalogItemId: string;
  quantity: number;
  unit: Unit;
  priceCents: number;
  readyDate: Date;
  variety: string | null;
  notes: string | null;
  photoUrl: string | null;
};

const numbers = z.object({
  quantity: z.coerce.number().positive("Quantity must be more than 0.").max(100000, "Quantity is too large."),
  price: z.coerce.number().min(0, "Price can't be negative.").max(10000, "Price per unit is too high."),
});

/** Day code (MON..SUN) or YYYY-MM-DD within the week starting weekStart. */
export function readyDateFor(value: string, weekStart: Date): Date | null {
  const v = value.trim();
  const code = v.slice(0, 3).toUpperCase() as Day;
  if (DAYS.includes(code)) {
    const d = new Date(weekStart);
    d.setUTCDate(d.getUTCDate() + DAYS.indexOf(code));
    return d;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const d = new Date(`${v}T00:00:00Z`);
    const diff = (d.getTime() - weekStart.getTime()) / 86_400_000;
    return diff >= 0 && diff < 7 ? d : null;
  }
  return null;
}

/**
 * Validates one listing. Returns a draft or a short, supplier-facing error message.
 * The item must resolve confidently to the catalog, and the unit must convert to the item's
 * base unit, otherwise chefs could never match it.
 */
export function validateListing(
  input: { item: string; quantity: unknown; unit: string; price: unknown; ready: string; variety?: string; notes?: string; photoUrl?: string },
  index: CatalogIndex,
  weekStart: Date,
): { draft: ListingDraft } | { error: string } {
  const itemText = input.item.trim();
  if (!itemText) return { error: "Enter an item." };
  const match = resolveItem(itemText, index);
  if (!match || match.confidence < 0.85) {
    const hint = match ? ` Did you mean ${index.items.get(match.itemId)!.name}?` : "";
    return { error: `“${itemText}” isn’t in the catalog.${hint} Pick an item from the list, or ask us to add it.` };
  }
  const item = index.items.get(match.itemId)!;

  const unitWord = input.unit.trim();
  const unit: Unit | null = isUnit(unitWord.toUpperCase()) ? (unitWord.toUpperCase() as Unit) : parseUnitWord(unitWord)?.unit ?? null;
  if (!unit) return { error: `Unknown unit “${unitWord}”.` };
  if (convert(1, unit, item.baseUnit, item.id, index.conversions) === null) {
    return { error: `${item.name} can’t be sold by the ${unitLabel(unit, 1)} yet. Use ${unitLabel(item.baseUnit)}, or ask us to add a conversion.` };
  }

  const nums = numbers.safeParse({ quantity: input.quantity, price: input.price });
  if (!nums.success) return { error: nums.error.issues[0].message };

  const readyDate = readyDateFor(input.ready || "MON", weekStart);
  if (!readyDate) return { error: "Ready date must be a day of this week (e.g. Tue)." };

  const photoUrl = input.photoUrl?.trim() || null;
  if (photoUrl && !/^https:\/\/\S+$/.test(photoUrl)) return { error: "Photo link must start with https://" };

  return {
    draft: {
      catalogItemId: item.id,
      quantity: nums.data.quantity,
      unit,
      priceCents: Math.round(nums.data.price * 100),
      readyDate,
      variety: input.variety?.trim().slice(0, 80) || null,
      notes: input.notes?.trim().slice(0, 300) || null,
      photoUrl,
    },
  };
}

/** Parses a supplier CSV: header with item, quantity, unit, price, and optional ready, variety, notes, photo. */
export function parseListingCsv(text: string): { rows: Record<string, string>[]; error?: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { rows: [], error: "Add a header row and at least one item." };
  const header = splitCsvRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const alias: Record<string, string> = { qty: "quantity", amount: "quantity", name: "item", product: "item", priceusd: "price", readydate: "ready", day: "ready", photourl: "photo" };
  const cols = header.map((h) => alias[h] ?? h);
  for (const required of ["item", "quantity", "unit", "price"]) {
    if (!cols.includes(required)) return { rows: [], error: `Missing column “${required}”. Expected: item, quantity, unit, price, ready.` };
  }
  if (lines.length > 301) return { rows: [], error: "Up to 300 rows at a time." };
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvRow(line);
    return Object.fromEntries(cols.map((c, i) => [c, (cells[i] ?? "").trim()]));
  });
  return { rows };
}

/** Splits one CSV row, honoring double-quoted cells. */
function splitCsvRow(row: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      if (quoted && row[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}
