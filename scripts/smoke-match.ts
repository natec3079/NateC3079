/**
 * Dev smoke test: matches a sample prep list for a demo restaurant against the seeded week
 * and prints the plan. Run with: npx tsx scripts/smoke-match.ts
 */
import { prisma } from "../lib/db";
import { runMatch } from "../lib/match/run";

const SAMPLE = [
  "40 lb roma tomatoes",
  "10 bunches cilantro",
  "case of eggs",
  "20 lb sweet potatoes",
  "5 lb shiitake",
  "10 lb arugula",
  "2 lb dragonfruit",
  "organic kale 10 lb",
  "4 butternut squash",
  "parsley",
];

async function main() {
  const restaurant = await prisma.restaurant.findFirstOrThrow({ where: { name: "Ferment & Fire (Demo)" } });
  const id = await runMatch({ restaurantId: restaurant.id, name: "Smoke test", rawText: SAMPLE.join("\n") });
  const list = await prisma.prepList.findUniqueOrThrow({
    where: { id },
    include: {
      lines: {
        orderBy: { position: "asc" },
        include: { matches: { where: { kind: "SPLIT" }, include: { listing: { include: { supplier: true } } } } },
      },
    },
  });
  for (const l of list.lines) {
    const plan = l.matches
      .map((m) => `${m.allocatedQty} ${m.allocatedUnit} @ ${m.listing.supplier.name} $${(m.totalCents / 100).toFixed(2)} [${m.explanation}]`)
      .join(" + ");
    console.log(`${String(l.status).padEnd(14)} ${l.rawText.padEnd(22)} -> ${plan}`);
  }
  const summary = list.summaryJson as { warnings: string[]; singleSupplierOptions: { name: string; linesCovered: number; totalCents: number }[] };
  console.log("PLAN TOTAL $", ((list.planTotalCents ?? 0) / 100).toFixed(2));
  console.log("WARNINGS", summary.warnings);
  console.log("SINGLE-SUPPLIER", summary.singleSupplierOptions.map((o) => `${o.name}: ${o.linesCovered} lines $${(o.totalCents / 100).toFixed(2)}`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
