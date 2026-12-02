import Link from "next/link";
import { notFound } from "next/navigation";
import type { LineStatus } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { formatQty, unitLabel, type Unit } from "@/lib/units";
import { dateTime, plural, pricePer, qtyUnit, usd } from "@/lib/format";
import { Badge, Card, Notice, primaryButton, smallButton, inputClass } from "@/components/ui";
import { createRequests, rematch, toggleFavorite } from "../../actions";

type Debug = {
  item?: { method: string; matchedTerm: string } | null;
  requestedBase?: number | null;
  baseUnit?: Unit | null;
  unitAssumed?: Unit | null;
  conversionProblem?: string | null;
  shortfallBase?: number;
  excluded?: { supplierName: string; reason: string }[];
  parse?: { llmError?: string | null };
};

type Summary = {
  supplierTotals: { supplierId: string; name: string; totalCents: number; minOrderCents: number; belowMinimum: boolean }[];
  singleSupplierOptions: { supplierId: string; name: string; linesCovered: number; linesRequested: number; totalCents: number }[];
  warnings: string[];
  listingsConsidered: number;
};

const STATUS: Record<LineStatus, { label: string; tone: "green" | "amber" | "red" | "gray" }> = {
  OK: { label: "Matched", tone: "green" },
  PARTIAL: { label: "Partial", tone: "amber" },
  SUBSTITUTE: { label: "Substitute", tone: "amber" },
  NO_MATCH: { label: "No match", tone: "red" },
  LOW_CONFIDENCE: { label: "Check line", tone: "gray" },
};

