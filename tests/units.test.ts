import { test } from "node:test";
import assert from "node:assert/strict";
import { convert, parseUnitWord } from "../lib/units";
import { catalogIndex } from "./fixtures";

const { conversions } = catalogIndex();

test("global weight conversions work in both directions", () => {
  assert.equal(convert(1, "LB", "OZ", null, conversions), 16);
  assert.equal(convert(32, "OZ", "LB", null, conversions), 2);
  assert.equal(convert(1, "KG", "LB", null, conversions), 2.20462);
  assert.equal(convert(1, "KG", "OZ", null, conversions), 35.27392);
  assert.equal(convert(2, "DOZEN", "EACH", null, conversions), 24);
  assert.equal(convert(6, "EACH", "DOZEN", null, conversions), 0.5);
});

test("item-specific conversions chain through global ones", () => {
  assert.equal(convert(1, "CASE", "DOZEN", "Chicken Eggs", conversions), 30);
  assert.equal(convert(1, "CASE", "EACH", "Chicken Eggs", conversions), 360);
  assert.equal(convert(1, "BUNCH", "LB", "Cilantro", conversions), 0.25);
  assert.equal(convert(2, "LB", "BUNCH", "Cilantro", conversions), 8);
  assert.equal(convert(8, "OZ", "BUNCH", "Cilantro", conversions), 2);
  assert.equal(convert(4, "EACH", "LB", "Butternut Squash", conversions), 10);
});

test("item-specific conversions don't leak to other items", () => {
  assert.equal(convert(1, "CASE", "LB", "Roma Tomato", conversions), 25);
  assert.equal(convert(1, "CASE", "LB", "Apple", conversions), 40);
  assert.equal(convert(1, "CASE", "LB", "Kale", conversions), null);
  assert.equal(convert(1, "BUNCH", "LB", "Potato", conversions), null);
});

test("impossible conversions return null and same-unit is identity", () => {
  assert.equal(convert(4, "QUART", "LB", "Cherry Tomato", conversions), null);
  assert.equal(convert(7, "LB", "LB", "Kale", conversions), 7);
});

test("unit words map to canonical units", () => {
  assert.deepEqual(parseUnitWord("lbs"), { unit: "LB", mult: 1 });
  assert.deepEqual(parseUnitWord("#"), { unit: "LB", mult: 1 });
  assert.deepEqual(parseUnitWord("Bunches"), { unit: "BUNCH", mult: 1 });
  assert.deepEqual(parseUnitWord("pints"), { unit: "QUART", mult: 0.5 });
  assert.deepEqual(parseUnitWord("heads"), { unit: "EACH", mult: 1 });
  assert.equal(parseUnitWord("tomatoes"), null);
});
