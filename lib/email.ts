import { Resend } from "resend";

const from = process.env.EMAIL_FROM ?? "PrepMatch <onboarding@resend.dev>";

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
  const subject = "Sign in to PrepMatch";
  const text = `Sign in to PrepMatch:\n\n${url}\n\nThis link expires soon. If you didn't request it, ignore this email.`;
  const html = `<p>Sign in to PrepMatch:</p><p><a href="${url}">Sign in</a></p><p>If you didn't request this, ignore this email.</p>`;
  await sendEmail(to, subject, html, text);
}
