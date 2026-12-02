"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DAYS } from "@/lib/constants";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { geocodeAddress } from "@/lib/geo";

export type ProfileState = { error?: string; ok?: boolean };

const schema = z.object({
  name: z.string().trim().min(2, "Enter your farm or hub name."),
  type: z.enum(["FARM", "FOOD_HUB"]),
  address: z.string().trim().min(5, "Enter a street address."),
  city: z.string().trim().min(2, "Enter a city."),
  phone: z.string().trim().max(30).optional(),
  certifications: z.string().trim().max(300).optional(),
  deliveryRadiusMi: z.coerce.number().min(1).max(200),
  minOrderUsd: z.coerce.number().min(0).max(100000),
  deliveryDays: z.array(z.enum(DAYS)).min(1, "Pick at least one delivery day."),
});

export async function saveSupplier(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireRole("SUPPLIER");

  const parsed = schema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    address: formData.get("address"),
    city: formData.get("city"),
    phone: formData.get("phone") ?? "",
    certifications: formData.get("certifications") ?? "",
    deliveryRadiusMi: formData.get("deliveryRadiusMi"),
    minOrderUsd: formData.get("minOrderUsd"),
    deliveryDays: formData.getAll("deliveryDays"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const geo = await geocodeAddress(d.address, d.city, "MD");
  const fields = {
    name: d.name,
    type: d.type,
    address: d.address,
    city: d.city,
    phone: d.phone || null,
    certifications: (d.certifications ?? "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean),
    deliveryRadiusMi: d.deliveryRadiusMi,
    minOrderCents: Math.round(d.minOrderUsd * 100),
    deliveryDays: d.deliveryDays,
    lat: geo?.lat ?? null,
    lng: geo?.lng ?? null,
  };

  await prisma.supplier.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...fields },
    update: fields,
  });
  revalidatePath("/supplier");
  return { ok: true };
}
