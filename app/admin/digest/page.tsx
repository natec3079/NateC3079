import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { buildDigest } from "@/lib/digest";
import { Card, Notice, primaryButton, smallButton } from "@/components/ui";
import { Flash } from "@/components/flash";
import { sendDigestNow } from "../actions";

export default async function DigestPage({ searchParams }: { searchParams: Promise<{ r?: string; ok?: string; error?: string }> }) {
  await requireRole("ADMIN");
  const { r, ok, error } = await searchParams;
  const restaurants = await prisma.restaurant.findMany({
    where: { approvalStatus: "APPROVED" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, digestOptIn: true },
  });
  const selected = restaurants.find((x) => x.id === r) ?? restaurants[0];
  const digest = selected ? await buildDigest(selected.id) : null;
  const optedIn = restaurants.filter((x) => x.digestOptIn).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold">Weekly email</h1>
      <Flash ok={ok} error={error} />
      <Card title="Send">
        <p className="mb-3 text-sm text-bark/70">
          Sends automatically every Monday morning (Vercel Cron). {optedIn} approved restaurants are opted in.
        </p>
        <form action={sendDigestNow}>
          <button type="submit" className={primaryButton}>Send this week’s email now</button>
        </form>
      </Card>
      <Card title="Preview">
        <div className="mb-3 flex flex-wrap gap-2">
          {restaurants.map((x) => (
            <Link key={x.id} href={`/admin/digest?r=${x.id}`} className={`${smallButton} ${x.id === selected?.id ? "border-leaf text-leaf" : ""}`}>
              {x.name}
            </Link>
          ))}
        </div>
        {digest ? (
          <>
            <p className="mb-2 text-sm"><strong>Subject:</strong> {digest.subject}</p>
            <iframe title="Email preview" sandbox="" srcDoc={digest.html} className="h-[32rem] w-full rounded-xl border border-sand bg-white" />
          </>
        ) : (
          <Notice>Nothing available near this restaurant this week, so no email would be sent.</Notice>
        )}
      </Card>
    </div>
  );
}
