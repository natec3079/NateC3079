import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { plural, shortDate, usd } from "@/lib/format";
import { smallButton } from "@/components/ui";

export default async function ListsPage() {
  const user = await requireRole("CHEF");
  const restaurant = await prisma.restaurant.findUnique({ where: { userId: user.id } });
  if (!restaurant) redirect("/chef/profile?setup=1");
  const lists = await prisma.prepList.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { _count: { select: { lines: true } }, lines: { select: { status: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-bold">Saved lists</h1>
      {!lists.length && (
        <p className="text-bark/70">
          No lists yet. <Link href="/chef" className="font-semibold text-leaf underline">Match your first list →</Link>
        </p>
      )}
      {lists.map((l) => {
        const matched = l.lines.filter((x) => x.status === "OK" || x.status === "PARTIAL" || x.status === "SUBSTITUTE").length;
        return (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand bg-white p-4 shadow-sm">
            <Link href={`/chef/lists/${l.id}`} className="min-w-0 flex-1">
              <div className="font-semibold">{l.name ?? `List from ${shortDate(l.createdAt)}`}</div>
              <div className="text-sm text-bark/70">
                Week of {shortDate(l.weekStart)} · {matched} of {plural(l._count.lines, "line")} matched · {usd(l.planTotalCents ?? 0)}
              </div>
            </Link>
            <Link href={`/chef?from=${l.id}`} className={smallButton}>Reuse</Link>
          </div>
        );
      })}
    </div>
  );
}
