"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { loadCatalogIndex } from "@/lib/catalog";
import { weekStartFor } from "@/lib/constants";
import { parseListingCsv, validateListing } from "@/lib/listings";

export type ActionState = { error?: string; ok?: string; rowErrors?: string[] };

async function currentSupplier() {
  const user = await requireRole("SUPPLIER");
  const supplier = await prisma.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/supplier/profile?setup=1");
  return supplier;
}

function weekStartFromForm(formData: FormData): Date {
  const start = weekStartFor(new Date());
  if (formData.get("week") === "next") start.setUTCDate(start.getUTCDate() + 7);
  return start;
}

/** Loads a listing only if it belongs to the signed-in supplier. */
async function ownListing(id: string, supplierId: string) {
  const listing = await prisma.listing.findFirst({ where: { id, supplierId } });
  if (!listing) throw new Error("Listing not found");
  return listing;
}

export async function addListing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supplier = await currentSupplier();
  const weekStart = weekStartFromForm(formData);
  const index = await loadCatalogIndex();
  const result = validateListing(
    {
      item: String(formData.get("item") ?? ""),
      quantity: formData.get("quantity"),
      unit: String(formData.get("unit") ?? ""),
      price: formData.get("price"),
      ready: String(formData.get("ready") ?? ""),
    },
    index,
    weekStart,
  );
  if ("error" in result) return { error: result.error };
  const d = result.draft;
  await prisma.listing.create({
    data: { supplierId: supplier.id, weekStart, ...d, priceUnit: d.unit, certifications: [] },
  });
  revalidatePath("/supplier");
  return { ok: `Added ${index.items.get(d.catalogItemId)!.name}.` };
}

export async function updateListing(formData: FormData) {
  const supplier = await currentSupplier();
  const listing = await ownListing(String(formData.get("id")), supplier.id);
  const quantity = Number(formData.get("quantity"));
  const price = Number(formData.get("price"));
  if (!(quantity >= 0 && quantity <= 100000) || !(price >= 0 && price <= 10000)) return;
  const photoUrl = String(formData.get("photoUrl") ?? "").trim();
  const quantityChanged = quantity !== Number(listing.quantity);
  const status = quantity === 0 ? "SOLD_OUT" : quantityChanged ? "ACTIVE" : listing.status;
  await prisma.listing.update({
    where: { id: listing.id },
    data: {
      quantity,
      priceCents: Math.round(price * 100),
      status,
      notes: String(formData.get("notes") ?? "").trim().slice(0, 300) || null,
      variety: String(formData.get("variety") ?? "").trim().slice(0, 80) || null,
      photoUrl: /^https:\/\/\S+$/.test(photoUrl) ? photoUrl : null,
    },
  });
  revalidatePath("/supplier");
}

export async function toggleSoldOut(formData: FormData) {
  const supplier = await currentSupplier();
  const listing = await ownListing(String(formData.get("id")), supplier.id);
  await prisma.listing.update({
    where: { id: listing.id },
    data: { status: listing.status === "SOLD_OUT" ? "ACTIVE" : "SOLD_OUT" },
  });
  revalidatePath("/supplier");
}

export async function deleteListing(formData: FormData) {
  const supplier = await currentSupplier();
  const listing = await ownListing(String(formData.get("id")), supplier.id);
  const requested = await prisma.requestLine.count({ where: { listingId: listing.id } });
  if (requested > 0) {
    // Keep the record restaurants already requested against; just take it off sale.
    await prisma.listing.update({ where: { id: listing.id }, data: { status: "SOLD_OUT" } });
  } else {
    await prisma.listing.delete({ where: { id: listing.id } });
  }
  revalidatePath("/supplier");
}

/** Copies the previous week's listings into this week (or this week's into next), skipping items already listed. */
export async function copyPreviousWeek(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supplier = await currentSupplier();
  const weekStart = weekStartFromForm(formData);
  const prevStart = new Date(weekStart);
  prevStart.setUTCDate(prevStart.getUTCDate() - 7);

  const [previous, current] = await Promise.all([
    prisma.listing.findMany({ where: { supplierId: supplier.id, weekStart: prevStart } }),
    prisma.listing.findMany({ where: { supplierId: supplier.id, weekStart }, select: { catalogItemId: true, unit: true } }),
  ]);
  if (!previous.length) return { error: "Nothing listed the week before to copy." };
  const have = new Set(current.map((c) => `${c.catalogItemId}:${c.unit}`));
  const copies = previous
    .filter((p) => !have.has(`${p.catalogItemId}:${p.unit}`))
    .map((p) => {
      const readyDate = new Date(p.readyDate);
      readyDate.setUTCDate(readyDate.getUTCDate() + 7);
      return {
        supplierId: supplier.id,
        catalogItemId: p.catalogItemId,
        weekStart,
        // Sold-out items come back with zero so the supplier sets a fresh amount.
        quantity: p.status === "SOLD_OUT" ? 0 : p.quantity,
        unit: p.unit,
        priceCents: p.priceCents,
        priceUnit: p.priceUnit,
        readyDate,
        photoUrl: p.photoUrl,
        variety: p.variety,
        certifications: p.certifications,
        notes: p.notes,
        status: p.status === "SOLD_OUT" ? ("SOLD_OUT" as const) : ("ACTIVE" as const),
      };
    });
  if (!copies.length) return { ok: "Everything from the week before is already listed." };
  await prisma.listing.createMany({ data: copies });
  revalidatePath("/supplier");
  return { ok: `Copied ${copies.length} items. Update amounts and prices below.` };
}

export async function importCsv(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supplier = await currentSupplier();
  const weekStart = weekStartFromForm(formData);
  const { rows, error } = parseListingCsv(String(formData.get("csv") ?? ""));
  if (error) return { error };

  const index = await loadCatalogIndex();
  const rowErrors: string[] = [];
  const drafts = [];
  for (const [i, row] of rows.entries()) {
    const result = validateListing(
      {
        item: row.item ?? "",
        quantity: row.quantity,
        unit: row.unit ?? "",
        price: (row.price ?? "").replace(/^\$/, ""),
        ready: row.ready || "MON",
        variety: row.variety,
        notes: row.notes,
        photoUrl: row.photo,
      },
      index,
      weekStart,
    );
    if ("error" in result) rowErrors.push(`Row ${i + 2}: ${result.error}`);
    else drafts.push(result.draft);
  }
  if (drafts.length) {
    await prisma.listing.createMany({
      data: drafts.map((d) => ({ supplierId: supplier.id, weekStart, ...d, priceUnit: d.unit, certifications: [] })),
    });
    revalidatePath("/supplier");
  }
  return {
    ok: drafts.length ? `Imported ${drafts.length} of ${rows.length} rows.` : undefined,
    error: drafts.length ? undefined : "No rows were imported.",
    rowErrors,
  };
}
