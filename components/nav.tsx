import Link from "next/link";
import type { Role } from "@prisma/client";

const LINKS: Record<Role, { href: string; label: string }[]> = {
  CHEF: [
    { href: "/chef", label: "Match" },
    { href: "/chef/lists", label: "Lists" },
    { href: "/chef/requests", label: "Requests" },
    { href: "/chef/profile", label: "Profile" },
  ],
  SUPPLIER: [
    { href: "/supplier", label: "Availability" },
    { href: "/supplier/requests", label: "Requests" },
    { href: "/supplier/profile", label: "Profile" },
  ],
  ADMIN: [
    { href: "/admin", label: "Approvals" },
    { href: "/admin/catalog", label: "Catalog" },
    { href: "/admin/logs", label: "Logs" },
    { href: "/admin/reports", label: "Reports" },
    { href: "/admin/digest", label: "Digest" },
  ],
};

export function RoleNav({ role }: { role: Role | null }) {
  if (!role) return null;
  return (
    <nav aria-label="Main" className="border-b border-sand bg-white/50">
      <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2">
        {LINKS[role].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex min-h-11 items-center whitespace-nowrap px-3 text-sm font-medium text-bark/80 hover:text-leaf"
          >
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
