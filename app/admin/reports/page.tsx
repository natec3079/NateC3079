import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { normalizeText } from "@/lib/normalize";
import { shortDate, usd } from "@/lib/format";
import { Card } from "@/components/ui";

function topCounts(values: string[], take = 15) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const v of values) {
    const key = normalizeText(v);
    if (!key) continue;
    const entry = counts.get(key) ?? { label: v.toLowerCase(), count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, take);
}

export default async function ReportsPage() {
  await requireRole("ADMIN");
  const [perWeek, lineStatus, requestStatus, requestValue, notInCatalog, noSupply, lowConfidence, restaurantsWithLists] =
    await Promise.all([
      prisma.prepList.groupBy({ by: ["weekStart"], _count: { _all: true }, orderBy: { weekStart: "desc" }, take: 8 }),
      prisma.prepListLine.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.request.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.$queryRaw<{ cents: number | null }[]>`SELECT SUM("quantity" * "unitPriceCents")::float AS cents FROM "RequestLine"`,
      prisma.prepListLine.findMany({ where: { status: "NO_MATCH", catalogItemId: null }, select: { parsedItem: true }, take: 5000 }),
      prisma.prepListLine.findMany({ where: { status: "NO_MATCH", NOT: { catalogItemId: null } }, select: { catalogItem: { select: { name: true } } }, take: 5000 }),
      prisma.prepListLine.findMany({ where: { status: "LOW_CONFIDENCE" }, select: { rawText: true }, take: 5000 }),
      prisma.prepList.groupBy({ by: ["restaurantId"] }),
    ]);

  const totalLines = lineStatus.reduce((s, r) => s + r._count._all, 0);
  const byStatus = Object.fromEntries(lineStatus.map((r) => [r.status ?? "NO_MATCH", r._count._all]));
  const matched = (byStatus.OK ?? 0) + (byStatus.PARTIAL ?? 0) + (byStatus.SUBSTITUTE ?? 0);
  const matchRate = totalLines ? Math.round((matched / totalLines) * 100) : 0;
  const requestsTotal = requestStatus.reduce((s, r) => s + r._count._all, 0);

  const list = (rows: { label: string; count: number }[], empty: string) =>
    rows.length ? (
      <ol className="space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.label} className="flex justify-between gap-2">
            <span>{r.label}</span>
            <span className="font-semibold">{r.count}</span>
          </li>
        ))}
      </ol>
    ) : (
      <p className="text-sm text-bark/70">{empty}</p>
    );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold">Reports</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card title="Lists submitted"><p className="text-3xl font-bold">{perWeek.reduce((s, w) => s + w._count._all, 0)}</p></Card>
        <Card title="Restaurants matching"><p className="text-3xl font-bold">{restaurantsWithLists.length}</p></Card>
        <Card title="Match rate"><p className="text-3xl font-bold">{matchRate}%</p><p className="text-xs text-bark/60">{matched} of {totalLines} lines</p></Card>
        <Card title="Requests sent"><p className="text-3xl font-bold">{requestsTotal}</p><p className="text-xs text-bark/60">{usd(Math.round(requestValue[0]?.cents ?? 0))} requested</p></Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Lists per week">
          {list(perWeek.map((w) => ({ label: `Week of ${shortDate(w.weekStart)}`, count: w._count._all })), "No lists yet.")}
        </Card>
        <Card title="Lines by status">
          {list(lineStatus.map((r) => ({ label: (r.status ?? "NO_MATCH").replace("_", " ").toLowerCase(), count: r._count._all })), "No lines yet.")}
        </Card>
        <Card title="Requests by status">
          {list(requestStatus.map((r) => ({ label: r.status.toLowerCase(), count: r._count._all })), "No requests yet.")}
        </Card>
        <Card title="Top unmatched: not in catalog">
          {list(topCounts(notInCatalog.map((l) => l.parsedItem ?? "")), "Nothing yet.")}
          <p className="mt-2 text-xs text-bark/60">Add these as items or synonyms in the catalog.</p>
        </Card>
        <Card title="Top unmatched: nobody has it">
          {list(topCounts(noSupply.map((l) => l.catalogItem?.name ?? "")), "Nothing yet.")}
          <p className="mt-2 text-xs text-bark/60">Demand to bring to suppliers.</p>
        </Card>
        <Card title="Lines we weren’t sure about">
          {list(topCounts(lowConfidence.map((l) => l.rawText)), "Nothing yet.")}
        </Card>
      </div>
    </div>
  );
}
