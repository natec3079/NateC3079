import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { DAYS, DAY_LABELS } from "@/lib/constants";
import { Card, Notice, inputClass, labelClass, primaryButton } from "@/components/ui";
import { ProfileForm } from "./profile-form";

export default async function ChefPage() {
  const user = await requireRole("CHEF");
  const restaurant = await prisma.restaurant.findUnique({ where: { userId: user.id } });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Your restaurant</h1>
        <p className="text-bark/70">Suppliers see your address to estimate distance and delivery.</p>
      </div>

      {restaurant && (
        <Notice tone={restaurant.approvalStatus === "APPROVED" ? "ok" : "info"}>
          Status: <strong>{restaurant.approvalStatus.toLowerCase()}</strong>
          {restaurant.approvalStatus === "PENDING" && " — an admin will review your profile shortly."}
        </Notice>
      )}

      <Card title="Restaurant profile">
        <ProfileForm
          defaults={{
            name: restaurant?.name ?? "",
            address: restaurant?.address ?? "",
            zip: restaurant?.zip ?? "",
            phone: restaurant?.phone ?? "",
            deliveryDays: restaurant?.deliveryDays ?? [],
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
