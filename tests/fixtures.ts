import { buildIndex, type CatalogIndex } from "../lib/catalog-index";
import { CATALOG, GLOBAL_CONVERSIONS } from "../prisma/catalog-data";
import type { ListingInput, SupplierInput } from "../lib/match/engine";
import type { Unit } from "../lib/units";

/** Catalog index built from the seed catalog. Item ids are the item names, for readable tests. */
export function catalogIndex(): CatalogIndex {
  return buildIndex(
    CATALOG.map((c) => ({
      id: c.name,
      name: c.name,
      category: c.category,
      baseUnit: c.baseUnit,
      parentId: c.parent ?? null,
      synonyms: c.synonyms,
    })),
    [
      ...GLOBAL_CONVERSIONS.map((g) => ({ catalogItemId: null, fromUnit: g.from, toUnit: g.to, factor: g.factor })),
      ...CATALOG.flatMap((c) =>
        (c.conversions ?? []).map((g) => ({ catalogItemId: c.name, fromUnit: g.from, toUnit: g.to, factor: g.factor })),
      ),
    ],
  );
}

export function supplier(id: string, over: Partial<SupplierInput> = {}): SupplierInput {
  return {
    id,
    name: id,
    type: "FARM",
    lat: 39.33,
    lng: -76.64,
    deliveryRadiusMi: 40,
    deliveryDays: ["TUE", "THU"],
    minOrderCents: 0,
    certifications: [],
    ...over,
  };
}

let n = 0;
export function listing(
  s: SupplierInput,
  item: string,
  quantity: number,
  unit: Unit,
  priceUsd: number,
  over: Partial<ListingInput> = {},
): ListingInput {
  n += 1;
  return {
    id: `L${n}`,
    catalogItemId: item,
    quantity,
    unit,
    priceCents: Math.round(priceUsd * 100),
    priceUnit: unit,
    readyDate: new Date("2026-12-01T00:00:00Z"), // Tuesday
    certifications: [],
    variety: null,
    supplier: s,
    ...over,
  };
}

/** A Fells Point-ish restaurant that receives Tuesday and Thursday. */
export const RESTAURANT = { lat: 39.29, lng: -76.61, deliveryDays: ["TUE", "THU"] };
export const TODAY = new Date("2026-12-02T15:00:00Z"); // Wednesday
