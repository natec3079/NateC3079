import type { ApprovalStatus } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { weekStartFor } from "@/lib/constants";
import { dateTime } from "@/lib/format";
import { Badge, Card, smallButton, dangerButton } from "@/components/ui";
import { setApproval } from "./actions";

const TONE: Record<ApprovalStatus, "green" | "amber" | "red"> = { APPROVED: "green", PENDING: "amber", REJECTED: "red" };

function ApprovalButtons({ kind, id, status }: { kind: "supplier" | "restaurant"; id: string; status: ApprovalStatus }) {
  return (
    <div className="flex gap-2">
      {status !== "APPROVED" && (
        <form action={setApproval}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="APPROVED" />
          <button type="submit" className={smallButton}>Approve</button>
        </form>
      )}
      {status !== "REJECTED" && (
        <form action={setApproval}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="REJECTED" />
          <button type="submit" className={dangerButton}>Reject</button>
        </form>
      )}
    </div>
  );
}

export default async function AdminPage() {
  await requireRole("ADMIN");
  const weekStart = weekStartFor(new Date());
  const [suppliers, restaurants, users, listingsThisWeek, openRequests] = await Promise.all([
    prisma.supplier.findMany({ orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }], include: { user: { select: { email: true } } } }),
    prisma.restaurant.findMany({ orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }], include: { user: { select: { email: true } } } }),
    prisma.user.count(),
    prisma.listing.count({ where: { weekStart, status: "ACTIVE" } }),
    prisma.request.count({ where: { status: "SENT" } }),
  ]);
  // Pending first (enum order is PENDING, APPROVED, REJECTED).
  const pendingS = suppliers.filter((s) => s.approvalStatus === "PENDING").length;
  const pendingR = restaurants.filter((r) => r.approvalStatus === "PENDING").length;

  const row = (kind: "supplier" | "restaurant", r: (typeof suppliers)[number] | (typeof restaurants)[number]) => (
    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-sand py-3 last:border-0">
      <div className="min-w-0">
        <div className="font-medium">
          {r.name} <Badge tone={TONE[r.approvalStatus]}>{r.approvalStatus.toLowerCase()}</Badge>
        </div>
        <div className="text-sm text-bark/70">
          {r.user.email} · {r.address}, {r.city} · joined {dateTime(r.createdAt)}
        </div>
      </div>
      <ApprovalButtons kind={kind} id={r.id} status={r.approvalStatus} />
    </li>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold">Admin</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card title="Pending">
          <p className="text-3xl font-bold">{pendingS + pendingR}</p>
        </Card>
        <Card title="Users">
          <p className="text-3xl font-bold">{users}</p>
        </Card>
        <Card title="Listings this week">
          <p className="text-3xl font-bold">{listingsThisWeek}</p>
        </Card>
        <Card title="Open requests">
          <p className="text-3xl font-bold">{openRequests}</p>
        </Card>
      </div>
      <Card title={`Suppliers (${pendingS} pending)`}>
        <ul>{suppliers.map((s) => row("supplier", s))}</ul>
      </Card>
      <Card title={`Restaurants (${pendingR} pending)`}>
        <ul>{restaurants.map((r) => row("restaurant", r))}</ul>
      </Card>
    </div>
  );
}
