import NextAuth from "next-auth";
import Email from "next-auth/providers/email";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { sendMagicLink } from "@/lib/email";
import { consumeRateLimit } from "@/lib/rate-limit";

// Per-email cap on magic-link emails: 5 per hour.
const EMAIL_LIMIT = 5;
const EMAIL_WINDOW_SEC = 60 * 60;

const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  providers: [
    Email({
      // Required by Auth.js even though delivery goes through Resend (see sendVerificationRequest).
      server: { host: "unused", port: 0, auth: { user: "unused", pass: "unused" } },
      from: process.env.EMAIL_FROM,
      maxAge: 15 * 60, // magic link valid for 15 minutes
      sendVerificationRequest: async ({ identifier, url }) => {
        const allowed = await consumeRateLimit(`email:${identifier.toLowerCase()}`, EMAIL_LIMIT, EMAIL_WINDOW_SEC);
        if (!allowed) throw new Error("Too many sign-in emails requested for this address.");
        await sendMagicLink(identifier, url);
      },
    }),
  ],
  pages: {
    signIn: "/sign-in",
    verifyRequest: "/sign-in/check-email",
  },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      session.user.role = user.role ?? null;
      return session;
    },
  },
  events: {
    // Bootstrap admins from ADMIN_EMAILS the first time they sign in.
    async createUser({ user }) {
      if (user.email && adminEmails.includes(user.email.toLowerCase())) {
        await prisma.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
      }
    },
  },
});
