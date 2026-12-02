/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script using the preinstalled Playwright */
/**
 * End-to-end browser test of the main loop, against a running app with seeded demo data:
 *   chef signs up -> matches a prep list -> admin approves the restaurant -> chef requests the plan
 *   -> supplier accepts -> chef sees it; plus supplier posting, CSV import, and every admin page.
 *
 * Usage: npm run build && npm start > server.log 2>&1   (RESEND_API_KEY unset, ADMIN_EMAILS=admin@example.com)
 *        PREPMATCH_SERVER_LOG=./server.log node tests/e2e/flow.js
 * Magic links are read from the server log, where dev emails are printed.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const LOG = process.env.PREPMATCH_SERVER_LOG;
const BASE = process.env.PREPMATCH_BASE_URL ?? "http://localhost:3000";
if (!LOG) throw new Error("Set PREPMATCH_SERVER_LOG to the server log file");

// Demo supplier emails follow the seed order (prisma/seed.ts).
const SUPPLIER_EMAILS = {
  "Harbor Hollow Farm (Demo)": "supplier1@example.com",
  "Red Maple Hoop House (Demo)": "supplier2@example.com",
  "Stonebridge Family Farm (Demo)": "supplier3@example.com",
  "Chesapeake Food Hub (Demo)": "supplier4@example.com",
  "Piney Run Growers (Demo)": "supplier5@example.com",
  "Carroll Creek Greenhouse (Demo)": "supplier6@example.com",
  "Shore Bay Farm (Demo)": "supplier7@example.com",
  "Eastern Shore Food Hub (Demo)": "supplier8@example.com",
};

function latestMagicLink(email) {
  const chunks = fs.readFileSync(LOG, "utf8").split("[email:dev] to=").filter((c) => c.startsWith(email + " "));
  if (!chunks.length) throw new Error("no dev email logged for " + email);
  const escaped = BASE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = chunks[chunks.length - 1].match(new RegExp(escaped + "/api/auth/callback/email\\S+"));
  if (!m) throw new Error("no magic link in log for " + email);
  return m[0];
}

async function signIn(page, email) {
  await page.goto(BASE + "/sign-in");
  await page.fill("#email", email);
  await page.click("main button[type=submit]");
  await page.waitForURL(/check-email/, { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 300));
  await page.goto(latestMagicLink(email));
  await page.waitForLoadState("networkidle");
}

const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

(async () => {
  const browser = await chromium.launch();
  const results = [];
  const check = (name, ok, extra = "") => {
    results.push(`${ok ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  };
  const phone = { viewport: { width: 390, height: 844 } };
  const stamp = Date.now();
  const restaurantName = `E2E Bistro ${stamp}`;

  // ---- Chef signs up and sets up the restaurant ----
  const chef = await (await browser.newContext(phone)).newPage();
  await signIn(chef, `chef-e2e-${stamp}@example.com`);
  check("new user lands on onboarding", chef.url().includes("/onboarding"), chef.url());
  await chef.click("text=Continue as chef");
  await chef.waitForURL(/\/chef/, { timeout: 15000 });
  await chef.goto(BASE + "/chef");
  await chef.waitForURL(/\/chef\/profile\?setup=1/, { timeout: 15000 });
  check("chef without a restaurant is sent to profile setup", true);
  await chef.fill("#name", restaurantName);
  await chef.fill("#address", "100 Test Street");
  await chef.fill("#zip", "21231");
  for (const d of ["TUE", "THU", "SAT"]) await chef.click(`label:has(input[value=${d}])`);
  await chef.click("main button[type=submit]");
  await chef.waitForSelector("text=Saved.", { timeout: 20000 });
  check("restaurant profile saved", true);

  // ---- Chef matches a list ----
  await chef.goto(BASE + "/chef");
  await chef.fill("#text", "40 lb roma tomatoes\n10 bunches cilantro\ncase of eggs\n2 lb dragonfruit\nparsley");
  await chef.click("main button[type=submit]");
  await chef.waitForURL(/\/chef\/lists\//, { timeout: 30000 });
  const listUrl = chef.url();
  const resultsText = await chef.textContent("main");
  check("results page shows the best-price plan", resultsText.includes("Best-price plan"));
  check("matched lines are labeled", (await chef.locator("text=Matched").count()) >= 3);
  check("unknown item is flagged", resultsText.includes("No match") && resultsText.includes("don’t recognize"));
  check("line without amount is flagged", resultsText.includes("Check line"));
  check("explanations mention harvest day", /harvested|ready/i.test(resultsText));
  check("request button disabled while restaurant is pending", await chef.getByRole("button", { name: "Request order" }).isDisabled());
  check("results page fits a phone screen", await noHorizontalScroll(chef));
  await chef.screenshot({ path: path.join(os.tmpdir(), "prepmatch-results-mobile.png"), fullPage: true });

  // ---- Admin approves the restaurant ----
  const admin = await (await browser.newContext(phone)).newPage();
  await signIn(admin, "admin@example.com");
  await admin.goto(BASE + "/admin");
  await admin.locator("li", { hasText: restaurantName }).getByRole("button", { name: "Approve" }).click();
  await admin.waitForLoadState("networkidle");
  check("admin approved the restaurant", (await admin.locator("li", { hasText: restaurantName }).textContent()).includes("approved"));

  // ---- Chef sends the request ----
  await chef.goto(listUrl);
  await chef.getByRole("button", { name: "Request order" }).click();
  await chef.waitForURL(/\/chef\/requests\?sent=/, { timeout: 20000 });
  check("requests sent", (await chef.textContent("main")).includes("Sent"));
  const supplierName = (await chef.locator("main .font-semibold").first().textContent()).trim();
  const supplierEmail = SUPPLIER_EMAILS[supplierName];
  check("request went to a demo supplier", Boolean(supplierEmail), supplierName);

  // ---- Supplier accepts ----
  const sup = await (await browser.newContext(phone)).newPage();
  await signIn(sup, supplierEmail);
  await sup.goto(BASE + "/supplier/requests");
  const card = sup.locator("div.rounded-2xl", { hasText: restaurantName }).first();
  await card.getByRole("button", { name: "Accept all" }).click();
  await sup.waitForLoadState("networkidle");
  check("supplier accepted", (await sup.locator("div.rounded-2xl", { hasText: restaurantName }).first().textContent()).includes("accepted"));

  await chef.goto(BASE + "/chef/requests");
  check("chef sees the acceptance", (await chef.textContent("main")).includes("accepted"));

  // ---- Supplier posts availability ----
  await sup.goto(BASE + "/supplier");
  await sup.fill("#item", "Kale");
  await sup.fill("#quantity", "5");
  await sup.fill("#price", "3.25");
  await sup.getByRole("button", { name: "Add item" }).click();
  await sup.waitForSelector("text=Added Kale.", { timeout: 15000 });
  check("supplier quick-add works", true);
  await sup.fill("#item", "dragonfruit");
  await sup.fill("#quantity", "5");
  await sup.fill("#price", "3");
  await sup.getByRole("button", { name: "Add item" }).click();
  await sup.waitForSelector("text=isn’t in the catalog", { timeout: 15000 });
  check("unknown item is rejected with a hint", true);
  await sup.click("text=Import from CSV");
  await sup.fill("textarea[name=csv]", "item,quantity,unit,price,ready\nbeets,10,lb,2.5,Wed\nkale,3,quart,4,Tue");
  await sup.getByRole("button", { name: "Import CSV" }).click();
  await sup.waitForSelector("text=Imported 1 of 2 rows.", { timeout: 15000 });
  check("CSV import reports row errors", (await sup.textContent("main")).includes("can’t be sold by the quart"));
  check("supplier page fits a phone screen", await noHorizontalScroll(sup));

  // ---- Admin tools ----
  await admin.goto(BASE + "/admin/catalog?q=kale");
  check("catalog search works", (await admin.textContent("main")).includes("Kale"));
  await admin.goto(BASE + "/admin/logs?status=NO_MATCH");
  check("logs show the unmatched line", (await admin.textContent("main")).includes("dragonfruit"));
  await admin.goto(BASE + "/admin/reports");
  const reports = await admin.textContent("main");
  check("reports show match rate and unmatched items", reports.includes("Match rate") && reports.includes("dragonfruit"));
  await admin.goto(BASE + "/admin/digest");
  check("digest preview renders", (await admin.locator("iframe[title='Email preview']").count()) === 1);
  check("admin pages fit a phone screen", await noHorizontalScroll(admin));

  // ---- Access control ----
  await chef.goto(BASE + "/supplier");
  check("chef can't open supplier pages", !chef.url().endsWith("/supplier"), chef.url());
  await sup.goto(listUrl);
  check("supplier can't open a chef's list", !(await sup.textContent("body")).includes("Best-price plan"));
  const anon = await (await browser.newContext()).newPage();
  await anon.goto(BASE + "/chef");
  check("signed-out user is sent to sign-in", anon.url().includes("/sign-in"), anon.url());

  console.log(results.join("\n"));
  await browser.close();
  if (results.some((r) => r.startsWith("FAIL"))) process.exit(1);
})().catch((e) => {
  console.error("TEST ERROR:", e.message);
  process.exit(1);
});
