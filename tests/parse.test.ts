import { test } from "node:test";
import assert from "node:assert/strict";
import { regexParse } from "../lib/parse/regex";
import { resolveItem } from "../lib/catalog-index";
import { catalogIndex } from "./fixtures";

const index = catalogIndex();

// [input, quantity, unit, canonical catalog item]
const CASES: Array<[string, number | null, string | null, string]> = [
  ["40 lb roma tomatoes", 40, "LB", "Roma Tomato"],
  ["10 bunches cilantro", 10, "BUNCH", "Cilantro"],
  ["case of eggs", 1, "CASE", "Chicken Eggs"],
  ["40# onions", 40, "LB", "Onion"],
  ["5 lbs yellow onions", 5, "LB", "Onion"],
  ["1 1/2 lb chives", 1.5, "LB", "Chives"],
  ["½ case apples", 0.5, "CASE", "Apple"],
  ["10-12 lb kale", 12, "LB", "Kale"],
  ["2 x 25 lb sweet potatoes", 50, "LB", "Sweet Potato"],
  ["roma tomatoes 25 lb", 25, "LB", "Roma Tomato"],
  ["cilantro x10", 10, null, "Cilantro"],
  ["eggs - 10 dozen", 10, "DOZEN", "Chicken Eggs"],
  ["3 heads cauliflower", 3, "EACH", "Cauliflower"],
  ["6 dz eggs", 6, "DOZEN", "Chicken Eggs"],
  ["1.5 kg arugula", 1.5, "KG", "Arugula"],
  ["8 oz chives", 8, "OZ", "Chives"],
  ["butternut squash, 4", 4, null, "Butternut Squash"],
  ["Organic baby spinach 3 lb", 3, "LB", "Spinach"],
  ["- 20 lbs yukon gold potatoes", 20, "LB", "Yukon Gold Potato"],
  ["three bunches of thyme", 3, "BUNCH", "Thyme"],
  ["a case of roma tomatoes", 1, "CASE", "Roma Tomato"],
  ["10 cucumbers", 10, null, "Cucumber"],
  ["2 cs apples", 2, "CASE", "Apple"],
  ["15 lb brussel sprouts", 15, "LB", "Brussels Sprouts"],
  ["4 qt cherry tomatoes", 4, "QUART", "Cherry Tomato"],
  ["dozen eggs", 1, "DOZEN", "Chicken Eggs"],
  ["12ct fennel", 12, "EACH", "Fennel"],
  ["1. 5 lb shiitake mushrooms", 5, "LB", "Shiitake Mushroom"],
  ["Jalapeños 2 lb (for salsa)", 2, "LB", "Jalapeño"],
  ["20 lb heirloom roma tomatoes", 20, "LB", "Roma Tomato"],
  ["5 lb cilantor", 5, "LB", "Cilantro"],
  ["parsley", null, null, "Parsley"],
  ["2 pints cherry tomatoes", 1, "QUART", "Cherry Tomato"],
  ["3 bunches green onions", 3, "BUNCH", "Scallion"],
  ["1 bunch rainbow carrots", 1, "BUNCH", "Carrot"],
  ["50 lb potatoes", 50, "LB", "Potato"],
  ["7 lbs celery root", 7, "LB", "Celeriac"],
  ["6 heads garlic", 6, "EACH", "Garlic"],
  ["10 # beets", 10, "LB", "Beet"],
  ["Mesclun 4lb", 4, "LB", "Salad Mix"],
];

test(`parses ${CASES.length} sample prep-list lines into quantity, unit, and catalog item`, () => {
  assert.ok(CASES.length >= 30);
  const failures: string[] = [];
  for (const [input, qty, unit, item] of CASES) {
    const p = regexParse(input);
    const resolved = p && resolveItem(p.itemText, index);
    const got = `${p?.quantity} ${p?.unit} ${resolved?.itemId}`;
    const want = `${qty} ${unit} ${item}`;
    if (got !== want) failures.push(`"${input}": got ${got}, want ${want}`);
  }
  assert.deepEqual(failures, []);
});

test("skips blank lines and section headers", () => {
  assert.equal(regexParse(""), null);
  assert.equal(regexParse("   "), null);
  assert.equal(regexParse("PRODUCE:"), null);
});

test("captures notes, preferences, and ranges", () => {
  const p = regexParse("Jalapeños 2 lb (for salsa)")!;
  assert.match(p.notes ?? "", /for salsa/);
  assert.deepEqual(regexParse("Organic baby spinach 3 lb")!.preferences, ["Organic"]);
  assert.match(regexParse("10-12 lb kale")!.notes ?? "", /range/);
});

test("confidence reflects how complete the line is", () => {
  assert.equal(regexParse("40 lb roma tomatoes")!.confidence, 0.95);
  assert.equal(regexParse("10 cucumbers")!.confidence, 0.75);
  assert.equal(regexParse("parsley")!.confidence, 0.5);
});

test("fuzzy matching catches typos but rejects unrelated words", () => {
  assert.equal(resolveItem("cilantor", index)?.method, "fuzzy");
  assert.equal(resolveItem("dragonfruit", index), null);
  assert.equal(resolveItem("roma tomatoes", index)?.method, "exact");
  assert.equal(resolveItem("heirloom roma tomatoes", index)?.method, "phrase");
});
