import { Resend } from "resend";
import { emailLayout } from "@/lib/email-layout";

const from = process.env.EMAIL_FROM ?? "Rootlist <onboarding@resend.dev>";

let resend: Resend | null = null;
function client(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null;
  resend ??= new Resend(process.env.RESEND_API_KEY);
  return resend;
}

/**
 * Demo accounts use @example.com, a reserved domain that can never receive mail.
 * If DEMO_INBOX is set (previews only), their messages go to that inbox, labeled with the demo
 * address they were meant for. Otherwise they go to the server log.
 */
function isDemoAddress(to: string): boolean {
  return to.trim().toLowerCase().endsWith("@example.com");
}

/** Sends an email via Resend. Without RESEND_API_KEY (local dev) it logs the message instead. */
export async function sendEmail(to: string, subject: string, html: string, text: string) {
  const r = client();
  const demoInbox = process.env.DEMO_INBOX?.trim();
  if (!r || (isDemoAddress(to) && !demoInbox)) {
    console.log(`[email:dev] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const message = isDemoAddress(to)
    ? {
        to: demoInbox!,
        subject: `[Demo: ${to}] ${subject}`,
        html: `<p style="color:#7a6a5a">Demo email for <strong>${escapeAddress(to)}</strong>.</p>${html}`,
        text: `Demo email for ${to}.\n\n${text}`,
      }
    : { to, subject, html, text };
  const { error } = await r.emails.send({ from, ...message });
  if (error) throw new Error(`Resend error: ${error.message}`);
}

function escapeAddress(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export async function sendMagicLink(to: string, url: string) {
  const subject = "Your Rootlist sign-in link";
  const text = `Sign in to Rootlist:\n\n${url}\n\nThis link works once and expires in 15 minutes. If you didn't ask for it, you can ignore this email.`;
  const html = emailLayout({
    preheader: "Tap to sign in. The link expires in 15 minutes.",
    heading: "Sign in to Rootlist",
    body: `<p style="margin:0">Tap the button to sign in. No password needed.</p>`,
    button: { label: "Sign in", url },
    footer: `This link works once and expires in 15 minutes. If you didn't ask for it, you can ignore this email.<br>Button not working? Paste this into your browser:<br><span style="word-break:break-all">${url}</span>`,
  });
  await sendEmail(to, subject, html, text);
}
