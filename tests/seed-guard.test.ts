import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";

test("demo seed refuses to run in production", () => {
  const result = spawnSync("npx", ["tsx", path.join("prisma", "seed.ts")], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, NODE_ENV: "production", VERCEL_ENV: "" },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0, "seed should exit non-zero in production");
  assert.match(result.stderr, /Refusing to run the demo seed/);
});

test("demo seed refuses to run on a Vercel production deployment", () => {
  const result = spawnSync("npx", ["tsx", path.join("prisma", "seed.ts")], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, NODE_ENV: "development", VERCEL_ENV: "production" },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0, "seed should exit non-zero on Vercel production");
  assert.match(result.stderr, /Refusing to run the demo seed/);
});
