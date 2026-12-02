# PrepMatch

Match a restaurant's prep list to Baltimore-area farms and food hubs that can supply it this week.
Phase 1 is matching and discovery only. Ordering and payments come later.

> **Status: Step 1 of 7 (setup, auth, roles, schema, seed data).** Supplier posting, catalog admin,
> matching, and requests are built in later steps.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- PostgreSQL + Prisma
- Auth.js email magic link (database sessions), roles: `CHEF`, `SUPPLIER`, `ADMIN`
- Email via Resend (logs to console when no API key is set)
- Geocoding via OpenStreetMap Nominatim
- LLM parsing behind a provider-agnostic interface (keyword fallback always on; wired up in step 4)

## Local setup

Requirements: Node 20+ and a PostgreSQL database.

```bash
npm install                       # also runs `prisma generate`
cp .env.example .env              # then fill in DATABASE_URL and AUTH_SECRET
npx prisma migrate dev            # create tables
npm run db:seed                   # demo suppliers, restaurants, catalog, listings
npm run dev                       # http://localhost:3000
```

Signing in: enter your email on `/sign-in`. Without `RESEND_API_KEY`, the magic link is printed to the
server console, so you can open it directly. Emails in `ADMIN_EMAILS` become admins on first sign-in.

Demo accounts (all `@example.com`, fictional):

| Role | Emails |
|---|---|
| Chef | `chef1@example.com` … `chef10@example.com` |
| Supplier | `supplier1@example.com` … `supplier8@example.com` |

Sign in with any of these addresses to get a magic link. Re-running `npm run db:seed` resets demo data.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Generate Prisma client and build for production |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply migrations in production (Vercel build step) |
| `npm run db:seed` | Load demo data (idempotent). Refuses to run when `NODE_ENV` or `VERCEL_ENV` is `production` |
| `npm run db:studio` | Open Prisma Studio |
| `npm test` | Unit and integration tests (needs `DATABASE_URL` for the rate-limit tests) |
| `npm run test:e2e` | Browser test of sign-in and profiles. Needs the app running and `PREPMATCH_SERVER_LOG` set to its log |
| `npm run lint` | Lint |

## Abuse protection

- Magic-link emails: max 5 per address per hour, and 10 sign-in requests per IP per 15 minutes.
  Counters live in the `RateLimit` table, so limits hold across serverless instances.
- Limits return a generic "wait a few minutes" message in the sign-in form.

## Deploying to Vercel

1. Create a hosted Postgres database (Neon via the Vercel Marketplace is the planned option).
2. Set the environment variables from `.env.example` in the Vercel project.
3. Run `npm run db:deploy` against the production `DATABASE_URL` (or add it to the build command).
4. Optionally run `npm run db:seed` once for demo data.

## Data policy

All suppliers, restaurants, prices, and listings in the seed are fictional and labeled "(Demo)".
No data is collected from or copied from any real supplier's website. Real supplier data comes only
from suppliers who sign up or from data entered manually with their permission.

## Project layout

```
app/                 Routes (App Router): /, /sign-in, /onboarding, /chef, /supplier, /admin
app/api/auth/        Auth.js route handler
components/          Shared UI helpers
lib/                 db client, auth config, email, geocoding, session guards, constants
prisma/schema.prisma Data model
prisma/seed.ts       Demo data
types/               Auth.js type augmentation (role on session/user)
```

## Roadmap

1. Setup, auth, roles, schema, seed data (done in this step)
2. Supplier availability posting
3. Canonical catalog and synonyms
4. Prep list parsing and matching
5. Results screen with ranking and explanations
6. Request flow with email notifications
7. Admin tools and reports
