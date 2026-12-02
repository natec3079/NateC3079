/**
 * Notifications for the request flow. Email goes through Resend (lib/email.ts).
 * Text messages go through Twilio when TWILIO_* variables are set; otherwise they are logged.
 */
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { qtyUnit, usd } from "@/lib/format";

export function appUrl(path = ""): string {
  const base = (process.env.APP_URL || process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** US numbers to E.164 (+1XXXXXXXXXX); null if it doesn't look like a US phone number. */
export function toE164(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export async function sendSms(to: string, body: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  if (!sid || !token || !from) {
    console.log(`[sms:dev] to=${to}\n${body}`);
    return;
  }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Twilio error ${res.status}`);
}

async function loadRequest(requestId: string) {
  return prisma.request.findUniqueOrThrow({
    where: { id: requestId },
    include: {
      restaurant: { include: { user: true } },
      supplier: { include: { user: true } },
      lines: { include: { listing: { include: { catalogItem: true } } } },
    },
  });
}

type LoadedRequest = Awaited<ReturnType<typeof loadRequest>>;

function linesTable(r: LoadedRequest, useAdjusted: boolean) {
  const rows = r.lines.map((l) => {
    const qty = useAdjusted && l.adjustedQty !== null ? Number(l.adjustedQty) : Number(l.quantity);
    const status = useAdjusted ? ` (${l.status.toLowerCase()})` : "";
    return {
      text: `- ${qtyUnit(qty, l.unit)} ${l.listing.catalogItem.name} @ ${usd(l.unitPriceCents)} = ${usd(Math.round(qty * l.unitPriceCents))}${status}`,
      html: `<tr><td>${escapeHtml(l.listing.catalogItem.name)}</td><td>${escapeHtml(qtyUnit(qty, l.unit))}</td><td>${usd(l.unitPriceCents)}</td><td>${usd(Math.round(qty * l.unitPriceCents))}</td><td>${escapeHtml(status.trim())}</td></tr>`,
    };
  });
  return {
    text: rows.map((r) => r.text).join("\n"),
    html: `<table cellpadding="6" style="border-collapse:collapse"><tr><th align="left">Item</th><th align="left">Amount</th><th align="left">Price</th><th align="left">Total</th><th></th></tr>${rows.map((r) => r.html).join("")}</table>`,
  };
}

/** Tells a supplier about a new request (email, plus a text if they have a phone and Twilio is set up). */
export async function notifyRequestSent(requestId: string) {
  const r = await loadRequest(requestId);
  const table = linesTable(r, false);
  const link = appUrl("/supplier/requests");
  const restaurant = r.restaurant;
  const subject = `New request from ${restaurant.name}`;
  const text = `${restaurant.name} would like to order:\n\n${table.text}\n\n${r.message ? `Note: ${r.message}\n\n` : ""}Reply in PrepMatch: ${link}\nContact: ${restaurant.user.email}${restaurant.phone ? `, ${restaurant.phone}` : ""}\nDelivery: ${restaurant.address}, ${restaurant.city} (receives ${restaurant.deliveryDays.join("/")})`;
  const html = `<p><strong>${escapeHtml(restaurant.name)}</strong> would like to order:</p>${table.html}${r.message ? `<p>Note: ${escapeHtml(r.message)}</p>` : ""}<p><a href="${link}">Accept, adjust, or decline in PrepMatch</a></p><p>Contact: ${escapeHtml(restaurant.user.email)}${restaurant.phone ? `, ${escapeHtml(restaurant.phone)}` : ""}<br>Delivery: ${escapeHtml(restaurant.address)}, ${escapeHtml(restaurant.city)} (receives ${restaurant.deliveryDays.join("/")})</p>`;

  const jobs: Promise<unknown>[] = [sendEmail(r.supplier.user.email, subject, html, text)];
  const phone = toE164(r.supplier.phone);
  if (phone) jobs.push(sendSms(phone, `PrepMatch: ${restaurant.name} sent you a request for ${r.lines.length} item(s). Reply: ${link}`));
  await Promise.allSettled(jobs);
}

/** Tells the chef how the supplier answered. */
export async function notifyRequestAnswered(requestId: string) {
  const r = await loadRequest(requestId);
  const table = linesTable(r, true);
  const status = r.status.toLowerCase();
  const subject = `${r.supplier.name} ${status} your request`;
  const link = appUrl("/chef/requests");
  const text = `${r.supplier.name} ${status} your request.\n\n${table.text}\n\n${r.supplierNote ? `Note: ${r.supplierNote}\n\n` : ""}Details: ${link}`;
  const html = `<p><strong>${escapeHtml(r.supplier.name)}</strong> ${status} your request.</p>${table.html}${r.supplierNote ? `<p>Note: ${escapeHtml(r.supplierNote)}</p>` : ""}<p><a href="${link}">View in PrepMatch</a></p>`;
  await sendEmail(r.restaurant.user.email, subject, html, text).catch((e) => console.error("notifyRequestAnswered", e));
}
