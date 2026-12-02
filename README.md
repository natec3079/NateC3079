# PrepMatch

A sourcing tool for Baltimore restaurants. A chef pastes a prep list and sees, for each item, which
local farms and food hubs can supply it this week, at what price and distance, with a plain-English
reason for each match. Phase 1 is matching and discovery: ordering and payments come later.

## What's built (Phase 1)

**Chefs**
- Magic-link sign-in, restaurant profile (address, delivery days, weekly-email opt-in)
- **Match screen:** one text box (or CSV upload) and a Match button
- **Results:** each line parsed into amount, unit, and catalog item, with a status (matched, partial,
  substitute, no match, check line), the best-price plan (split across suppliers when needed),
  ranked alternatives, and explanations like "Closest farm, 5 mi, harvested Tuesday, lowest price"
- Totals for the best-price plan, per-supplier totals with minimum-order warnings, and what a
  single supplier could cover on its own
- Saved lists, "reuse last list", favorite suppliers (★), re-run match
- **Request order:** checked items go to each supplier by email (and text, if Twilio is set up);
  suppliers confirm outside the app
- Weekly email: what's in season and available near you (Mondays, via Vercel Cron)

**Suppliers**
- Profile with location, certifications, delivery radius and days, minimum order, photo links
- **Availability:** quick add with catalog suggestions (units fill in automatically), copy last
  week's list in one tap, inline amount/price edits, sold-out toggle, CSV import, this week / next week
- **Requests:** accept all, adjust amounts, or decline, with a note; accepted amounts come off
  the listing's available quantity

**Admin**
- Approve or reject suppliers and restaurants (unapproved suppliers' listings are hidden; unapproved
  restaurants can match but not send requests)
- Catalog: items, varieties, synonyms, and unit conversions
- Parse and match log with filters, showing why each listing was excluded
- Reports: lists submitted, match rate, requests sent, top unmatched items, uncertain lines
- Weekly email preview and "send now"

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind 4
- PostgreSQL + Prisma 6
- Auth.js email magic link (database sessions), roles `CHEF`, `SUPPLIER`, `ADMIN`
- Resend for email, optional Twilio for texts
- OpenStreetMap Nominatim for geocoding (throttled to 1 request/second, only on address changes)
- LLM parsing behind a provider-agnostic interface (`LLM_PROVIDER=anthropic|openai|none`)

## Local setup

Requirements: Node 20+ and PostgreSQL.

```bash
npm install                       # also runs `prisma generate`
cp .env.example .env              # fill in DATABASE_URL and AUTH_SECRET at minimum
npx prisma migrate dev            # create tables
npm run db:seed                   # demo suppliers, restaurants, catalog, this week's listings
npm run dev                       # http://localhost:3000
```

Sign in at `/sign-in`. Without `RESEND_API_KEY`, the magic link is printed to the server console.
Emails in `ADMIN_EMAILS` become admins on first sign-in.

Demo accounts (fictional, all `@example.com`): `chef1` … `chef10@example.com` and
`supplier1` … `supplier8@example.com`. Their emails go to the server log, or, when `DEMO_INBOX` is
set (previews), to that inbox with the demo address in the subject. `npm run db:seed` resets demo data and refuses to run in production.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm run build` / `npm start` | Develop, build, serve |
| `npm test` | Unit and integration tests: 40 parse lines, unit conversion, ranking and allocation, rate limits, seed guard |
| `npm run test:e2e` | Browser test of the full loop (see the header of `tests/e2e/flow.js`) |
| `npm run smoke:match` | Matches a sample list for a demo restaurant and prints the plan |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma helpers |
| `npm run lint` | Lint |

## How matching works

Code: `lib/parse/` (parsing), `lib/catalog-index.ts` (item resolution), `lib/units.ts` (conversion),
`lib/match/engine.ts` (ranking and allocation, pure and unit-tested), `lib/match/run.ts` (database).

1. **Parse.** A rule-based parser reads each line: amounts (`40`, `1 1/2`, `½`, `10-12` takes the
   upper bound, `2 x 25`), unit words (`lb`, `#`, `bunches`, `cs`, `heads`, `pints`…), the item, notes
   in parentheses, and preferences like "organic". Lines it's unsure about (confidence < 0.8) go to
   the configured LLM in one batch, with structured JSON output. If the LLM fails, the rule-based
   result stands.
