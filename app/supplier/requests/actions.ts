"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { notifyRequestAnswered } from "@/lib/notify";

/**
 * Accept, adjust, or decline a request. Accepted amounts come off the listing's available
 * quantity so other chefs don't request stock that's already promised.
 */
export async function respondToRequest(decision: "accept" | "adjust" | "decline", formData: FormData) {
  const user = await requireRole("SUPPLIER");
  const supplier = await prisma.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/supplier/profile?setup=1");

  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000) || null;

  const request = await prisma.request.findFirst({
    where: { id: requestId, supplierId: supplier.id, status: "SENT" },
    include: { lines: true },
  });
  if (!request) redirect("/supplier/requests");

  await prisma.$transaction(async (tx) => {
    let anyChanged = false;
    for (const line of request.lines) {
      const asked = Number(line.quantity);
      let qty = asked;
      if (decision === "decline") qty = 0;
      if (decision === "adjust") {
        const raw = Number(formData.get(`qty-${line.id}`));
        qty = Number.isFinite(raw) ? Math.max(0, Math.min(raw, 100000)) : asked;
      }
      const status = qty === 0 ? "DECLINED" : qty === asked ? "ACCEPTED" : "ADJUSTED";
      if (status !== "ACCEPTED") anyChanged = true;
      await tx.requestLine.update({ where: { id: line.id }, data: { status, adjustedQty: qty } });

      if (qty > 0) {
        const listing = await tx.listing.findUniqueOrThrow({ where: { id: line.listingId } });
        const remaining = Math.max(0, Number(listing.quantity) - qty);
        await tx.listing.update({
          where: { id: listing.id },
          data: { quantity: remaining, status: remaining === 0 ? "SOLD_OUT" : listing.status },
        });
      }
    }
    const status = decision === "decline" ? "DECLINED" : anyChanged ? "ADJUSTED" : "ACCEPTED";
    await tx.request.update({ where: { id: request.id }, data: { status, supplierNote: note, respondedAt: new Date() } });
  });

  await notifyRequestAnswered(request.id);
  revalidatePath("/supplier/requests");
  revalidatePath("/supplier");
}
