"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DAYS } from "@/lib/constants";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { geocodeAddress } from "@/lib/geo";

export type ProfileState = { error?: string; ok?: boolean; geocoded?: boolean };

const schema = z.object({
  name: z.string().trim().min(2, "Enter the restaurant name.").max(120),
  address: z.string().trim().min(5, "Enter a street address.").max(200),
  city: z.string().trim().min(2, "Enter a city.").max(80),
  zip: z.string().trim().regex(/^\d{5}$/, "ZIP must be 5 digits.").optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  deliveryDays: z.array(z.enum(DAYS)).min(1, "Pick at least one delivery day."),
  digestOptIn: z.boolean(),
});

export async function saveRestaurant(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireRole("CHEF");

  const parsed = schema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    city: formData.get("city") ?? "Baltimore",
    zip: formData.get("zip") ?? "",
    phone: formData.get("phone") ?? "",
    deliveryDays: formData.getAll("deliveryDays"),
    digestOptIn: formData.get("digestOptIn") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  // Only geocode when the address changed or we never found coordinates.
  const existing = await prisma.restaurant.findUnique({ where: { userId: user.id } });
  const addressChanged = !existing || existing.address !== data.address || existing.city !== data.city || existing.zip !== (data.zip || null);
  let coords = existing && !addressChanged ? { lat: existing.lat, lng: existing.lng } : { lat: null as number | null, lng: null as number | null };
  if (addressChanged || existing?.lat == null) {
    const geo = await geocodeAddress([data.address, data.zip].filter(Boolean).join(" "), data.city, "MD");
    coords = { lat: geo?.lat ?? null, lng: geo?.lng ?? null };
  }

  const fields = {
    name: data.name,
    address: data.address,
    city: data.city,
    zip: data.zip || null,
    phone: data.phone || null,
    deliveryDays: data.deliveryDays,
    digestOptIn: data.digestOptIn,
    ...coords,
  };

  await prisma.restaurant.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...fields },
    update: fields,
  });
  revalidatePath("/chef/profile");
  return { ok: true, geocoded: coords.lat !== null };
}
