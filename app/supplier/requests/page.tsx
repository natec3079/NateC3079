import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { dateTime, qtyUnit, usd } from "@/lib/format";
import { Badge, dangerButton, inputClass, primaryButton, secondaryButton } from "@/components/ui";
import { STATUS_TONE } from "@/components/request-status";
import { respondToRequest } from "./actions";

export default async function SupplierRequestsPage() {
  const user = await requireRole("SUPPLIER");
  const supplier = await prisma.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/supplier/profile?setup=1");

  const requests = await prisma.request.findMany({
    where: { supplierId: supplier.id },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 50,
    include: {
      restaurant: { include: { user: { select: { email: true } } } },
      lines: { include: { listing: { include: { catalogItem: true } } } },
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-bold">Requests</h1>
      {!requests.length && <p className="text-bark/70">No requests yet. They’ll show up here and in your email.</p>}
      {requests.map((r) => {
        const total = r.lines.reduce((s, l) => s + Math.round(Number(l.quantity) * l.unitPriceCents), 0);
        const open = r.status === "SENT";
        return (
          <div key={r.id} className="rounded-2xl border border-sand bg-white p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold">{r.restaurant.name}</div>
                <div className="text-sm text-bark/70">
                  {r.restaurant.address}, {r.restaurant.city} · receives {r.restaurant.deliveryDays.join("/")}
                </div>
                <div className="text-sm text-bark/70">
                  {r.restaurant.user.email}
                  {r.restaurant.phone ? ` · ${r.restaurant.phone}` : ""} · sent {dateTime(r.createdAt)}
                </div>
              </div>
              <Badge tone={STATUS_TONE[r.status]}>{open ? "New" : r.status.toLowerCase()}</Badge>
            </div>
            {r.message && <p className="mb-2 rounded-lg bg-cream p-2 text-sm">“{r.message}”</p>}
            <form action={respondToRequest.bind(null, "accept")} className="space-y-3">
              <input type="hidden" name="requestId" value={r.id} />
              <ul className="space-y-2">
                {r.lines.map((l) => (
                  <li key={l.id} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
                    <span>
                      {qtyUnit(Number(l.quantity), l.unit)} {l.listing.catalogItem.name} @ {usd(l.unitPriceCents)}
                      {!open && l.adjustedQty !== null && Number(l.adjustedQty) !== Number(l.quantity) && (
                        <span className="text-squash"> → {qtyUnit(Number(l.adjustedQty), l.unit)}</span>
                      )}
                    </span>
                    {open ? (
                      <label className="flex items-center gap-1 text-xs">
                        Send
                        <input
                          name={`qty-${l.id}`}
                          inputMode="decimal"
                          defaultValue={Number(l.quantity)}
                          aria-label={`Amount of ${l.listing.catalogItem.name} you can send`}
                          className={`${inputClass} w-24`}
                        />
                      </label>
                    ) : (
                      <span>{usd(Math.round(Number(l.adjustedQty ?? l.quantity) * l.unitPriceCents))}</span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex justify-between border-t border-sand pt-2 text-sm font-semibold">
                <span>Requested total</span>
                <span>{usd(total)}</span>
              </div>
              {open ? (
                <>
                  <textarea name="note" rows={2} placeholder="Note to the chef (delivery time, substitutions…)" className={inputClass} />
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" formAction={respondToRequest.bind(null, "accept")} className={primaryButton}>Accept all</button>
                    <button type="submit" formAction={respondToRequest.bind(null, "adjust")} className={secondaryButton}>Send adjusted amounts</button>
                    <button type="submit" formAction={respondToRequest.bind(null, "decline")} className={dangerButton}>Decline</button>
                  </div>
                </>
              ) : (
                r.supplierNote && <p className="text-sm">Your note: {r.supplierNote}</p>
              )}
            </form>
          </div>
        );
      })}
    </div>
  );
}
