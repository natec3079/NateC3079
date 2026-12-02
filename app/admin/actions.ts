"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { sendEmail } from "@/lib/email";
import { sendWeeklyDigests } from "@/lib/digest";
import { appUrl, escapeHtml } from "@/lib/notify";
import { normalizeText } from "@/lib/normalize";
import { UNITS } from "@/lib/units";

const back = (path: string, msg: string, tone: "ok" | "error" = "ok"): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${tone}=${encodeURIComponent(msg)}`);

// ---------- Approvals ----------

export async function setApproval(formData: FormData) {
  await requireRole("ADMIN");
  const kind = z.enum(["supplier", "restaurant"]).parse(formData.get("kind"));
  const id = String(formData.get("id"));
  const status = z.enum(["APPROVED", "REJECTED", "PENDING"]).parse(formData.get("status"));

  const record =
    kind === "supplier"
      ? await prisma.supplier.update({ where: { id }, data: { approvalStatus: status }, include: { user: true } })
      : await prisma.restaurant.update({ where: { id }, data: { approvalStatus: status }, include: { user: true } });

  if (status !== "PENDING") {
    const approved = status === "APPROVED";
    const next = kind === "supplier" ? "post this week’s availability" : "send requests to suppliers";
    const subject = approved ? `${record.name} is approved on PrepMatch` : `Update on ${record.name} at PrepMatch`;
    const link = appUrl("/dashboard");
    const text = approved
      ? `${record.name} is approved. You can now ${next}: ${link}`
      : `We couldn't approve ${record.name} yet. Reply to this email and we'll help sort it out.`;
    const html = approved
      ? `<p>${escapeHtml(record.name)} is approved. You can now <a href="${link}">${next}</a>.</p>`
      : `<p>We couldn't approve ${escapeHtml(record.name)} yet. Reply to this email and we'll help sort it out.</p>`;
    await sendEmail(record.user.email, subject, html, text).catch((e) => console.error("approval email", e));
  }
  revalidatePath("/admin");
}

// ---------- Digest ----------

export async function sendDigestNow() {
  await requireRole("ADMIN");
  const r = await sendWeeklyDigests();
  back("/admin/digest", `Sent ${r.sent}, skipped ${r.skipped} with nothing nearby, ${r.failed} failed.`);
}

// ---------- Catalog ----------

const itemSchema = z.object({
  name: z.string().trim().min(2, "Name is too short.").max(80),
  category: z.string().trim().min(2, "Enter a category.").max(40),
  baseUnit: z.enum(UNITS),
  parent: z.string().trim().max(80).optional(),
  synonyms: z.string().max(1000).optional(),
});

export async function addCatalogItem(formData: FormData) {
  await requireRole("ADMIN");
  const parsed = itemSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
    baseUnit: formData.get("baseUnit"),
    parent: formData.get("parent") ?? "",
    synonyms: formData.get("synonyms") ?? "",
  });
  if (!parsed.success) back("/admin/catalog", parsed.error.issues[0].message, "error");
  const d = parsed.data!;
  let parentId: string | null = null;
  if (d.parent) {
    const parent = await prisma.catalogItem.findUnique({ where: { name: d.parent } });
    if (!parent) back("/admin/catalog", `Parent “${d.parent}” not found.`, "error");
    parentId = parent!.id;
  }
  const terms = [...new Set([d.name, ...(d.synonyms ?? "").split(",")].map((t) => t.trim().toLowerCase()).filter(Boolean))];
  try {
    await prisma.catalogItem.create({
      data: {
        name: d.name,
        category: d.category,
        baseUnit: d.baseUnit,
        parentId,
        synonyms: { create: terms.map((term) => ({ term })) },
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      back("/admin/catalog", "That name or one of its synonyms is already in the catalog.", "error");
    }
    throw e;
  }
  revalidatePath("/admin/catalog");
  back("/admin/catalog", `Added ${d.name}.`);
}

export async function addSynonym(formData: FormData) {
  await requireRole("ADMIN");
  const catalogItemId = String(formData.get("catalogItemId"));
  const term = String(formData.get("term") ?? "").trim().toLowerCase().slice(0, 80);
  const q = String(formData.get("q") ?? "");
  const path = `/admin/catalog${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  if (!normalizeText(term)) back(path, "Enter a synonym.", "error");
  const existing = await prisma.catalogSynonym.findUnique({ where: { term }, include: { catalogItem: true } });
  if (existing) back(path, `“${term}” already points to ${existing.catalogItem.name}.`, "error");
  await prisma.catalogSynonym.create({ data: { term, catalogItemId } });
  revalidatePath("/admin/catalog");
  back(path, `Added “${term}”.`);
}

export async function deleteSynonym(formData: FormData) {
  await requireRole("ADMIN");
  await prisma.catalogSynonym.delete({ where: { id: String(formData.get("id")) } });
  revalidatePath("/admin/catalog");
}

const conversionSchema = z.object({
  fromUnit: z.enum(UNITS),
  toUnit: z.enum(UNITS),
  factor: z.coerce.number().positive("Factor must be more than 0.").max(100000),
});

export async function addConversion(formData: FormData) {
  await requireRole("ADMIN");
  const catalogItemId = String(formData.get("catalogItemId"));
  const q = String(formData.get("q") ?? "");
  const path = `/admin/catalog${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  const parsed = conversionSchema.safeParse({
    fromUnit: formData.get("fromUnit"),
    toUnit: formData.get("toUnit"),
    factor: formData.get("factor"),
  });
  if (!parsed.success) back(path, parsed.error.issues[0].message, "error");
  const d = parsed.data!;
  if (d.fromUnit === d.toUnit) back(path, "Pick two different units.", "error");
  await prisma.catalogConversion.upsert({
    where: { catalogItemId_fromUnit_toUnit: { catalogItemId, fromUnit: d.fromUnit, toUnit: d.toUnit } },
    create: { catalogItemId, ...d },
    update: { factor: d.factor },
  });
  revalidatePath("/admin/catalog");
  back(path, "Conversion saved.");
}

export async function deleteConversion(formData: FormData) {
  await requireRole("ADMIN");
  await prisma.catalogConversion.delete({ where: { id: String(formData.get("id")) } });
  revalidatePath("/admin/catalog");
}
