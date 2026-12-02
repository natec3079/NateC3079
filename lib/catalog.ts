import { prisma } from "@/lib/db";
import { buildIndex, type CatalogIndex } from "@/lib/catalog-index";

/** Loads the live catalog (items, synonyms, conversions) into an in-memory index. */
export async function loadCatalogIndex(): Promise<CatalogIndex> {
  const [items, conversions] = await Promise.all([
    prisma.catalogItem.findMany({ include: { synonyms: { select: { term: true } } }, orderBy: { name: "asc" } }),
    prisma.catalogConversion.findMany(),
  ]);
  return buildIndex(
    items.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      baseUnit: i.baseUnit,
      parentId: i.parentId,
      synonyms: i.synonyms.map((s) => s.term),
    })),
    conversions.map((c) => ({
      catalogItemId: c.catalogItemId,
      fromUnit: c.fromUnit,
      toUnit: c.toUnit,
      factor: Number(c.factor),
    })),
  );
}
