/**
 * Demo seed data for PrepMatch. ALL suppliers, restaurants, and prices are fictional.
 * Nothing here is scraped from or copied from any real business.
 * Re-running is safe: demo users (@example.com) are replaced, catalog is re-synced.
 */
import { PrismaClient, Role, SupplierType, ApprovalStatus, Unit } from "@prisma/client";
import { weekStartFor } from "../lib/constants";

const prisma = new PrismaClient();

// ---------- Catalog ----------

type CatalogDef = {
  name: string;
  category: string;
  baseUnit: Unit;
  parent?: string;
  synonyms: string[];
  conversions?: { from: Unit; to: Unit; factor: number }[];
};

const BUNCH_TO_LB = { from: "BUNCH" as Unit, to: "LB" as Unit, factor: 0.25 };

const CATALOG: CatalogDef[] = [
  // Tomatoes
  { name: "Tomato", category: "Vegetables", baseUnit: "LB", synonyms: ["tomato", "tomatoes"] },
  {
    name: "Roma Tomato", category: "Vegetables", baseUnit: "LB", parent: "Tomato",
    synonyms: ["roma", "roma tomatoes", "roma tomato", "plum tomato", "plum tomatoes"],
    conversions: [{ from: "CASE", to: "LB", factor: 25 }],
  },
  { name: "Cherry Tomato", category: "Vegetables", baseUnit: "LB", parent: "Tomato", synonyms: ["cherry tomatoes", "cherry tomato", "grape tomato", "grape tomatoes"] },
  // Greens
  { name: "Kale", category: "Greens", baseUnit: "LB", synonyms: ["kale", "curly kale", "lacinato kale", "dinosaur kale"] },
  { name: "Collard Greens", category: "Greens", baseUnit: "LB", synonyms: ["collards", "collard greens", "collard"] },
  { name: "Spinach", category: "Greens", baseUnit: "LB", synonyms: ["spinach", "baby spinach"] },
  { name: "Arugula", category: "Greens", baseUnit: "LB", synonyms: ["arugula", "rocket"] },
  { name: "Green Leaf Lettuce", category: "Greens", baseUnit: "LB", synonyms: ["lettuce", "leaf lettuce", "green leaf lettuce", "green leaf"] },
  { name: "Romaine Lettuce", category: "Greens", baseUnit: "LB", synonyms: ["romaine", "romaine lettuce"] },
  // Roots & alliums
  { name: "Carrot", category: "Roots", baseUnit: "LB", synonyms: ["carrot", "carrots"] },
  { name: "Parsnip", category: "Roots", baseUnit: "LB", synonyms: ["parsnip", "parsnips"] },
  { name: "Beet", category: "Roots", baseUnit: "LB", synonyms: ["beet", "beets", "red beets"] },
  { name: "Turnip", category: "Roots", baseUnit: "LB", synonyms: ["turnip", "turnips"] },
  { name: "Rutabaga", category: "Roots", baseUnit: "LB", synonyms: ["rutabaga", "rutabagas", "swede"] },
  { name: "Radish", category: "Roots", baseUnit: "LB", synonyms: ["radish", "radishes"] },
  { name: "Celeriac", category: "Roots", baseUnit: "LB", synonyms: ["celeriac", "celery root"] },
  { name: "Jerusalem Artichoke", category: "Roots", baseUnit: "LB", synonyms: ["jerusalem artichoke", "sunchoke", "sunchokes"] },
  { name: "Sweet Potato", category: "Roots", baseUnit: "LB", synonyms: ["sweet potato", "sweet potatoes", "yams"] },
  { name: "Potato", category: "Roots", baseUnit: "LB", synonyms: ["potato", "potatoes", "russet potatoes", "yukon gold potatoes"] },
  { name: "Onion", category: "Alliums", baseUnit: "LB", synonyms: ["onion", "onions", "yellow onion", "yellow onions"] },
  { name: "Red Onion", category: "Alliums", baseUnit: "LB", parent: "Onion", synonyms: ["red onion", "red onions"] },
  { name: "Shallot", category: "Alliums", baseUnit: "LB", synonyms: ["shallot", "shallots"] },
  { name: "Garlic", category: "Alliums", baseUnit: "LB", synonyms: ["garlic", "garlic bulbs"] },
  { name: "Leek", category: "Alliums", baseUnit: "LB", synonyms: ["leek", "leeks"] },
  // Squash & brassicas
  { name: "Butternut Squash", category: "Squash", baseUnit: "LB", synonyms: ["butternut", "butternut squash"] },
  { name: "Acorn Squash", category: "Squash", baseUnit: "LB", synonyms: ["acorn squash", "acorn"] },
  { name: "Zucchini", category: "Squash", baseUnit: "EACH", synonyms: ["zucchini", "summer squash"] },
  { name: "Cabbage", category: "Brassicas", baseUnit: "LB", synonyms: ["cabbage", "green cabbage"] },
  { name: "Brussels Sprouts", category: "Brassicas", baseUnit: "LB", synonyms: ["brussels sprouts", "brussel sprouts", "sprouts"] },
  { name: "Broccoli", category: "Brassicas", baseUnit: "LB", synonyms: ["broccoli", "broccoli crowns"] },
  { name: "Cauliflower", category: "Brassicas", baseUnit: "EACH", synonyms: ["cauliflower", "cauliflower head"] },
  { name: "Kohlrabi", category: "Brassicas", baseUnit: "EACH", synonyms: ["kohlrabi"] },
  // Fruiting & other vegetables
  { name: "Bell Pepper", category: "Vegetables", baseUnit: "LB", synonyms: ["bell pepper", "bell peppers", "peppers", "green bell pepper"] },
  { name: "Jalapeño", category: "Vegetables", baseUnit: "LB", synonyms: ["jalapeno", "jalapenos", "jalapeño", "jalapeños"] },
  { name: "Cucumber", category: "Vegetables", baseUnit: "EACH", synonyms: ["cucumber", "cucumbers", "cukes", "english cucumber"] },
  { name: "Eggplant", category: "Vegetables", baseUnit: "EACH", synonyms: ["eggplant", "aubergine"] },
  { name: "Fennel", category: "Vegetables", baseUnit: "EACH", synonyms: ["fennel", "fennel bulb"] },
  // Mushrooms
  { name: "Oyster Mushroom", category: "Mushrooms", baseUnit: "LB", synonyms: ["oyster mushroom", "oyster mushrooms", "oyster"] },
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
  // Eggs & proteins
  {
    name: "Chicken Eggs", category: "Eggs", baseUnit: "DOZEN",
    synonyms: ["eggs", "egg", "large eggs", "chicken eggs", "pasture eggs"],
    conversions: [{ from: "CASE", to: "DOZEN", factor: 30 }],
  },
  { name: "Whole Chicken", category: "Poultry", baseUnit: "EACH", synonyms: ["whole chicken", "roasting chicken", "chicken whole"] },
  { name: "Chicken Thigh", category: "Poultry", baseUnit: "LB", synonyms: ["chicken thighs", "boneless chicken thighs", "thighs"] },
  // Pantry & fruit
  { name: "Honey", category: "Pantry", baseUnit: "LB", synonyms: ["honey", "raw honey"] },
  { name: "Apple", category: "Fruit", baseUnit: "LB", synonyms: ["apple", "apples", "honeycrisp", "golden delicious"] },
  { name: "Pear", category: "Fruit", baseUnit: "LB", synonyms: ["pear", "pears", "bartlett pear"] },
  // Specialty
  { name: "Pea Shoots", category: "Greens", baseUnit: "LB", synonyms: ["pea shoots", "pea shoot", "microgreens"] },
];

