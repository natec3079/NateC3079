import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { DAYS, DAY_LABELS } from "@/lib/constants";
import { Card, Notice } from "@/components/ui";
import { SupplierForm } from "./supplier-form";

export default async function SupplierProfilePage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const user = await requireRole("SUPPLIER");
  const { setup } = await searchParams;
  const s = await prisma.supplier.findUnique({ where: { userId: user.id } });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Your farm or hub</h1>
        <p className="text-bark/70">Restaurants find you by location, delivery area, and delivery days.</p>
      </div>

      {setup && !s && <Notice>Set up your profile first, then post this week’s availability.</Notice>}
      {s && (
        <Notice tone={s.approvalStatus === "APPROVED" ? "ok" : "info"}>
          Status: <strong>{s.approvalStatus.toLowerCase()}</strong>
          {s.approvalStatus === "PENDING" && " — your listings stay hidden from chefs until an admin approves you."}
        </Notice>
      )}
      {s && s.lat === null && (
        <Notice tone="error">We couldn’t locate this address, so restaurants won’t see your distance. Check the street and city.</Notice>
      )}

      <Card title="Supplier profile">
        <SupplierForm
          defaults={{
            name: s?.name ?? "",
            type: s?.type ?? "FARM",
            address: s?.address ?? "",
            city: s?.city ?? "Baltimore",
            phone: s?.phone ?? "",
            certifications: s?.certifications.join(", ") ?? "",
            photos: s?.photos.join("\n") ?? "",
            deliveryRadiusMi: s?.deliveryRadiusMi ?? 40,
            minOrderUsd: s ? s.minOrderCents / 100 : 0,
            deliveryDays: s?.deliveryDays ?? [],
          }}
          days={DAYS.map((d) => ({ value: d, label: DAY_LABELS[d] }))}
          isNew={!s}
        />
      </Card>
    </div>
  );
}
