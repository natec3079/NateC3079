import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { dateTime, plural, qtyUnit, usd } from "@/lib/format";
import { Badge, Notice } from "@/components/ui";
import { STATUS_TONE } from "@/components/request-status";


export default async function ChefRequestsPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const user = await requireRole("CHEF");
  const restaurant = await prisma.restaurant.findUnique({ where: { userId: user.id } });
  if (!restaurant) redirect("/chef/profile?setup=1");
  const { sent } = await searchParams;

  const requests = await prisma.request.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { supplier: true, lines: { include: { listing: { include: { catalogItem: true } } } } },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-bold">Requests</h1>
      {sent && <Notice tone="ok">Sent {plural(Number(sent), "request")}. Suppliers will confirm with you directly.</Notice>}
      {!requests.length && <p className="text-bark/70">No requests yet. Match a list, check items, and tap “Request order”.</p>}
      {requests.map((r) => {
        const total = r.lines.reduce((s, l) => s + Math.round(Number(l.adjustedQty ?? l.quantity) * l.unitPriceCents), 0);
        return (
          <div key={r.id} className="rounded-2xl border border-sand bg-white p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{r.supplier.name}</div>
                <div className="text-sm text-bark/70">Sent {dateTime(r.createdAt)}</div>
              </div>
              <Badge tone={STATUS_TONE[r.status]}>{r.status === "SENT" ? "Waiting" : r.status.toLowerCase()}</Badge>
            </div>
            <ul className="space-y-1 text-sm">
              {r.lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <span>
                    {qtyUnit(Number(l.quantity), l.unit)} {l.listing.catalogItem.name}
                    {l.adjustedQty !== null && Number(l.adjustedQty) !== Number(l.quantity) && (
                      <span className="text-squash"> → {qtyUnit(Number(l.adjustedQty), l.unit)}</span>
                    )}
                    {l.status === "DECLINED" && <span className="text-tomato"> (declined)</span>}
                  </span>
                  <span>{usd(Math.round(Number(l.adjustedQty ?? l.quantity) * l.unitPriceCents))}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-sand pt-2 text-sm font-semibold">
              <span>Total</span>
              <span>{usd(total)}</span>
            </div>
            {r.supplierNote && <p className="mt-2 text-sm">Supplier note: {r.supplierNote}</p>}
          </div>
        );
      })}
    </div>
  );
}
