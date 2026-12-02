import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/db";
import { consumeRateLimit } from "../lib/rate-limit";

// Integration test: needs DATABASE_URL pointing at a migrated database.
const hasDb = Boolean(process.env.DATABASE_URL);
const prefix = `test:${Date.now()}:`;

test("consumeRateLimit allows up to the limit, then blocks, per key", { skip: !hasDb && "no DATABASE_URL" }, async () => {
  const a = `${prefix}a`;
  const b = `${prefix}b`;
  try {
    assert.equal(await consumeRateLimit(a, 3, 60), true);
    assert.equal(await consumeRateLimit(a, 3, 60), true);
    assert.equal(await consumeRateLimit(a, 3, 60), true);
    assert.equal(await consumeRateLimit(a, 3, 60), false);
    assert.equal(await consumeRateLimit(a, 3, 60), false);
    // Other keys are independent.
    assert.equal(await consumeRateLimit(b, 3, 60), true);
  } finally {
    await prisma.rateLimit.deleteMany({ where: { key: { startsWith: prefix } } });
    await prisma.$disconnect();
  }
});

test("consumeRateLimit resets after the window expires", { skip: !hasDb && "no DATABASE_URL" }, async () => {
  const key = `${prefix}reset`;
  try {
    assert.equal(await consumeRateLimit(key, 1, 1), true);
    assert.equal(await consumeRateLimit(key, 1, 1), false);
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(await consumeRateLimit(key, 1, 1), true);
  } finally {
    await prisma.rateLimit.deleteMany({ where: { key: { startsWith: prefix } } });
    await prisma.$disconnect();
  }
});