// Global unit conversions (item = null). Matching also inverts rows automatically.
const GLOBAL_CONVERSIONS: { from: Unit; to: Unit; factor: number }[] = [
  { from: "OZ", to: "LB", factor: 0.0625 },
  { from: "G", to: "LB", factor: 0.00220462 },
  { from: "KG", to: "LB", factor: 2.20462 },
  { from: "DOZEN", to: "EACH", factor: 12 },
];

// ---------- Suppliers (fictional) ----------

type SupplierDef = {
  name: string;
  type: SupplierType;
  address: string;
  city: string;
  lat: number;
  lng: number;
  radius: number;
  minOrderUsd: number;
  days: string[];
  certs: string[];
};

const SUPPLIERS: SupplierDef[] = [
  { name: "Harbor Hollow Farm (Demo)", type: "FARM", address: "100 Demo Lane", city: "Baltimore", lat: 39.3375, lng: -76.643, radius: 40, minOrderUsd: 50, days: ["TUE", "THU", "SAT"], certs: ["Organic"] },
  { name: "Red Maple Hoop House (Demo)", type: "FARM", address: "200 Demo Road", city: "Hereford", lat: 39.595, lng: -76.65, radius: 35, minOrderUsd: 40, days: ["MON", "WED", "FRI"], certs: ["Organic"] },
  { name: "Stonebridge Family Farm (Demo)", type: "FARM", address: "300 Demo Pike", city: "Cockeysville", lat: 39.5, lng: -76.61, radius: 45, minOrderUsd: 75, days: ["TUE", "THU"], certs: ["Certified Naturally Grown"] },
  { name: "Chesapeake Food Hub (Demo)", type: "FOOD_HUB", address: "400 Demo Terminal Way", city: "Baltimore", lat: 39.262, lng: -76.59, radius: 60, minOrderUsd: 150, days: ["MON", "TUE", "WED", "THU", "FRI"], certs: ["GAP Certified"] },
  { name: "Piney Run Growers (Demo)", type: "FARM", address: "500 Demo Mill Road", city: "Westminster", lat: 39.575, lng: -76.99, radius: 40, minOrderUsd: 60, days: ["TUE", "SAT"], certs: ["Organic"] },
  { name: "Carroll Creek Greenhouse (Demo)", type: "FARM", address: "600 Demo Greenhouse Rd", city: "Taneytown", lat: 39.665, lng: -77.156, radius: 35, minOrderUsd: 40, days: ["WED", "SAT"], certs: ["Certified Naturally Grown"] },
  { name: "Shore Bay Farm (Demo)", type: "FARM", address: "700 Demo Shore Road", city: "Easton", lat: 38.78, lng: -76.07, radius: 70, minOrderUsd: 80, days: ["TUE", "FRI"], certs: ["Organic"] },
  { name: "Eastern Shore Food Hub (Demo)", type: "FOOD_HUB", address: "800 Demo Market St", city: "Cambridge", lat: 38.563, lng: -76.078, radius: 80, minOrderUsd: 200, days: ["MON", "WED", "FRI"], certs: ["GAP Certified"] },
];

