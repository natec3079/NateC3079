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
 * Their messages always go to the server log, so the demo stays usable after Resend is connected.
 */
function isDemoAddress(to: string): boolean {
  return to.trim().toLowerCase().endsWith("@example.com");
}

/** Sends an email via Resend. Without RESEND_API_KEY (local dev), or for demo addresses, it logs the message instead. */
export async function sendEmail(to: string, subject: string, html: string, text: string) {
  const r = client();
  if (!r || isDemoAddress(to)) {
    console.log(`[email:dev] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const { error } = await r.emails.send({ from, to, subject, html, text });
  if (error) throw new Error(`Resend error: ${error.message}`);
}

export async function sendMagicLink(to: string, url: string) {
  const subject = "Sign in to PrepMatch";
  const text = `Sign in to PrepMatch:\n\n${url}\n\nThis link expires soon. If you didn't request it, ignore this email.`;
  const html = `<p>Sign in to PrepMatch:</p><p><a href="${url}">Sign in</a></p><p>If you didn't request this, ignore this email.</p>`;
  await sendEmail(to, subject, html, text);
}
