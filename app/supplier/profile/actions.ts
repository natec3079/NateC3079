"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DAYS } from "@/lib/constants";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { geocodeAddress } from "@/lib/geo";

export type ProfileState = { error?: string; ok?: boolean };

const schema = z.object({
  name: z.string().trim().min(2, "Enter your farm or hub name.").max(120),
  type: z.enum(["FARM", "FOOD_HUB"]),
  address: z.string().trim().min(5, "Enter a street address.").max(200),
  city: z.string().trim().min(2, "Enter a city.").max(80),
  phone: z.string().trim().max(30).optional(),
  certifications: z.string().trim().max(300).optional(),
  photos: z.array(z.string().url("Photo links must be full https:// URLs.").startsWith("https://", "Photo links must start with https://")).max(8, "Up to 8 photos."),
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
    photos: String(formData.get("photos") ?? "").split(/\s+/).map((p) => p.trim()).filter(Boolean),
    deliveryRadiusMi: formData.get("deliveryRadiusMi"),
    minOrderUsd: formData.get("minOrderUsd"),
    deliveryDays: formData.getAll("deliveryDays"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const existing = await prisma.supplier.findUnique({ where: { userId: user.id } });
  const addressChanged = !existing || existing.address !== d.address || existing.city !== d.city;
  let coords = existing && !addressChanged ? { lat: existing.lat, lng: existing.lng } : { lat: null as number | null, lng: null as number | null };
  if (addressChanged || existing?.lat == null) {
    const geo = await geocodeAddress(d.address, d.city, "MD");
    coords = { lat: geo?.lat ?? null, lng: geo?.lng ?? null };
  }

  const fields = {
    name: d.name,
    type: d.type,
    address: d.address,
    city: d.city,
    phone: d.phone || null,
    certifications: (d.certifications ?? "").split(",").map((c) => c.trim()).filter(Boolean),
    photos: d.photos,
    deliveryRadiusMi: d.deliveryRadiusMi,
    minOrderCents: Math.round(d.minOrderUsd * 100),
    deliveryDays: d.deliveryDays,
    ...coords,
  };

  await prisma.supplier.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...fields },
    update: fields,
  });
  revalidatePath("/supplier/profile");
  return { ok: true };
}
