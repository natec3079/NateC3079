import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { loadCatalogIndex } from "@/lib/catalog";
import { weekStartFor } from "@/lib/constants";
import { parseLines, splitLines } from "@/lib/parse";
import { matchList, toListingUnit, type Allocation, type Candidate, type LineResult } from "@/lib/match/engine";
import { round } from "@/lib/units";

/** How many ranked options to store per line. */
const OPTIONS_PER_LINE = 5;

/** Approved, active listings for a week, shaped for the matching engine. */
export async function loadListings(weekStart: Date) {
  const rows = await prisma.listing.findMany({
    where: { weekStart, status: "ACTIVE", quantity: { gt: 0 }, supplier: { approvalStatus: "APPROVED" } },
    include: { supplier: true },
  });
  return rows.map((l) => ({
    id: l.id,
    catalogItemId: l.catalogItemId,
    quantity: Number(l.quantity),
    unit: l.unit,
    priceCents: l.priceCents,
    priceUnit: l.priceUnit,
    readyDate: l.readyDate,
    certifications: l.certifications,
    variety: l.variety,
    supplier: {
      id: l.supplier.id,
      name: l.supplier.name,
      type: l.supplier.type,
      lat: l.supplier.lat,
      lng: l.supplier.lng,
      deliveryRadiusMi: l.supplier.deliveryRadiusMi,
      deliveryDays: l.supplier.deliveryDays,
      minOrderCents: l.supplier.minOrderCents,
      certifications: l.supplier.certifications,
    },
  }));
}

function features(c: Candidate) {
  return {
    supplierId: c.listing.supplier.id,
    pricePerBaseCents: round(c.pricePerBaseCents, 2),
    availableBase: c.availableBase,
    daysSinceReady: c.daysSinceReady,
    ...c.features,
  };
}

function optionRow(line: LineResult, c: Candidate, rank: number, index: Awaited<ReturnType<typeof loadCatalogIndex>>) {
  const want = line.requestedBase ?? 0;
  const takeBase = want > 0 ? Math.min(want, c.availableBase) : 0;
  const l = c.listing;
  // Same rounding as the plan: whole bunches, cases, and pieces.
  const { qtyListingUnit, totalCents } =
    takeBase > 0 && line.baseUnit ? toListingUnit(takeBase, c, line.baseUnit, index) : { qtyListingUnit: 0, totalCents: 0 };
  return {
    listingId: l.id,
    kind: "SINGLE_SUPPLIER" as const,
    rank,
    allocatedQty: qtyListingUnit,
    allocatedUnit: l.unit,
    totalCents,
    distanceMi: c.distanceMi ?? -1,
    score: c.score,
    isSubstitute: c.isSubstitute,
    explanation: c.explanation,
    featuresJson: features(c),
  };
}

function planRow(a: Allocation, rank: number) {
  const c = a.candidate;
  return {
    listingId: c.listing.id,
    kind: "SPLIT" as const,
    rank,
    allocatedQty: a.qtyListingUnit,
    allocatedUnit: c.listing.unit,
    totalCents: a.totalCents,
    distanceMi: c.distanceMi ?? -1,
    score: c.score,
    isSubstitute: c.isSubstitute,
    explanation: c.explanation,
    featuresJson: features(c),
  };
}

/**
 * Parses and matches a prep list for a restaurant, then saves it.
 * Pass prepListId to re-run matching on an existing list (its lines are replaced).
 */
export async function runMatch(opts: {
  restaurantId: string;
  rawText: string;
  name?: string | null;
  prepListId?: string;
  today?: Date;
}): Promise<string> {
  const today = opts.today ?? new Date();
  const weekStart = weekStartFor(today);

  const restaurant = await prisma.restaurant.findUniqueOrThrow({
    where: { id: opts.restaurantId },
    include: { favorites: { select: { supplierId: true } } },
  });
  const [index, listings, parsed] = await Promise.all([
    loadCatalogIndex(),
    loadListings(weekStart),
    parseLines(splitLines(opts.rawText)),
  ]);

  const result = matchList(parsed, {
    index,
    listings,
    restaurant: { lat: restaurant.lat, lng: restaurant.lng, deliveryDays: restaurant.deliveryDays },
    favoriteSupplierIds: new Set(restaurant.favorites.map((f) => f.supplierId)),
    today,
  });

  const summary = {
    supplierTotals: result.supplierTotals,
    singleSupplierOptions: result.singleSupplierOptions,
    warnings: result.warnings,
    listingsConsidered: listings.length,
  };

  return prisma.$transaction(async (tx) => {
    const listData = {
      name: opts.name || null,
      rawText: opts.rawText,
      weekStart,
      planTotalCents: result.planTotalCents,
      summaryJson: summary as unknown as Prisma.InputJsonValue,
      matchedAt: new Date(),
    };
    let prepListId = opts.prepListId;
    if (prepListId) {
      await tx.prepListLine.deleteMany({ where: { prepListId } });
      await tx.prepList.update({ where: { id: prepListId }, data: listData });
    } else {
      prepListId = (await tx.prepList.create({ data: { restaurantId: restaurant.id, ...listData } })).id;
    }

    for (const [position, line] of result.lines.entries()) {
      const p = line.parsed;
      const debug = {
        parse: { method: p.method, confidence: p.confidence, quantity: p.quantity, unit: p.unit, llmError: p.llmError ?? null },
        item: line.item,
        requestedBase: line.requestedBase,
        baseUnit: line.baseUnit,
        unitAssumed: line.unitAssumed,
        conversionProblem: line.conversionProblem,
        preferences: p.preferences,
        shortfallBase: line.shortfallBase,
        excluded: line.excluded,
        candidateCount: line.candidates.length,
      };
      await tx.prepListLine.create({
        data: {
          prepListId,
          position,
          rawText: p.raw,
          parsedItem: p.itemText || null,
          quantity: p.quantity,
          unit: p.unit ?? line.unitAssumed,
          parseMethod: p.method,
          confidence: line.confidence,
          catalogItemId: line.item?.itemId ?? null,
          status: line.status,
          notes: p.notes,
          debugJson: debug as unknown as Prisma.InputJsonValue,
          matches: {
            create: [
              ...line.plan.map((a, i) => planRow(a, i)),
              ...line.candidates.slice(0, OPTIONS_PER_LINE).map((c, i) => optionRow(line, c, i, index)),
            ],
          },
        },
      });
    }
    return prepListId;
  }, { timeout: 20_000 });
}
