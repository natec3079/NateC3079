import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { auth, signOut } from "@/lib/auth";
import { RoleNav } from "@/components/nav";
import { Logo } from "@/components/logo";

export const metadata: Metadata = {
  title: "Rootlist",
  description: "Match your prep list to Baltimore-area farms and food hubs.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream text-bark antialiased">
        <header className="border-b border-sand bg-white/70">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" aria-label="Rootlist home">
              <Logo />
            </Link>
            {session?.user ? (
              <div className="flex items-center gap-3 text-sm">
                <span className="hidden max-w-48 truncate text-bark/60 sm:inline">{session.user.email}</span>
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button type="submit" className="min-h-11 px-2 py-3 text-bark/70 hover:underline">
                    Sign out
                  </button>
                </form>
              </div>
            ) : (
              <Link href="/sign-in" className="min-h-11 px-3 py-3 font-medium hover:underline">
                Sign in
              </Link>
            )}
          </div>
        </header>
        {session?.user && <RoleNav role={session.user.role} />}
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
