"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { runMatch } from "@/lib/match/run";
import { notifyRequestSent } from "@/lib/notify";

const MAX_TEXT = 20_000;

async function currentRestaurant() {
  const user = await requireRole("CHEF");
  const restaurant = await prisma.restaurant.findUnique({ where: { userId: user.id } });
  if (!restaurant) redirect("/chef/profile?setup=1");
  return restaurant;
}

export type MatchState = { error?: string };

export async function matchList(_prev: MatchState, formData: FormData): Promise<MatchState> {
  const restaurant = await currentRestaurant();
  const rawText = String(formData.get("text") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim().slice(0, 80) || null;
  if (!rawText) return { error: "Paste at least one line, like “40 lb roma tomatoes”." };
  if (rawText.length > MAX_TEXT) return { error: "That list is too long. Split it into smaller lists." };
  const id = await runMatch({ restaurantId: restaurant.id, rawText, name });
  redirect(`/chef/lists/${id}`);
}

export async function rematch(formData: FormData) {
  const restaurant = await currentRestaurant();
  const list = await prisma.prepList.findFirst({ where: { id: String(formData.get("listId")), restaurantId: restaurant.id } });
  if (!list) redirect("/chef/lists");
  await runMatch({ restaurantId: restaurant.id, rawText: list.rawText, name: list.name, prepListId: list.id });
  revalidatePath(`/chef/lists/${list.id}`);
}

export async function toggleFavorite(supplierId: string, formData: FormData) {
  const restaurant = await currentRestaurant();
  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) return;
  const key = { restaurantId_supplierId: { restaurantId: restaurant.id, supplierId } };
  const existing = await prisma.favorite.findUnique({ where: key });
  if (existing) await prisma.favorite.delete({ where: key });
  else await prisma.favorite.create({ data: { restaurantId: restaurant.id, supplierId } });
  const listId = String(formData.get("listId") ?? "");
  if (listId) revalidatePath(`/chef/lists/${listId}`);
}

/** Sends the checked items to their suppliers, one request per supplier. */
export async function createRequests(formData: FormData) {
  const restaurant = await currentRestaurant();
  const listId = String(formData.get("listId") ?? "");
  const back = `/chef/lists/${listId}`;
  if (restaurant.approvalStatus !== "APPROVED") redirect(`${back}?error=pending`);

  const ids = formData.getAll("match").map(String);
  if (!ids.length) redirect(`${back}?error=none`);
  const message = String(formData.get("message") ?? "").trim().slice(0, 1000) || null;

  // Only results from this chef's own list, for listings still on sale from approved suppliers.
  const matches = await prisma.matchResult.findMany({
    where: {
      id: { in: ids },
      line: { prepList: { id: listId, restaurantId: restaurant.id } },
      listing: { status: "ACTIVE", supplier: { approvalStatus: "APPROVED" } },
    },
    include: { listing: true, line: { select: { prepListId: true } } },
  });
  if (!matches.length) redirect(`${back}?error=none`);

  // Group by supplier; if the same listing was checked twice, keep the larger amount.
  const bySupplier = new Map<string, Map<string, (typeof matches)[number]>>();
  for (const m of matches) {
    if (!(Number(m.allocatedQty) > 0)) continue;
    const perListing = bySupplier.get(m.listing.supplierId) ?? new Map();
    const prev = perListing.get(m.listingId);
    if (!prev || Number(m.allocatedQty) > Number(prev.allocatedQty)) perListing.set(m.listingId, m);
    bySupplier.set(m.listing.supplierId, perListing);
  }
  if (!bySupplier.size) redirect(`${back}?error=none`);

  const requestIds = await prisma.$transaction(
    [...bySupplier.entries()].map(([supplierId, perListing]) =>
      prisma.request.create({
        data: {
          restaurantId: restaurant.id,
          supplierId,
          prepListId: listId,
          message,
          lines: {
            create: [...perListing.values()].map((m) => ({
              listingId: m.listingId,
              quantity: m.allocatedQty,
              unit: m.allocatedUnit,
              unitPriceCents: m.listing.priceCents,
            })),
          },
        },
        select: { id: true },
      }),
    ),
  );
  await Promise.allSettled(requestIds.map((r) => notifyRequestSent(r.id)));
  redirect(`/chef/requests?sent=${requestIds.length}`);
}
