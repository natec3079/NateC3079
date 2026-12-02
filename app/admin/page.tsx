import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";

export default async function AdminPage() {
  await requireRole("ADMIN");
  const [pendingSuppliers, pendingRestaurants, users] = await Promise.all([
    prisma.supplier.count({ where: { approvalStatus: "PENDING" } }),
    prisma.restaurant.count({ where: { approvalStatus: "PENDING" } }),
    prisma.user.count(),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">Admin</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card title="Pending suppliers">
          <p className="text-3xl font-bold">{pendingSuppliers}</p>
        </Card>
        <Card title="Pending restaurants">
          <p className="text-3xl font-bold">{pendingRestaurants}</p>
        </Card>
        <Card title="Users">
          <p className="text-3xl font-bold">{users}</p>
        </Card>
      </div>
      <p className="text-sm text-bark/60">Approvals, catalog, and reports arrive in later build steps.</p>
    </div>
  );
}
