import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { shortDate } from "@/lib/format";
import { Notice, smallButton } from "@/components/ui";
import { MatchForm } from "./match-form";

export default async function MatchPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const user = await requireRole("CHEF");
  const restaurant = await prisma.restaurant.findUnique({ where: { userId: user.id } });
  if (!restaurant) redirect("/chef/profile?setup=1");

  const { from } = await searchParams;
  const [source, last] = await Promise.all([
    from ? prisma.prepList.findFirst({ where: { id: from, restaurantId: restaurant.id } }) : null,
    prisma.prepList.findFirst({ where: { restaurantId: restaurant.id }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">What do you need this week?</h1>
          <p className="text-bark/70">Paste your prep list and we’ll find who can supply each item.</p>
        </div>
        {last && !source && (
          <Link href={`/chef?from=${last.id}`} className={smallButton}>
            Reuse last list ({shortDate(last.createdAt)})
          </Link>
        )}
      </div>
      {source && <Notice>Loaded “{source.name ?? `list from ${shortDate(source.createdAt)}`}”. Edit it, then match.</Notice>}
      <MatchForm initialText={source?.rawText ?? ""} initialName={source?.name ?? ""} />
    </div>
  );
}