2. **Resolve the item.** Exact synonym, then the longest phrase in the line that is a synonym
   ("heirloom roma tomatoes" → Roma Tomato), then fuzzy matching for typos ("cilantor").
3. **Convert units.** Every item has a base unit (lb, each, bunch, dozen). Conversions form a graph
   used in both directions: global rows (oz/kg/g ↔ lb, dozen ↔ each) and item-specific rows (a case
   of eggs = 30 dozen, a bunch of cilantro ≈ 0.25 lb, one butternut squash ≈ 2.5 lb).
4. **Find candidates.** Listings for the item or its varieties count as exact matches. Parent and
   sibling varieties count as substitutes. Listings are excluded, with a reason, when the supplier
   doesn't deliver on the restaurant's days, is beyond its delivery radius, or sells in a unit that
   can't be compared.
5. **Score.** 0.5 × price (cheapest per base unit = 1) + 0.3 × distance (0 at 60 mi) + 0.2 ×
   freshness (0 after 7 days), plus 0.15 per requested certification, 0.12 for a favorite supplier,
   −0.10 for a substitute, scaled by how much of the amount the listing covers.
6. **Explain.** Each candidate gets a short reason built from the strongest signals: closest,
   distance, harvest or ready day, lowest price, certifications, favorite, substitute, partial amount.
7. **Plan.** Each line is filled from the cheapest exact matches first, then substitutes, splitting
   across suppliers. Bunches, cases, and pieces round up to whole units.
8. **Supplier minimums.** If a supplier's share falls under its minimum and others can cover those
   lines, it's dropped and the plan recomputed. Otherwise it stays, with a warning.

Distances are straight-line miles. When an address can't be geocoded, distance is unknown and the
radius check is skipped for that pair.

## Deploying to Vercel

Vercel runs the `vercel-build` script automatically: it applies migrations (`prisma migrate deploy`),
loads demo data when `SEED_DEMO=true`, then builds. No build settings need changing.

1. Import the repo into Vercel and add a Neon Postgres database (Storage tab) so `DATABASE_URL` is set.
2. Set the variables from `.env.example`: at least `AUTH_SECRET`, `ADMIN_EMAILS`, `CRON_SECRET`,
   `NOMINATIM_USER_AGENT`. For a demo preview, also set `SEED_DEMO=true`.
3. After the first deploy, set `AUTH_URL` and `APP_URL` to the deployment's stable URL and redeploy.
4. `vercel.json` schedules the weekly email for Mondays at 11:00 UTC (production deployments only).

`SEED_DEMO=true` resets the demo data on every deploy. The seed refuses to run on a Vercel production
deployment (`VERCEL_ENV=production`) or with `NODE_ENV=production` outside Vercel.

## Data policy

All seeded suppliers, restaurants, prices, and listings are fictional and labeled "(Demo)". Nothing is
collected or copied from any real supplier's website. Real supplier data comes only from suppliers who
sign up or from data an admin enters with their permission.

## Designed for Phase 2 (not built)

- **Ordering:** `Request`/`RequestLine` already capture supplier, listing, amount, and price at the
  time of request. A cart becomes a set of draft requests; an `Order` would wrap accepted requests.
- **Payments:** add a Stripe Connect account id to `Supplier`, and `Order` records with amounts,
  platform fee, and status. Prices are already stored in integer cents.
- **Delivery:** suppliers already have delivery days and radius; route lists would group accepted
  requests by supplier and day.
- **Standing orders:** a saved prep list plus a schedule, re-matched weekly like "reuse last list".

## Known limits

- Photo uploads aren't built; suppliers paste photo links. Uploads need storage (e.g. Vercel Blob).
- The weekly email links to profile settings to unsubscribe; add a one-click unsubscribe and a
  postal address before sending at scale.
- The e2e test uses a Playwright install that isn't a project dependency.

## Project layout

```
app/                 Routes: /chef (match, lists, requests, profile), /supplier (availability,
                     requests, profile), /admin (approvals, catalog, logs, reports, digest)
app/api/             Auth.js handler (rate-limited) and the weekly-email cron endpoint
components/          Shared UI
lib/parse/           Rule-based parser, LLM providers, orchestration
lib/match/           Matching engine (pure) and database runner
lib/                 Catalog index, units, normalization, listings validation, notifications,
                     digest, geocoding, rate limiting, auth, session guards
prisma/              Schema, migrations, catalog data, demo seed
tests/               Unit and integration tests; tests/e2e for the browser flow
scripts/             Dev smoke test
```
