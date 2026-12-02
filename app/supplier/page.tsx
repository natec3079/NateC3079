import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { DAYS, DAY_LABELS } from "@/lib/constants";
import { Card, Notice, inputClass, labelClass, primaryButton } from "@/components/ui";
import { SupplierForm } from "./supplier-form";

export default async function SupplierPage() {
  const user = await requireRole("SUPPLIER");
  const s = await prisma.supplier.findUnique({ where: { userId: user.id } });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Your farm or hub</h1>
        <p className="text-bark/70">Restaurants find you by location, delivery area, and delivery days.</p>
      </div>

      {s && (
        <Notice tone={s.approvalStatus === "APPROVED" ? "ok" : "info"}>
          Status: <strong>{s.approvalStatus.toLowerCase()}</strong>
          {s.approvalStatus === "PENDING" && " — an admin will review your profile shortly."}
        </Notice>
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
            deliveryRadiusMi: s?.deliveryRadiusMi ?? 40,
            minOrderUsd: s ? s.minOrderCents / 100 : 0,
            deliveryDays: s?.deliveryDays ?? [],
          }}
          days={DAYS.map((d) => ({ value: d, label: DAY_LABELS[d] }))}
          labelClass={labelClass}
          inputClass={inputClass}
          buttonClass={primaryButton}
        />
      </Card>
    </div>
  );
}
