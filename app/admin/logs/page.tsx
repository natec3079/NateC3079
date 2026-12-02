import Link from "next/link";
import type { LineStatus, Prisma } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { Badge, inputClass, smallButton } from "@/components/ui";

const STATUSES: LineStatus[] = ["NO_MATCH", "LOW_CONFIDENCE", "PARTIAL", "SUBSTITUTE", "OK"];
const TONE: Record<LineStatus, "green" | "amber" | "red" | "gray"> = {
  OK: "green", PARTIAL: "amber", SUBSTITUTE: "amber", NO_MATCH: "red", LOW_CONFIDENCE: "gray",
};

type Debug = {
  item?: { method: string; matchedTerm: string; confidence: number } | null;
  parse?: { method: string; confidence: number; llmError?: string | null };
  conversionProblem?: string | null;
  excluded?: { supplierName: string; reason: string }[];
  candidateCount?: number;
};

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireRole("ADMIN");
  const { status, q = "" } = await searchParams;
  const where: Prisma.PrepListLineWhereInput = {
    ...(status && STATUSES.includes(status as LineStatus) ? { status: status as LineStatus } : {}),
    ...(q.trim() ? { rawText: { contains: q.trim(), mode: "insensitive" } } : {}),
  };
  const lines = await prisma.prepListLine.findMany({
    where,
    orderBy: { prepList: { createdAt: "desc" } },
    take: 100,
    include: { catalogItem: true, prepList: { include: { restaurant: { select: { name: true } } } } },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-3xl font-bold">Parse and match log</h1>
      <p className="text-bark/70">The latest 100 lines. Use this to spot missing synonyms, units, and items.</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/logs" className={`${smallButton} ${!status ? "border-leaf text-leaf" : ""}`}>All</Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/logs?status=${s}`} className={`${smallButton} ${status === s ? "border-leaf text-leaf" : ""}`}>
            {s.replace("_", " ").toLowerCase()}
          </Link>
        ))}
      </div>
      <form action="/admin/logs" className="flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="Search line text" aria-label="Search line text" className={inputClass} />
        <button type="submit" className={smallButton}>Search</button>
      </form>

      <div className="space-y-2">
        {!lines.length && <p className="text-bark/70">No lines match.</p>}
        {lines.map((l) => {
          const d = (l.debugJson ?? {}) as Debug;
          return (
            <div key={l.id} className="rounded-xl border border-sand bg-white p-3 text-sm shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono">{l.rawText}</span>
                <Badge tone={TONE[l.status ?? "NO_MATCH"]}>{(l.status ?? "NO_MATCH").replace("_", " ").toLowerCase()}</Badge>
              </div>
              <div className="mt-1 grid gap-x-4 text-bark/70 sm:grid-cols-2">
                <span>
                  Parsed: {l.quantity !== null ? Number(l.quantity) : "—"} {l.unit?.toLowerCase() ?? "—"} · “{l.parsedItem ?? ""}” via{" "}
                  {d.parse?.method ?? l.parseMethod} ({(d.parse?.confidence ?? 0).toFixed(2)})
                </span>
                <span>
                  Item: {l.catalogItem?.name ?? "not in catalog"}
                  {d.item ? ` via ${d.item.method} “${d.item.matchedTerm}” (${d.item.confidence.toFixed(2)})` : ""}
                </span>
                <span>
                  {d.candidateCount ?? 0} candidates, {d.excluded?.length ?? 0} excluded
                  {d.conversionProblem ? ` · ${d.conversionProblem}` : ""}
                </span>
                <span>
                  <Link href={`/chef/lists/${l.prepListId}`} className="text-leaf underline">
                    {l.prepList.restaurant.name}
                  </Link>{" "}
                  · {dateTime(l.prepList.createdAt)}
                </span>
              </div>
              {d.parse?.llmError && <div className="mt-1 text-tomato">LLM: {d.parse.llmError}</div>}
              {!!d.excluded?.length && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-bark/70">Why listings were excluded</summary>
                  <ul className="list-disc pl-5">
                    {d.excluded.map((e, i) => (
                      <li key={i}>{e.supplierName}: {e.reason}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
