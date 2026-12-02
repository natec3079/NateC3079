/**
 * Weekly "what's in season and available near you" email for each opted-in, approved restaurant.
 */
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { loadCatalogIndex } from "@/lib/catalog";
import { weekStartFor } from "@/lib/constants";
import { checkReach } from "@/lib/match/engine";
import { loadListings } from "@/lib/match/run";
import { appUrl, escapeHtml } from "@/lib/notify";
import { pricePer, shortDate } from "@/lib/format";
import { convert } from "@/lib/units";

const MAX_ITEMS = 40;

export type DigestItem = {
  name: string;
  category: string;
  supplierCount: number;
  bestPrice: string;
  nearestMi: number | null;
};

export type Digest = { to: string; restaurantName: string; subject: string; html: string; text: string; items: DigestItem[] };

type Shared = { index: Awaited<ReturnType<typeof loadCatalogIndex>>; listings: Awaited<ReturnType<typeof loadListings>>; weekStart: Date };

async function shared(today: Date): Promise<Shared> {
  const weekStart = weekStartFor(today);
  const [index, listings] = await Promise.all([loadCatalogIndex(), loadListings(weekStart)]);
  return { index, listings, weekStart };
}

export async function buildDigest(restaurantId: string, today = new Date(), ctx?: Shared): Promise<Digest | null> {
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId }, include: { user: true } });
  if (!restaurant) return null;
  const { index, listings, weekStart } = ctx ?? (await shared(today));

  // For each catalog item: how many suppliers can deliver it here, the best price, the nearest farm.
  const byItem = new Map<string, { suppliers: Set<string>; bestPerBase: number; bestLabel: string; nearest: number | null }>();
  for (const l of listings) {
    const reach = checkReach(restaurant, l.supplier);
    if (!reach.ok) continue;
    const item = index.items.get(l.catalogItemId);
    if (!item) continue;
    const perBase = convert(1, l.priceUnit, item.baseUnit, item.id, index.conversions);
    if (!perBase) continue;
    const price = l.priceCents / perBase;
    const entry = byItem.get(item.id) ?? { suppliers: new Set<string>(), bestPerBase: Infinity, bestLabel: "", nearest: null };
    entry.suppliers.add(l.supplier.id);
    if (price < entry.bestPerBase) {
      entry.bestPerBase = price;
      entry.bestLabel = pricePer(l.priceCents, l.priceUnit);
    }
    if (reach.distanceMi !== null && (entry.nearest === null || reach.distanceMi < entry.nearest)) entry.nearest = reach.distanceMi;
    byItem.set(item.id, entry);
  }

  const items: DigestItem[] = [...byItem.entries()]
    .map(([id, e]) => {
      const item = index.items.get(id)!;
      return { name: item.name, category: item.category, supplierCount: e.suppliers.size, bestPrice: e.bestLabel, nearestMi: e.nearest };
    })
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
    .slice(0, MAX_ITEMS);
  if (!items.length) return null;

  const matchLink = appUrl("/chef");
  const settingsLink = appUrl("/chef/profile#digest");
  const subject = `Available near ${restaurant.name} this week (${shortDate(weekStart)})`;
  const groups = new Map<string, DigestItem[]>();
  for (const it of items) groups.set(it.category, [...(groups.get(it.category) ?? []), it]);

  const describe = (it: DigestItem) =>
    `${it.name}: from ${it.bestPrice}, ${it.supplierCount} supplier${it.supplierCount === 1 ? "" : "s"}${it.nearestMi !== null ? `, nearest ${Math.round(it.nearestMi)} mi` : ""}`;
  const text = [
    `What's in season and available near ${restaurant.name} for the week of ${shortDate(weekStart)}:`,
    ...[...groups.entries()].flatMap(([cat, list]) => [``, cat.toUpperCase(), ...list.map((it) => `- ${describe(it)}`)]),
    ``,
    `Paste your prep list to match it: ${matchLink}`,
    `Stop these emails: ${settingsLink}`,
  ].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;color:#3b2f24">
<h2 style="color:#3f6b3a">Available near ${escapeHtml(restaurant.name)}</h2>
<p>Week of ${escapeHtml(shortDate(weekStart))}. Prices are the lowest listed; distances are straight-line miles.</p>
${[...groups.entries()]
  .map(
    ([cat, list]) =>
      `<h3>${escapeHtml(cat)}</h3><ul>${list.map((it) => `<li>${escapeHtml(describe(it))}</li>`).join("")}</ul>`,
  )
  .join("")}
<p><a href="${matchLink}" style="color:#3f6b3a;font-weight:bold">Paste your prep list to match it →</a></p>
<p style="font-size:12px;color:#7a6a5a">You get this because weekly emails are on in your PrepMatch profile. <a href="${settingsLink}">Turn them off</a>.</p>
</div>`;

  return { to: restaurant.user.email, restaurantName: restaurant.name, subject, html, text, items };
}

/** Sends the digest to every approved restaurant that opted in. Safe to re-run; each run sends once per restaurant. */
export async function sendWeeklyDigests(today = new Date()): Promise<{ sent: number; skipped: number; failed: number }> {
  const restaurants = await prisma.restaurant.findMany({
    where: { approvalStatus: "APPROVED", digestOptIn: true },
    select: { id: true },
  });
  const ctx = await shared(today);
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (const r of restaurants) {
    const digest = await buildDigest(r.id, today, ctx);
    if (!digest) {
      skipped++;
      continue;
    }
    try {
      await sendEmail(digest.to, digest.subject, digest.html, digest.text);
      sent++;
    } catch (e) {
      console.error("digest send failed", r.id, e);
      failed++;
    }
  }
  return { sent, skipped, failed };
}
