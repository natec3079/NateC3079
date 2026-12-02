import { test } from "node:test";
import assert from "node:assert/strict";
import { matchList, type MatchContext } from "../lib/match/engine";
import { regexParse } from "../lib/parse/regex";
import { catalogIndex, listing, supplier, RESTAURANT, TODAY } from "./fixtures";

const index = catalogIndex();

// Near and pricey, farther and cheap, out of delivery range, wrong delivery days.
const near = supplier("Near Farm", { lat: 39.33, lng: -76.64 }); // ~3 mi
const far = supplier("Far Farm", { lat: 39.62, lng: -76.7 }); // ~23 mi
const outOfRange = supplier("Out Of Range", { lat: 39.7, lng: -77.2, deliveryRadiusMi: 30 }); // ~43 mi
const wrongDays = supplier("Monday Only", { lat: 39.3, lng: -76.6, deliveryDays: ["MON"] });

function ctx(listings: MatchContext["listings"], over: Partial<MatchContext> = {}): MatchContext {
  return { index, listings, restaurant: RESTAURANT, favoriteSupplierIds: new Set(), today: TODAY, ...over };
}
const run = (lines: string[], c: MatchContext) => matchList(lines.map((l) => regexParse(l)!), c);

test("filters by delivery radius and delivery days, with reasons", () => {
  const r = run(["40 lb roma tomatoes"], ctx([
    listing(near, "Roma Tomato", 50, "LB", 3.25),
    listing(outOfRange, "Roma Tomato", 50, "LB", 1.0),
    listing(wrongDays, "Roma Tomato", 50, "LB", 1.0),
  ]));
  const line = r.lines[0];
  assert.deepEqual(line.candidates.map((c) => c.listing.supplier.id), ["Near Farm"]);
  assert.equal(line.excluded.length, 2);
  assert.match(line.excluded.find((e) => e.supplierName === "Out Of Range")!.reason, /delivers within 30 mi/);
  assert.match(line.excluded.find((e) => e.supplierName === "Monday Only")!.reason, /delivers MON/);
});

test("best-price plan splits a line across suppliers, cheapest first", () => {
  const r = run(["40 lb roma tomatoes"], ctx([
    listing(near, "Roma Tomato", 50, "LB", 3.25),
    listing(far, "Roma Tomato", 25, "LB", 2.5),
  ]));
  const line = r.lines[0];
  assert.equal(line.status, "OK");
  assert.deepEqual(line.plan.map((a) => [a.candidate.listing.supplier.id, a.qtyListingUnit]), [["Far Farm", 25], ["Near Farm", 15]]);
  assert.equal(r.planTotalCents, 25 * 250 + 15 * 325);
});

test("explanations name the closest supplier, the lowest price, and the harvest day", () => {
  const r = run(["40 lb roma tomatoes"], ctx([
    listing(near, "Roma Tomato", 50, "LB", 3.25),
    listing(far, "Roma Tomato", 25, "LB", 2.5),
  ]));
  const byId = Object.fromEntries(r.lines[0].candidates.map((c) => [c.listing.supplier.id, c.explanation]));
  assert.match(byId["Near Farm"], /^Closest farm, 3 mi, harvested Tuesday/);
  assert.match(byId["Far Farm"], /lowest price/);
  assert.match(byId["Far Farm"], /only 25 lb available/);
});

test("ranking weighs price, distance, and freshness", () => {
  // Same price: the closer, fresher listing ranks first.
  const r = run(["10 lb kale"], ctx([
    listing(far, "Kale", 20, "LB", 3, { readyDate: new Date("2026-11-25T00:00:00Z") }),
    listing(near, "Kale", 20, "LB", 3),
  ]));
  assert.equal(r.lines[0].candidates[0].listing.supplier.id, "Near Farm");
  // Much cheaper wins over a few miles.
  const r2 = run(["10 lb kale"], ctx([listing(near, "Kale", 20, "LB", 6), listing(far, "Kale", 20, "LB", 2)]));
  assert.equal(r2.lines[0].candidates[0].listing.supplier.id, "Far Farm");
});

test("flags partial quantities with the shortfall", () => {
  const r = run(["100 lb roma tomatoes"], ctx([
    listing(near, "Roma Tomato", 50, "LB", 3.25),
    listing(far, "Roma Tomato", 25, "LB", 2.5),
  ]));
  assert.equal(r.lines[0].status, "PARTIAL");
  assert.equal(r.lines[0].shortfallBase, 25);
});