// ---------- Restaurants (fictional) ----------

const RESTAURANTS = [
  { name: "Ferment & Fire (Demo)", address: "1 Demo Wharf", lat: 39.2806, lng: -76.5955, days: ["TUE", "THU", "SAT"] },
  { name: "Greenline Bistro (Demo)", address: "2 Demo Ave", lat: 39.3296, lng: -76.6358, days: ["MON", "WED", "FRI"] },
  { name: "Charm City Kitchen (Demo)", address: "3 Demo Cathedral St", lat: 39.2997, lng: -76.617, days: ["TUE", "FRI"] },
  { name: "Harborside Table (Demo)", address: "4 Demo Boston St", lat: 39.2838, lng: -76.578, days: ["WED", "SAT"] },
  { name: "Roland Park Café (Demo)", address: "5 Demo Roland Ave", lat: 39.314, lng: -76.6386, days: ["MON", "THU"] },
  { name: "Cockeysville Smokehouse (Demo)", address: "6 Demo Smoke Lane", lat: 39.479, lng: -76.628, days: ["TUE", "THU", "SAT"] },
  { name: "Towson Market Grill (Demo)", address: "7 Demo York Rd", lat: 39.4015, lng: -76.6019, days: ["MON", "WED", "FRI"] },
  { name: "Westminster Farmhouse (Demo)", address: "8 Demo Main St", lat: 39.5762, lng: -76.9908, days: ["WED", "SAT"] },
  { name: "Easton Oyster Room (Demo)", address: "9 Demo Harbor Dr", lat: 38.775, lng: -76.079, days: ["TUE", "FRI"] },
  { name: "Locust Point Deli (Demo)", address: "10 Demo Fort Ave", lat: 39.268, lng: -76.592, days: ["MON", "THU"] },
];

