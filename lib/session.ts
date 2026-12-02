import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";

/** Returns the signed-in user or redirects to sign-in. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  return session.user;
}

/**
 * Requires one of the given roles. Users without a role go to onboarding.
 * Admins may access every role-gated page.
 */
export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!user.role) redirect("/onboarding");
  if (user.role !== "ADMIN" && !roles.includes(user.role)) redirect("/dashboard");
  return user;
}