test("offers a sibling variety as a substitute, and a generic request accepts any variety", () => {
  const listings = [listing(near, "Cherry Tomato", 10, "LB", 5.5)];
  const sub = run(["5 lb roma tomatoes"], ctx(listings)).lines[0];
  assert.equal(sub.status, "SUBSTITUTE");
  assert.match(sub.candidates[0].explanation, /substitute for Roma Tomato/);
  const generic = run(["5 lb tomatoes"], ctx(listings)).lines[0];
  assert.equal(generic.status, "OK");
  assert.equal(generic.candidates[0].isSubstitute, false);
});

test("exact matches are used before substitutes even when substitutes are cheaper", () => {
  const r = run(["10 lb roma tomatoes"], ctx([
    listing(near, "Cherry Tomato", 50, "LB", 1.0),
    listing(far, "Roma Tomato", 50, "LB", 3.0),
  ]));
  assert.equal(r.lines[0].plan[0].candidate.listing.catalogItemId, "Roma Tomato");
  assert.equal(r.lines[0].status, "OK");
});

test("drops a supplier that is under its minimum when others can cover", () => {
  const pricey = supplier("Big Minimum", { lat: 39.31, lng: -76.62, minOrderCents: 50000 });
  const r = run(["10 lb kale", "10 lb carrots"], ctx([
    listing(pricey, "Kale", 20, "LB", 2.0), // cheapest kale, but only $20 of a $500 minimum
    listing(near, "Kale", 20, "LB", 3.0),
    listing(near, "Carrot", 20, "LB", 1.5),
  ]));
  assert.ok(r.lines.every((l) => l.plan.every((a) => a.candidate.listing.supplier.id !== "Big Minimum")));
  assert.equal(r.warnings.length, 0);
});

test("keeps an under-minimum supplier with a warning when nobody else has the item", () => {
  const only = supplier("Only Source", { lat: 39.31, lng: -76.62, minOrderCents: 10000 });
  const r = run(["2 lb shiitake mushrooms"], ctx([listing(only, "Shiitake Mushroom", 6, "LB", 11)]));
  assert.equal(r.lines[0].plan[0].candidate.listing.supplier.id, "Only Source");
  assert.match(r.warnings[0], /Only Source has a \$100 minimum/);
});

test("favorites and requested certifications raise the ranking", () => {
  const organic = supplier("Organic Farm", { lat: 39.62, lng: -76.7, certifications: ["Organic"] });
  const listings = [listing(near, "Spinach", 10, "LB", 6), listing(organic, "Spinach", 10, "LB", 6)];
  assert.equal(run(["3 lb spinach"], ctx(listings)).lines[0].candidates[0].listing.supplier.id, "Near Farm");
  assert.equal(run(["3 lb organic spinach"], ctx(listings)).lines[0].candidates[0].listing.supplier.id, "Organic Farm");
  const fav = run(["3 lb spinach"], ctx(listings, { favoriteSupplierIds: new Set(["Organic Farm"]) }));
  assert.equal(fav.lines[0].candidates[0].listing.supplier.id, "Organic Farm");
  assert.match(fav.lines[0].candidates[0].explanation, /favorite supplier/);
});

test("assumes pieces when no unit is given and converts to the base unit", () => {
  const r = run(["4 butternut squash"], ctx([listing(near, "Butternut Squash", 40, "LB", 1.6)]));
  const line = r.lines[0];
  assert.equal(line.unitAssumed, "EACH");
  assert.equal(line.requestedBase, 10);
  assert.equal(line.plan[0].qtyListingUnit, 10);
});

test("rounds discrete units up to whole pieces", () => {
  const r = run(["2.1 lb cilantro"], ctx([listing(near, "Cilantro", 20, "BUNCH", 2)]));
  assert.equal(r.lines[0].plan[0].qtyListingUnit, 9); // 8.4 bunches -> 9
  assert.equal(r.lines[0].plan[0].totalCents, 1800);
});

test("flags unknown items, items nobody has, and lines without amounts", () => {
  const r = run(["5 lb dragonfruit", "2 lb arugula", "parsley"], ctx([listing(near, "Parsley", 10, "BUNCH", 2)]));
  assert.deepEqual(r.lines.map((l) => l.status), ["NO_MATCH", "NO_MATCH", "LOW_CONFIDENCE"]);
});

test("summarizes single-supplier options", () => {
  const r = run(["10 lb kale", "10 lb carrots"], ctx([
    listing(near, "Kale", 20, "LB", 3),
    listing(near, "Carrot", 20, "LB", 2),
    listing(far, "Kale", 20, "LB", 2.5),
  ]));
  const [first] = r.singleSupplierOptions;
  assert.equal(first.name, "Near Farm");
  assert.equal(first.linesCovered, 2);
  assert.equal(first.totalCents, 5000);
});