// ---------- Weekly listings: [supplierIndex, item, qty, unit, priceUsd, readyDayOffset(0=Mon)] ----------

type L = [number, string, number, Unit, number, number];
const LISTINGS: L[] = [
  // Harbor Hollow Farm
  [0, "Kale", 8, "LB", 3.5, 1], [0, "Collard Greens", 10, "LB", 3.0, 1], [0, "Carrot", 20, "LB", 1.75, 0],
  [0, "Beet", 12, "LB", 2.5, 0], [0, "Sweet Potato", 40, "LB", 1.4, 0], [0, "Cilantro", 15, "BUNCH", 2.0, 1],
  [0, "Parsley", 12, "BUNCH", 1.75, 1], [0, "Chicken Eggs", 15, "DOZEN", 6.0, 2], [0, "Scallion", 20, "BUNCH", 1.25, 1],
  [0, "Radish", 10, "LB", 2.75, 1],
  // Red Maple Hoop House
  [1, "Arugula", 6, "LB", 9.0, 1], [1, "Spinach", 8, "LB", 6.5, 1], [1, "Green Leaf Lettuce", 10, "LB", 5.0, 1],
  [1, "Roma Tomato", 25, "LB", 3.25, 2], [1, "Cherry Tomato", 6, "LB", 5.5, 2], [1, "Cucumber", 40, "EACH", 0.85, 2],
  [1, "Bell Pepper", 10, "LB", 3.75, 2], [1, "Basil", 10, "BUNCH", 2.75, 1], [1, "Romaine Lettuce", 8, "LB", 4.5, 1],
  [1, "Eggplant", 12, "EACH", 1.5, 2],
  // Stonebridge Family Farm
  [2, "Potato", 80, "LB", 0.95, 0], [2, "Butternut Squash", 40, "LB", 1.6, 0], [2, "Acorn Squash", 20, "LB", 1.45, 0],
  [2, "Onion", 50, "LB", 0.85, 0], [2, "Red Onion", 15, "LB", 1.1, 0], [2, "Leek", 10, "LB", 2.9, 1],
  [2, "Cabbage", 20, "LB", 1.1, 0], [2, "Brussels Sprouts", 10, "LB", 3.6, 1], [2, "Turnip", 15, "LB", 1.2, 0],
  [2, "Parsnip", 10, "LB", 2.4, 0], [2, "Rutabaga", 12, "LB", 1.0, 0],
  // Chesapeake Food Hub
  [3, "Sweet Potato", 100, "LB", 1.25, 1], [3, "Onion", 80, "LB", 0.95, 1], [3, "Cabbage", 60, "LB", 1.05, 1],
  [3, "Shallot", 10, "LB", 5.0, 1], [3, "Garlic", 20, "LB", 5.75, 1], [3, "Chicken Thigh", 30, "LB", 3.8, 1],
  [3, "Whole Chicken", 40, "EACH", 4.5, 1], [3, "Apple", 60, "LB", 1.9, 1], [3, "Honey", 6, "LB", 9.0, 1],
  [3, "Potato", 120, "LB", 0.9, 1],
  // Piney Run Growers
  [4, "Kale", 12, "LB", 3.25, 1], [4, "Spinach", 6, "LB", 6.0, 1], [4, "Carrot", 25, "LB", 1.6, 1],
  [4, "Beet", 10, "LB", 2.4, 1], [4, "Parsnip", 6, "LB", 2.6, 1], [4, "Rosemary", 10, "BUNCH", 2.25, 1],
  [4, "Thyme", 8, "BUNCH", 2.25, 1], [4, "Sage", 8, "BUNCH", 2.25, 1], [4, "Mint", 6, "BUNCH", 2.0, 1],
  [4, "Chicken Eggs", 12, "DOZEN", 5.5, 2], [4, "Pear", 30, "LB", 2.5, 2], [4, "Chives", 6, "BUNCH", 1.75, 1],
  // Carroll Creek Greenhouse
  [5, "Roma Tomato", 50, "LB", 3.0, 2], [5, "Cherry Tomato", 10, "LB", 5.25, 2], [5, "Cilantro", 20, "BUNCH", 1.9, 2],
  [5, "Parsley", 15, "BUNCH", 1.6, 2], [5, "Dill", 8, "BUNCH", 2.0, 2], [5, "Oyster Mushroom", 8, "LB", 9.5, 1],
  [5, "Shiitake Mushroom", 6, "LB", 11.0, 1], [5, "Green Leaf Lettuce", 12, "LB", 4.75, 2], [5, "Bell Pepper", 12, "LB", 3.5, 2],
  [5, "Jalapeño", 4, "LB", 4.0, 2], [5, "Zucchini", 15, "EACH", 1.1, 2],
  // Shore Bay Farm
  [6, "Collard Greens", 15, "LB", 2.75, 1], [6, "Kale", 10, "LB", 3.1, 1], [6, "Sweet Potato", 60, "LB", 1.3, 1],
  [6, "Butternut Squash", 30, "LB", 1.55, 1], [6, "Broccoli", 8, "LB", 3.2, 1], [6, "Cauliflower", 20, "EACH", 3.0, 1],
  [6, "Garlic", 10, "LB", 5.5, 1], [6, "Chicken Eggs", 8, "DOZEN", 5.75, 2], [6, "Chicken Thigh", 20, "LB", 4.1, 2],
  [6, "Fennel", 12, "EACH", 2.25, 1], [6, "Kohlrabi", 15, "EACH", 1.75, 1],
  // Eastern Shore Food Hub
  [7, "Potato", 150, "LB", 0.8, 1], [7, "Onion", 100, "LB", 0.8, 1], [7, "Cabbage", 40, "LB", 1.0, 1],
  [7, "Carrot", 40, "LB", 1.4, 1], [7, "Beet", 20, "LB", 2.2, 1], [7, "Brussels Sprouts", 12, "LB", 3.4, 1],
  [7, "Apple", 80, "LB", 1.8, 1], [7, "Honey", 4, "LB", 8.5, 1], [7, "Leek", 8, "LB", 2.75, 1],
  [7, "Celeriac", 10, "LB", 2.8, 1], [7, "Jerusalem Artichoke", 10, "LB", 2.6, 1],
];

