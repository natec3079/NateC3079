"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DAYS } from "@/lib/constants";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { geocodeAddress } from "@/lib/geo";

export type ProfileState = { error?: string; ok?: boolean };

const schema = z.object({
  name: z.string().trim().min(2, "Enter the restaurant name."),
  address: z.string().trim().min(5, "Enter a street address."),
  zip: z.string().trim().regex(/^\d{5}$/, "ZIP must be 5 digits.").optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  deliveryDays: z.array(z.enum(DAYS)).min(1, "Pick at least one delivery day."),
});

export async function saveRestaurant(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireRole("CHEF");

  const parsed = schema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    zip: formData.get("zip") ?? "",
    phone: formData.get("phone") ?? "",
    deliveryDays: formData.getAll("deliveryDays"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  const geo = await geocodeAddress(data.address, "Baltimore", "MD");
  const fields = {
    name: data.name,
    address: data.address,
    zip: data.zip || null,
    phone: data.phone || null,
    deliveryDays: data.deliveryDays,
    lat: geo?.lat ?? null,
    lng: geo?.lng ?? null,
  };

  await prisma.restaurant.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...fields },
    update: fields,
  });
  revalidatePath("/chef");
  return { ok: true };
}