export default async function ResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireRole("CHEF");
  const { id } = await params;
  const { error } = await searchParams;

  const list = await prisma.prepList.findUnique({
    where: { id },
    include: {
      restaurant: { include: { favorites: true } },
      lines: {
        orderBy: { position: "asc" },
        include: {
          catalogItem: true,
          matches: {
            orderBy: [{ kind: "desc" }, { rank: "asc" }], // SPLIT (plan) before SINGLE_SUPPLIER (options)
            include: { listing: { include: { supplier: true, catalogItem: true } } },
          },
        },
      },
    },
  });
  // Chefs see their own lists; admins can open any list from the logs.
  if (!list || (user.role !== "ADMIN" && list.restaurant.userId !== user.id)) notFound();

  const summary = (list.summaryJson ?? { supplierTotals: [], singleSupplierOptions: [], warnings: [], listingsConsidered: 0 }) as Summary;
  const favorites = new Set(list.restaurant.favorites.map((f) => f.supplierId));
  const approved = list.restaurant.approvalStatus === "APPROVED";
  const isOwner = list.restaurant.userId === user.id;
  const counts = list.lines.reduce<Record<string, number>>((acc, l) => {
    acc[l.status ?? "NO_MATCH"] = (acc[l.status ?? "NO_MATCH"] ?? 0) + 1;
    return acc;
  }, {});
  const matchedCount = (counts.OK ?? 0) + (counts.PARTIAL ?? 0) + (counts.SUBSTITUTE ?? 0);

  const favoriteButton = (supplierId: string, name: string) =>
    isOwner && (
      <button
        type="submit"
        formAction={toggleFavorite.bind(null, supplierId)}
        aria-label={favorites.has(supplierId) ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
        title={favorites.has(supplierId) ? "Favorite supplier" : "Mark as favorite"}
        className="inline-flex min-h-11 min-w-11 items-center justify-center text-xl text-squash"
      >
        {favorites.has(supplierId) ? "★" : "☆"}
      </button>
    );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{list.name ?? "Prep list"}</h1>
          <p className="text-bark/70">
            Matched {list.matchedAt ? dateTime(list.matchedAt) : "—"} · {matchedCount} of {plural(list.lines.length, "line")} matched
          </p>
        </div>
        {isOwner && (
          <div className="flex flex-wrap gap-2">
            <form action={rematch}>
              <input type="hidden" name="listId" value={list.id} />
              <button type="submit" className={smallButton}>Re-run match</button>
            </form>
            <Link href={`/chef?from=${list.id}`} className={smallButton}>Edit list</Link>
          </div>
        )}
      </div>

      {error === "pending" && <Notice tone="error">Your restaurant is waiting for approval. You can send requests once an admin approves it.</Notice>}
      {error === "none" && <Notice tone="error">Check at least one item to request.</Notice>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Best-price plan">
          <p className="text-3xl font-bold">{usd(list.planTotalCents ?? 0)}</p>
          <p className="text-sm text-bark/70">Cheapest way to cover your list, split across suppliers.</p>
        </Card>
        <Card title="By supplier">
          {summary.supplierTotals.length ? (
            <ul className="space-y-1 text-sm">
              {summary.supplierTotals.map((t) => (
                <li key={t.supplierId} className="flex justify-between gap-2">
                  <span>{t.name}</span>
                  <span className={t.belowMinimum ? "text-tomato" : ""}>{usd(t.totalCents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-bark/70">No suppliers in the plan.</p>
          )}
        </Card>
        <Card title="One supplier for everything?">
          {summary.singleSupplierOptions.length ? (
            <ul className="space-y-1 text-sm">
              {summary.singleSupplierOptions.slice(0, 3).map((o) => (
                <li key={o.supplierId} className="flex justify-between gap-2">
                  <span>{o.name}: {o.linesCovered} of {o.linesRequested} lines</span>
                  <span>{usd(o.totalCents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-bark/70">No single supplier covers a full line.</p>
          )}
        </Card>
      </div>
      {summary.warnings.map((w) => (
        <Notice key={w} tone="error">{w}</Notice>
      ))}

      <form action={createRequests} className="space-y-4">
        <input type="hidden" name="listId" value={list.id} />
        <div className="hidden grid-cols-[minmax(0,1fr)_7rem_minmax(0,2fr)] gap-4 px-4 text-xs font-semibold uppercase tracking-wide text-bark/60 md:grid">
          <span>Item</span>
          <span>Status</span>
          <span>Supplier, amount, price</span>
        </div>

        {list.lines.map((line) => {
          const debug = (line.debugJson ?? {}) as Debug;
          const plan = line.matches.filter((m) => m.kind === "SPLIT");
          const planListingIds = new Set(plan.map((m) => m.listingId));
          const options = line.matches.filter((m) => m.kind === "SINGLE_SUPPLIER" && !planListingIds.has(m.listingId));
          const status = STATUS[line.status ?? "NO_MATCH"];
          const baseUnit = debug.baseUnit ?? null;

          return (
            <div key={line.id} className="grid gap-3 rounded-2xl border border-sand bg-white p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_7rem_minmax(0,2fr)] md:gap-4">
              <div>
                <div className="font-mono text-sm text-bark/70">{line.rawText}</div>
                <div className="font-semibold">
                  {line.quantity !== null && line.unit ? `${qtyUnit(Number(line.quantity), line.unit)} ` : ""}
                  {line.catalogItem?.name ?? line.parsedItem ?? "—"}
                </div>
                {debug.unitAssumed && <div className="text-xs text-bark/60">Read as {unitLabel(debug.unitAssumed)}</div>}
                {line.notes && <div className="text-xs text-bark/60">Note: {line.notes}</div>}
              </div>
              <div>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <div className="space-y-2">
                {plan.map((m) => (
                  <label key={m.id} className="flex items-start gap-3 rounded-xl bg-cream p-2">
                    <input type="checkbox" name="match" value={m.id} defaultChecked className="mt-1 h-5 w-5 shrink-0 accent-leaf" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-x-3">
                        <span className="font-medium">
                          {qtyUnit(Number(m.allocatedQty), m.allocatedUnit)} · {m.listing.supplier.name}
                          {m.isSubstitute && <span className="text-squash"> · {m.listing.catalogItem.name}</span>}
                        </span>
                        <span className="font-semibold">{usd(m.totalCents)}</span>
                      </span>
                      <span className="block text-sm text-bark/70">
                        {pricePer(m.listing.priceCents, m.listing.priceUnit)} · {m.explanation}
                      </span>
                    </span>
                    {favoriteButton(m.listing.supplierId, m.listing.supplier.name)}
                  </label>
                ))}

                {line.status === "PARTIAL" && baseUnit && (
                  <p className="text-sm text-tomato">
                    Short {formatQty(debug.shortfallBase ?? 0)} {unitLabel(baseUnit)}: no one else listed more this week.
                  </p>
                )}
                {line.status === "NO_MATCH" && (
                  <div className="text-sm text-bark/70">
                    {!line.catalogItemId ? (
                      <p>We don’t recognize this item yet. Check the spelling; we log it so we can add it.</p>
                    ) : debug.excluded?.length ? (
                      <ul className="list-disc pl-5">
                        {debug.excluded.slice(0, 4).map((e, i) => (
                          <li key={i}>{e.supplierName}: {e.reason}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No one has listed {line.catalogItem?.name ?? "this"} this week.</p>
                    )}
                  </div>
                )}
                {line.status === "LOW_CONFIDENCE" && (
                  <p className="text-sm text-bark/70">
                    {debug.conversionProblem ??
                      (line.quantity === null
                        ? "Add an amount (like “2 bunches”) so we can price it."
                        : `We read this as “${line.parsedItem}”. Edit the line if that’s wrong.`)}
                  </p>
                )}

                {options.length > 0 && (
                  <details>
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-leaf">
                      {plan.length ? "Other options" : "Options"} ({options.length})
                    </summary>
                    <div className="space-y-2">
                      {options.map((m) => (
                        <label key={m.id} className="flex items-start gap-3 rounded-xl border border-sand p-2">
                          <input
                            type="checkbox"
                            name="match"
                            value={m.id}
                            disabled={!(Number(m.allocatedQty) > 0)}
                            className="mt-1 h-5 w-5 shrink-0 accent-leaf"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center justify-between gap-x-3">
                              <span className="font-medium">
                                {Number(m.allocatedQty) > 0 ? `${qtyUnit(Number(m.allocatedQty), m.allocatedUnit)} · ` : ""}
                                {m.listing.supplier.name}
                                {m.isSubstitute && <span className="text-squash"> · {m.listing.catalogItem.name}</span>}
                              </span>
                              {Number(m.allocatedQty) > 0 && <span>{usd(m.totalCents)}</span>}
                            </span>
                            <span className="block text-sm text-bark/70">
                              {pricePer(m.listing.priceCents, m.listing.priceUnit)} · {m.explanation}
                            </span>
                          </span>
                          {favoriteButton(m.listing.supplierId, m.listing.supplier.name)}
                        </label>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          );
        })}

        {isOwner && (
          <Card title="Request order">
            <p className="mb-3 text-sm text-bark/70">
              We’ll send each supplier the checked items. They confirm with you directly; nothing is charged in PrepMatch.
            </p>
            {!approved && (
              <div className="mb-3">
                <Notice>Your restaurant is waiting for approval, so requests can’t be sent yet.</Notice>
              </div>
            )}
            <label htmlFor="message" className="mb-1 block text-sm font-medium">Note to suppliers (optional)</label>
            <textarea id="message" name="message" rows={2} placeholder="Deliver to the back door before 10am" className={`${inputClass} mb-3`} />
            <button type="submit" disabled={!approved} className={primaryButton}>
              Request order
            </button>
          </Card>
        )}
      </form>
    </div>
  );
}
