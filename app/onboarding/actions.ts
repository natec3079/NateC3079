"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const schema = z.enum(["CHEF", "SUPPLIER"]);

export async function chooseRole(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const role = schema.parse(formData.get("role"));
  // Only set a role once; admins keep ADMIN.
  const existing = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  if (!existing?.role) {
    await prisma.user.update({ where: { id: session.user.id }, data: { role } });
  }
  redirect(role === "CHEF" ? "/chef" : "/supplier");
}
