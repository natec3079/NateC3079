import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { DAYS, DAY_LABELS, weekStartFor } from "@/lib/constants";
import { loadCatalogIndex } from "@/lib/catalog";
import { convert, UNITS } from "@/lib/units";
import { pricePer, qtyUnit, shortDate, plural } from "@/lib/format";
import { Badge, Card, Notice, dangerButton, inputClass, smallButton } from "@/components/ui";
import { CopyWeek, CsvImport, QuickAdd } from "./quick-add";
import { deleteListing, toggleSoldOut, updateListing } from "./listing-actions";

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const user = await requireRole("SUPPLIER");
  const supplier = await prisma.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/supplier/profile?setup=1");

  const { week: weekParam } = await searchParams;
  const week = weekParam === "next" ? "next" : "this";
  const weekStart = weekStartFor(new Date());
  if (week === "next") weekStart.setUTCDate(weekStart.getUTCDate() + 7);

  const [listings, index, openRequests] = await Promise.all([
    prisma.listing.findMany({
      where: { supplierId: supplier.id, weekStart },
      include: { catalogItem: true },
      orderBy: [{ status: "asc" }, { catalogItem: { name: "asc" } }],
    }),
    loadCatalogIndex(),
    prisma.request.count({ where: { supplierId: supplier.id, status: "SENT" } }),
  ]);

  // Units each item can be sold in: any unit that converts to its base unit.
  const catalog = [...index.items.values()]
    .map((i) => ({
      name: i.name,
      baseUnit: i.baseUnit,
      units: UNITS.filter((u) => convert(1, u, i.baseUnit, i.id, index.conversions) !== null),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const days = DAYS.map((d, i) => {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() + i);
    return { value: d, label: `${DAY_LABELS[d]} ${date.getUTCMonth() + 1}/${date.getUTCDate()}` };
  });
  const defaultDay = supplier.deliveryDays[0] ?? "TUE";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Availability</h1>
          <p className="text-bark/70">Week of {shortDate(weekStart)} · {plural(listings.length, "item")}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/supplier" className={`${smallButton} ${week === "this" ? "border-leaf text-leaf" : ""}`}>This week</Link>
          <Link href="/supplier?week=next" className={`${smallButton} ${week === "next" ? "border-leaf text-leaf" : ""}`}>Next week</Link>
        </div>
      </div>

      {supplier.approvalStatus !== "APPROVED" && (
        <Notice>Your listings are hidden from chefs until an admin approves your profile.</Notice>
      )}
      {openRequests > 0 && (
        <Notice tone="ok">
          You have {plural(openRequests, "new request")}.{" "}
          <Link href="/supplier/requests" className="font-semibold underline">Review →</Link>
        </Notice>
      )}

      <Card title="Add an item">
        <QuickAdd catalog={catalog} week={week} days={days} defaultDay={defaultDay} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Same as last week?">
          <p className="mb-3 text-sm text-bark/70">Copy every item from the week before, then adjust amounts and prices.</p>
          <CopyWeek week={week} label="Copy last week’s list" />
        </Card>
        <Card title="Upload a spreadsheet">
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Import from CSV</summary>
            <div className="pt-2">
              <CsvImport week={week} />
            </div>
          </details>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Listed this week</h2>
        {!listings.length && <p className="text-bark/70">Nothing listed yet. Add items above or copy last week.</p>}
        {listings.map((l) => (
          <div key={l.id} className="rounded-2xl border border-sand bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold">{l.catalogItem.name}</span>
                {l.variety && <span className="text-bark/70"> · {l.variety}</span>}
                <div className="text-sm text-bark/70">
                  {qtyUnit(Number(l.quantity), l.unit)} at {pricePer(l.priceCents, l.priceUnit)} · ready {shortDate(l.readyDate)}
                </div>
              </div>
              {l.status === "SOLD_OUT" ? <Badge tone="red">Sold out</Badge> : <Badge tone="green">On sale</Badge>}
            </div>
            <form action={updateListing} className="space-y-3">
              <input type="hidden" name="id" value={l.id} />
              <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <label className="text-xs font-medium">
                  Amount ({l.unit.toLowerCase()})
                  <input name="quantity" inputMode="decimal" defaultValue={Number(l.quantity)} className={inputClass} />
                </label>
                <label className="text-xs font-medium">
                  Price ($)
                  <input name="price" inputMode="decimal" defaultValue={(l.priceCents / 100).toFixed(2)} className={inputClass} />
                </label>
                <button type="submit" className={smallButton}>Save</button>
              </div>
              <details>
                <summary className="min-h-11 cursor-pointer py-2 text-sm text-bark/70">Variety, notes, photo</summary>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input name="variety" placeholder="Variety" defaultValue={l.variety ?? ""} className={inputClass} />
                  <input name="notes" placeholder="Notes" defaultValue={l.notes ?? ""} className={inputClass} />
                  <input name="photoUrl" placeholder="https://photo link" defaultValue={l.photoUrl ?? ""} className={inputClass} />
                </div>
              </details>
            </form>
            <div className="mt-2 flex gap-2">
              <form action={toggleSoldOut}>
                <input type="hidden" name="id" value={l.id} />
                <button type="submit" className={smallButton}>{l.status === "SOLD_OUT" ? "Back on sale" : "Mark sold out"}</button>
              </form>
              <form action={deleteListing}>
                <input type="hidden" name="id" value={l.id} />
                <button type="submit" className={dangerButton}>Remove</button>
              </form>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
