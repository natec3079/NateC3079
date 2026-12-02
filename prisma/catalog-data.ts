/**
 * Canonical catalog used by the seed and by unit tests.
 * Admins can edit the live catalog at /admin/catalog; this file is only the starting point.
 */
import type { Unit } from "@prisma/client";

export type CatalogDef = {
  name: string;
  category: string;
  baseUnit: Unit;
  parent?: string;
  synonyms: string[];
  conversions?: { from: Unit; to: Unit; factor: number }[];
};

const BUNCH_TO_LB = { from: "BUNCH" as Unit, to: "LB" as Unit, factor: 0.25 };
/** Average weight of one piece, so "4 butternut squash" can be priced per lb. */
const each = (lb: number) => ({ from: "EACH" as Unit, to: "LB" as Unit, factor: lb });

export const CATALOG: CatalogDef[] = [
  // Tomatoes
  { name: "Tomato", category: "Vegetables", baseUnit: "LB", synonyms: ["tomato", "tomatoes"], conversions: [each(0.4)] },
  {
    name: "Roma Tomato", category: "Vegetables", baseUnit: "LB", parent: "Tomato",
    synonyms: ["roma", "roma tomatoes", "roma tomato", "plum tomato", "plum tomatoes"],
    conversions: [{ from: "CASE", to: "LB", factor: 25 }, each(0.25)],
  },
  { name: "Cherry Tomato", category: "Vegetables", baseUnit: "LB", parent: "Tomato", synonyms: ["cherry tomatoes", "cherry tomato", "grape tomato", "grape tomatoes"] },
  // Greens
  { name: "Kale", category: "Greens", baseUnit: "LB", synonyms: ["kale", "curly kale", "lacinato kale", "dinosaur kale"], conversions: [{ from: "BUNCH", to: "LB", factor: 0.5 }] },
  { name: "Collard Greens", category: "Greens", baseUnit: "LB", synonyms: ["collards", "collard greens", "collard"], conversions: [{ from: "BUNCH", to: "LB", factor: 0.75 }] },
  { name: "Spinach", category: "Greens", baseUnit: "LB", synonyms: ["spinach", "baby spinach"] },
  { name: "Arugula", category: "Greens", baseUnit: "LB", synonyms: ["arugula", "rocket"] },
  { name: "Green Leaf Lettuce", category: "Greens", baseUnit: "LB", synonyms: ["lettuce", "leaf lettuce", "green leaf lettuce", "green leaf"], conversions: [each(0.75)] },
  { name: "Romaine Lettuce", category: "Greens", baseUnit: "LB", synonyms: ["romaine", "romaine lettuce"], conversions: [each(1)] },
  { name: "Salad Mix", category: "Greens", baseUnit: "LB", synonyms: ["salad mix", "mesclun", "spring mix", "mixed greens"] },
  { name: "Bok Choy", category: "Greens", baseUnit: "LB", synonyms: ["bok choy", "baby bok choy", "pak choi"], conversions: [each(0.5)] },
  { name: "Pea Shoots", category: "Greens", baseUnit: "LB", synonyms: ["pea shoots", "pea shoot", "microgreens"] },
  // Roots
  { name: "Carrot", category: "Roots", baseUnit: "LB", synonyms: ["carrot", "carrots"], conversions: [{ from: "BUNCH", to: "LB", factor: 1 }] },
  { name: "Parsnip", category: "Roots", baseUnit: "LB", synonyms: ["parsnip", "parsnips"] },
  { name: "Beet", category: "Roots", baseUnit: "LB", synonyms: ["beet", "beets", "red beets"], conversions: [{ from: "BUNCH", to: "LB", factor: 1.5 }, each(0.4)] },
  { name: "Turnip", category: "Roots", baseUnit: "LB", synonyms: ["turnip", "turnips"] },
  { name: "Rutabaga", category: "Roots", baseUnit: "LB", synonyms: ["rutabaga", "rutabagas", "swede"] },
  { name: "Radish", category: "Roots", baseUnit: "LB", synonyms: ["radish", "radishes"], conversions: [{ from: "BUNCH", to: "LB", factor: 0.75 }] },
  { name: "Watermelon Radish", category: "Roots", baseUnit: "LB", parent: "Radish", synonyms: ["watermelon radish", "watermelon radishes"] },
  { name: "Celeriac", category: "Roots", baseUnit: "LB", synonyms: ["celeriac", "celery root"], conversions: [each(1.5)] },
  { name: "Jerusalem Artichoke", category: "Roots", baseUnit: "LB", synonyms: ["jerusalem artichoke", "sunchoke", "sunchokes"] },
  { name: "Sweet Potato", category: "Roots", baseUnit: "LB", synonyms: ["sweet potato", "sweet potatoes", "yams"], conversions: [each(0.75)] },
  { name: "Potato", category: "Roots", baseUnit: "LB", synonyms: ["potato", "potatoes", "russet potatoes", "russets"], conversions: [each(0.5)] },
  { name: "Yukon Gold Potato", category: "Roots", baseUnit: "LB", parent: "Potato", synonyms: ["yukon gold", "yukon gold potatoes", "yukons"] },
  // Alliums
  { name: "Onion", category: "Alliums", baseUnit: "LB", synonyms: ["onion", "onions", "yellow onion", "yellow onions"], conversions: [each(0.5)] },
  { name: "Red Onion", category: "Alliums", baseUnit: "LB", parent: "Onion", synonyms: ["red onion", "red onions"], conversions: [each(0.5)] },
  { name: "Shallot", category: "Alliums", baseUnit: "LB", synonyms: ["shallot", "shallots"], conversions: [each(0.1)] },
  { name: "Garlic", category: "Alliums", baseUnit: "LB", synonyms: ["garlic", "garlic bulbs", "garlic heads"], conversions: [each(0.1)] },
  { name: "Leek", category: "Alliums", baseUnit: "LB", synonyms: ["leek", "leeks"], conversions: [each(0.5)] },
  // Squash
  { name: "Butternut Squash", category: "Squash", baseUnit: "LB", synonyms: ["butternut", "butternut squash"], conversions: [each(2.5)] },
  { name: "Acorn Squash", category: "Squash", baseUnit: "LB", synonyms: ["acorn squash", "acorn"], conversions: [each(1.5)] },
  { name: "Delicata Squash", category: "Squash", baseUnit: "LB", synonyms: ["delicata", "delicata squash"], conversions: [each(1.25)] },
  { name: "Spaghetti Squash", category: "Squash", baseUnit: "LB", synonyms: ["spaghetti squash"], conversions: [each(3)] },
  { name: "Zucchini", category: "Squash", baseUnit: "EACH", synonyms: ["zucchini", "summer squash"], conversions: [{ from: "LB", to: "EACH", factor: 2.5 }] },
  // Brassicas
  { name: "Cabbage", category: "Brassicas", baseUnit: "LB", synonyms: ["cabbage", "green cabbage"], conversions: [each(3)] },
  { name: "Brussels Sprouts", category: "Brassicas", baseUnit: "LB", synonyms: ["brussels sprouts", "brussel sprouts", "sprouts"] },
  { name: "Broccoli", category: "Brassicas", baseUnit: "LB", synonyms: ["broccoli", "broccoli crowns"], conversions: [each(1)] },
  { name: "Cauliflower", category: "Brassicas", baseUnit: "EACH", synonyms: ["cauliflower", "cauliflower head"], conversions: [{ from: "LB", to: "EACH", factor: 0.5 }] },
  { name: "Kohlrabi", category: "Brassicas", baseUnit: "EACH", synonyms: ["kohlrabi"] },
  // Other vegetables
  { name: "Bell Pepper", category: "Vegetables", baseUnit: "LB", synonyms: ["bell pepper", "bell peppers", "peppers", "green bell pepper"], conversions: [each(0.4)] },
  { name: "Jalapeño", category: "Vegetables", baseUnit: "LB", synonyms: ["jalapeno", "jalapenos", "jalapeño", "jalapeños"] },
  { name: "Cucumber", category: "Vegetables", baseUnit: "EACH", synonyms: ["cucumber", "cucumbers", "cukes", "english cucumber"], conversions: [{ from: "LB", to: "EACH", factor: 2 }] },
  { name: "Eggplant", category: "Vegetables", baseUnit: "EACH", synonyms: ["eggplant", "aubergine"], conversions: [{ from: "LB", to: "EACH", factor: 1 }] },
  { name: "Fennel", category: "Vegetables", baseUnit: "EACH", synonyms: ["fennel", "fennel bulb"] },
  // Mushrooms
  { name: "Oyster Mushroom", category: "Mushrooms", baseUnit: "LB", synonyms: ["oyster mushroom", "oyster mushrooms"] },
  { name: "Shiitake Mushroom", category: "Mushrooms", baseUnit: "LB", synonyms: ["shiitake", "shiitakes", "shiitake mushroom", "shiitake mushrooms"] },
  // Herbs (bunch base; 1 bunch ≈ 0.25 lb)
  { name: "Cilantro", category: "Herbs", baseUnit: "BUNCH", synonyms: ["cilantro", "fresh cilantro", "coriander leaves"], conversions: [BUNCH_TO_LB] },
  { name: "Parsley", category: "Herbs", baseUnit: "BUNCH", synonyms: ["parsley", "flat leaf parsley", "italian parsley"], conversions: [BUNCH_TO_LB] },
  { name: "Basil", category: "Herbs", baseUnit: "BUNCH", synonyms: ["basil", "sweet basil"], conversions: [BUNCH_TO_LB] },
  { name: "Dill", category: "Herbs", baseUnit: "BUNCH", synonyms: ["dill", "fresh dill"], conversions: [BUNCH_TO_LB] },
  { name: "Rosemary", category: "Herbs", baseUnit: "BUNCH", synonyms: ["rosemary", "rosemary sprigs"], conversions: [BUNCH_TO_LB] },
  { name: "Thyme", category: "Herbs", baseUnit: "BUNCH", synonyms: ["thyme", "fresh thyme"], conversions: [BUNCH_TO_LB] },
  { name: "Sage", category: "Herbs", baseUnit: "BUNCH", synonyms: ["sage", "fresh sage"], conversions: [BUNCH_TO_LB] },
  { name: "Mint", category: "Herbs", baseUnit: "BUNCH", synonyms: ["mint", "spearmint"], conversions: [BUNCH_TO_LB] },
  { name: "Chives", category: "Herbs", baseUnit: "BUNCH", synonyms: ["chives", "chive"], conversions: [BUNCH_TO_LB] },
  { name: "Scallion", category: "Herbs", baseUnit: "BUNCH", synonyms: ["scallion", "scallions", "green onions", "spring onions"], conversions: [BUNCH_TO_LB] },
  // Eggs & poultry
  {
    name: "Chicken Eggs", category: "Eggs", baseUnit: "DOZEN",
    synonyms: ["eggs", "egg", "large eggs", "chicken eggs", "pasture eggs"],
    conversions: [{ from: "CASE", to: "DOZEN", factor: 30 }],
  },
  { name: "Whole Chicken", category: "Poultry", baseUnit: "EACH", synonyms: ["whole chicken", "roasting chicken", "chicken whole", "whole chickens"], conversions: [{ from: "EACH", to: "LB", factor: 4 }] },
  { name: "Chicken Thigh", category: "Poultry", baseUnit: "LB", synonyms: ["chicken thighs", "chicken thigh", "boneless chicken thighs", "thighs"] },
  // Pantry & fruit
  { name: "Honey", category: "Pantry", baseUnit: "LB", synonyms: ["honey", "raw honey"] },
  { name: "Apple", category: "Fruit", baseUnit: "LB", synonyms: ["apple", "apples", "honeycrisp", "golden delicious"], conversions: [each(0.4), { from: "CASE", to: "LB", factor: 40 }] },
  { name: "Pear", category: "Fruit", baseUnit: "LB", synonyms: ["pear", "pears", "bartlett pear"], conversions: [each(0.45)] },
];

/** Global unit conversions (catalogItemId = null). The converter also uses each row in reverse. */
export const GLOBAL_CONVERSIONS: { from: Unit; to: Unit; factor: number }[] = [
  { from: "OZ", to: "LB", factor: 0.0625 },
  { from: "G", to: "LB", factor: 0.00220462 },
  { from: "KG", to: "LB", factor: 2.20462 },
  { from: "DOZEN", to: "EACH", factor: 12 },
];