// ---------- Seed runner ----------

async function main() {
  // Demo data must never be loaded into production. The seed deletes @example.com users first.
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    console.error("Refusing to run the demo seed in a production environment.");
    process.exit(1);
  }

  const weekStart = weekStartFor(new Date());
  console.log(`Seeding demo data for week of ${weekStart.toISOString().slice(0, 10)}…`);

  // 1) Clear previous demo users (cascades to restaurants, suppliers, listings, requests).
  await prisma.user.deleteMany({ where: { email: { endsWith: "@example.com" } } });

  // 2) Catalog: upsert items, then rebuild synonyms and conversions.
  const itemIds = new Map<string, string>();
  for (const c of CATALOG) {
    const row = await prisma.catalogItem.upsert({
      where: { name: c.name },
      create: { name: c.name, category: c.category, baseUnit: c.baseUnit },
      update: { category: c.category, baseUnit: c.baseUnit },
    });
    itemIds.set(c.name, row.id);
  }
  for (const c of CATALOG) {
    await prisma.catalogItem.update({
      where: { id: itemIds.get(c.name)! },
      data: { parentId: c.parent ? itemIds.get(c.parent)! : null },
    });
  }
  await prisma.catalogSynonym.deleteMany();
  await prisma.catalogSynonym.createMany({
    data: CATALOG.flatMap((c) =>
      [c.name, ...c.synonyms].map((term) => ({ term: term.toLowerCase(), catalogItemId: itemIds.get(c.name)! })),
    ),
    skipDuplicates: true,
  });
  await prisma.catalogConversion.deleteMany();
  await prisma.catalogConversion.createMany({
    data: [
      ...GLOBAL_CONVERSIONS.map((g) => ({ catalogItemId: null, fromUnit: g.from, toUnit: g.to, factor: g.factor })),
      ...CATALOG.flatMap((c) =>
        (c.conversions ?? []).map((g) => ({ catalogItemId: itemIds.get(c.name)!, fromUnit: g.from, toUnit: g.to, factor: g.factor })),
      ),
    ],
  });

  // 3) Suppliers (approved demo users).
  const supplierIds: string[] = [];
  for (let i = 0; i < SUPPLIERS.length; i++) {
    const s = SUPPLIERS[i];
    const user = await prisma.user.create({
      data: { email: `supplier${i + 1}@example.com`, name: s.name, role: Role.SUPPLIER, emailVerified: new Date() },
    });
    const supplier = await prisma.supplier.create({
      data: {
        userId: user.id,
        name: s.name,
        type: s.type,
        address: s.address,
        city: s.city,
        state: "MD",
        lat: s.lat,
        lng: s.lng,
        deliveryRadiusMi: s.radius,
        minOrderCents: s.minOrderUsd * 100,
        deliveryDays: s.days,
        certifications: s.certs,
        approvalStatus: ApprovalStatus.APPROVED,
      },
    });
    supplierIds.push(supplier.id);
  }

  // 4) Restaurants (approved demo users).
  for (let i = 0; i < RESTAURANTS.length; i++) {
    const r = RESTAURANTS[i];
    const user = await prisma.user.create({
      data: { email: `chef${i + 1}@example.com`, name: r.name, role: Role.CHEF, emailVerified: new Date() },
    });
    await prisma.restaurant.create({
      data: {
        userId: user.id,
        name: r.name,
        address: r.address,
        city: "Baltimore",
        state: "MD",
        zip: null,
        lat: r.lat,
        lng: r.lng,
        deliveryDays: r.days,
        approvalStatus: ApprovalStatus.APPROVED,
      },
    });
  }

  // 5) Weekly listings.
  const listingRows = LISTINGS.map(([si, item, qty, unit, priceUsd, offset]) => {
    const catalogItemId = itemIds.get(item);
    if (!catalogItemId) throw new Error(`Unknown catalog item in seed: ${item}`);
    const readyDate = new Date(weekStart);
    readyDate.setUTCDate(readyDate.getUTCDate() + offset);
    return {
      supplierId: supplierIds[si],
      catalogItemId,
      weekStart,
      quantity: qty,
      unit,
      priceCents: Math.round(priceUsd * 100),
      priceUnit: unit,
      readyDate,
      status: "ACTIVE" as const,
    };
  });
  await prisma.listing.createMany({ data: listingRows });

  console.log(
    `Done: ${CATALOG.length} catalog items, ${SUPPLIERS.length} suppliers, ${RESTAURANTS.length} restaurants, ${listingRows.length} listings.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
