import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { DAYS, DAY_LABELS } from "@/lib/constants";
import { Card, Notice } from "@/components/ui";
import { ProfileForm } from "./profile-form";

export default async function ChefProfilePage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const user = await requireRole("CHEF");
  const { setup } = await searchParams;
  const restaurant = await prisma.restaurant.findUnique({ where: { userId: user.id } });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Your restaurant</h1>
        <p className="text-bark/70">We use your address to show distance to each farm and who delivers to you.</p>
      </div>

      {setup && !restaurant && <Notice>Set up your restaurant first, then paste your prep list.</Notice>}
      {restaurant && (
        <Notice tone={restaurant.approvalStatus === "APPROVED" ? "ok" : "info"}>
          Status: <strong>{restaurant.approvalStatus.toLowerCase()}</strong>
          {restaurant.approvalStatus === "PENDING" &&
            " — you can match lists now; sending requests to suppliers opens once an admin approves you."}
        </Notice>
      )}
      {restaurant && restaurant.lat === null && (
        <Notice tone="error">
          We couldn’t locate this address, so distances and delivery areas aren’t applied. Check the street and ZIP.
        </Notice>
      )}

      <Card title="Restaurant profile">
        <ProfileForm
          defaults={{
            name: restaurant?.name ?? "",
            address: restaurant?.address ?? "",
            city: restaurant?.city ?? "Baltimore",
            zip: restaurant?.zip ?? "",
            phone: restaurant?.phone ?? "",
            deliveryDays: restaurant?.deliveryDays ?? [],
            digestOptIn: restaurant?.digestOptIn ?? true,
          }}
          days={DAYS.map((d) => ({ value: d, label: DAY_LABELS[d] }))}
          isNew={!restaurant}
        />
      </Card>
    </div>
  );
}
