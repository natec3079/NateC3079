import { test } from "node:test";
import assert from "node:assert/strict";
import { weekStartFor } from "../lib/constants";

const iso = (d: Date) => d.toISOString().slice(0, 10);

test("weekStartFor returns the Monday of the containing week", () => {
  // 2026-12-02 is a Wednesday.
  assert.equal(iso(weekStartFor(new Date("2026-12-02T15:00:00Z"))), "2026-11-30");
  // Monday maps to itself.
  assert.equal(iso(weekStartFor(new Date("2026-11-30T00:00:00Z"))), "2026-11-30");
  // Sunday belongs to the week that started the previous Monday.
  assert.equal(iso(weekStartFor(new Date("2026-12-06T23:59:00Z"))), "2026-11-30");
  // Week boundary across a month/year.
  assert.equal(iso(weekStartFor(new Date("2027-01-01T12:00:00Z"))), "2026-12-28");
});
