import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";

/** Sends each signed-in user to their home for their role. */
export default async function DashboardPage() {
  const user = await requireUser();
  if (!user.role) redirect("/onboarding");
  if (user.role === "CHEF") redirect("/chef");
  if (user.role === "SUPPLIER") redirect("/supplier");
  redirect("/admin");
}
