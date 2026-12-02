/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script using the preinstalled Playwright */
const { chromium } = require("playwright");
const fs = require("fs");
// Usage: start the app with `npm run build && npm start > server.log 2>&1`, then run:
//   PREPMATCH_SERVER_LOG=./server.log node tests/e2e/auth-profile.js
// The magic link is read from the server log, which holds dev emails when RESEND_API_KEY is unset.
const LOG = process.env.PREPMATCH_SERVER_LOG;
const BASE = process.env.PREPMATCH_BASE_URL ?? "http://localhost:3000";
if (!LOG) throw new Error("Set PREPMATCH_SERVER_LOG to the server log file");

function latestMagicLink(email) {
  const lines = fs.readFileSync(LOG, "utf8").split("\n");
  const urls = lines.filter((l) => l.includes("/api/auth/callback/email"));
  const forEmail = lines.join("\n").split("[email:dev] to=").filter((c) => c.startsWith(email));
  if (!forEmail.length) throw new Error("no dev email logged for " + email);
  const m = forEmail[forEmail.length - 1].match(new RegExp(BASE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/api/auth/callback/email\\S+"));
  if (!m) throw new Error("no link in log; " + urls.length + " callback lines");
  return m[0];
}

async function signIn(page, email) {
  await page.goto(BASE + "/sign-in");
  await page.fill("#email", email);
  await page.click("button[type=submit]");
  await page.waitForURL(/check-email/, { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 500));
  await page.goto(latestMagicLink(email));
  await page.waitForLoadState("networkidle");
}

(async () => {
  const browser = await chromium.launch();
  const results = [];
  const check = (name, ok, extra = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`);

  // Chef path
  const chefCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const chef = await chefCtx.newPage();
  const chefEmail = `chef-test-${Date.now()}@example.com`;
  await signIn(chef, chefEmail);
  check("chef lands on onboarding", chef.url().includes("/onboarding"), chef.url());
  await chef.click("text=Continue as chef");
  await chef.waitForURL(/\/chef$/, { timeout: 15000 });
  check("chef reaches /chef", chef.url().endsWith("/chef"), chef.url());
  await chef.fill("#name", "Test Bistro");
  await chef.fill("#address", "100 Test Street");
  await chef.fill("#zip", "21201");
  await chef.click("label:has(input[value=TUE])");
  await chef.click("label:has(input[value=SAT])");
  await chef.click("main button[type=submit]");
  await chef.waitForSelector("text=Saved.", { timeout: 20000 });
  check("chef profile saved", true);
  const overflow = await chef.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("chef page has no horizontal scroll at 390px", !overflow);
  await chef.screenshot({ path: require("path").join(require("os").tmpdir(), "prepmatch-chef-mobile.png") });

  // Chef cannot open supplier page
  await chef.goto(BASE + "/supplier");
  check("chef redirected away from /supplier", !chef.url().endsWith("/supplier"), chef.url());

  // Supplier path
  const supCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const sup = await supCtx.newPage();
  const supEmail = `sup-test-${Date.now()}@example.com`;
  await signIn(sup, supEmail);
  await sup.click("text=Continue as supplier");
  await sup.waitForURL(/\/supplier$/, { timeout: 15000 });
  check("supplier reaches /supplier", sup.url().endsWith("/supplier"));
  await sup.fill("#name", "Test Farm");
  await sup.fill("#address", "200 Farm Road");
  await sup.fill("#certifications", "Organic, GAP Certified");
  await sup.click("label:has(input[value=MON])");
  await sup.click("main button[type=submit]");
  await sup.waitForSelector("text=Saved.", { timeout: 20000 });
  check("supplier profile saved", true);

  // Admin path
  const adminCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const admin = await adminCtx.newPage();
  await signIn(admin, "admin@example.com");
  await admin.goto(BASE + "/dashboard");
  await admin.waitForURL(/\/admin/, { timeout: 15000 });
  check("admin bootstrapped from ADMIN_EMAILS and sees /admin", admin.url().endsWith("/admin"), admin.url());
  const adminText = await admin.textContent("main");
  check("admin page shows pending counts", adminText.includes("Pending suppliers"));

  // Signed-out access
  const anon = await (await browser.newContext()).newPage();
  await anon.goto(BASE + "/chef");
  check("signed-out user redirected to sign-in", anon.url().includes("/sign-in"), anon.url());

  console.log(results.join("\n"));
  await browser.close();
})().catch((e) => {
  console.error("TEST ERROR:", e.message);
  process.exit(1);
});
