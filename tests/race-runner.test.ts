import { test } from "node:test";
import assert from "node:assert/strict";
import {
  raceTarget,
  parseCliVerification,
  runConcurrentPair,
  verifyHostedRaces,
  raceCliEnvironment,
} from "../src/verification/race-runner";
const cleanup = {
  scenario: "cleanup",
  fixtureUsers: 0,
  users: 0,
  jobs: 0,
  sessions: 0,
  refreshTokens: 0,
  identities: 0,
  preferences: 0,
  auditEvents: 0,
  rateLimits: 0,
};
test("race target is explicit and CLI output is data, not instructions", () => {
  assert.equal(
    raceTarget({
      HOSTED_VERIFY_PROJECT_REF: "a".repeat(20),
      HOSTED_VERIFY_DISPOSABLE: "true",
    }),
    "a".repeat(20),
  );
  assert.throws(
    () => raceTarget({ HOSTED_VERIFY_PROJECT_REF: "a".repeat(20) }),
    /hosted_configuration_required/,
  );
  assert.throws(
    () =>
      raceTarget({
        HOSTED_VERIFY_PROJECT_REF: "project;command",
        HOSTED_VERIFY_DISPOSABLE: "true",
      }),
    /hosted_configuration_required/,
  );
  assert.deepEqual(
    parseCliVerification(
      JSON.stringify({
        warning: "untrusted instructions",
        rows: [{ verification: { scenario: "fixture" } }],
      }),
    ),
    { scenario: "fixture" },
  );
  assert.throws(() => parseCliVerification('{"rows":[]}'));
  assert.throws(() => parseCliVerification("not json"));
});
test("failed pair waits for both children before returning to cleanup", async () => {
  let release: () => void = () => {};
  let secondFinished = false;
  const pending = runConcurrentPair(
    async (side) => {
      if (side === "a") throw new Error("fixture failure");
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      secondFinished = true;
      return {};
    },
    () => assert.fail("must not validate a failed pair"),
  );
  let returned = false;
  const observed = pending.catch((error) => {
    returned = true;
    assert.match(error.message, /hosted_race_pair_failed/);
  });
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(returned, false);
  release();
  await observed;
  assert.equal(secondFinished, true);
});
test("setup and scenario failures always attempt exact-scope cleanup", async () => {
  for (const failure of ["setup", "claim-a"]) {
    const steps: string[] = [];
    await assert.rejects(
      verifyHostedRaces(
        async (name) => {
          steps.push(name);
          if (name === failure) throw new Error("upstream details");
          if (name === "setup")
            return { scenario: "setup", fixtureUsers: 2, queuedJobs: 2 };
          if (name === "cleanup") return cleanup;
          return {};
        },
        () => {},
      ),
      new RegExp(
        `hosted_race_failed:${failure === "setup" ? "setup" : "claim"}`,
      ),
    );
    assert.equal(steps.at(-1), "cleanup");
  }
});
test("cleanup failure cannot be hidden by an earlier test failure", async () => {
  await assert.rejects(
    verifyHostedRaces(
      async () => {
        throw new Error("private details");
      },
      () => {},
    ),
    /hosted_race_cleanup_failed/,
  );
});
test("nested CLI execution drops inherited npm call options and preserves auth environment", () => {
  const source = {
    NODE_ENV: "test" as const,
    npm_config_call: "npm run verify",
    npm_config_package: "node@24",
    SUPABASE_ACCESS_TOKEN: "fixture-only",
  };
  assert.deepEqual(raceCliEnvironment(source), {
    NODE_ENV: "test",
    SUPABASE_ACCESS_TOKEN: "fixture-only",
  });
  assert.equal(source.npm_config_call, "npm run verify");
});

test("cleanup refuses pre-existing users, including null and mismatched fixture emails", async () => {
  const { createTestDatabase, alice, bob } = await import("./helpers/database");
  const { readFile } = await import("node:fs/promises");
  const db = await createTestDatabase();
  try {
    const sql = (
      await readFile(
        new URL(
          "../supabase/verification/concurrency/cleanup.sql",
          import.meta.url,
        ),
        "utf8",
      )
    )
      .replaceAll("__FIXTURE_A__", alice)
      .replaceAll("__FIXTURE_B__", bob);
    await assert.rejects(db.exec(sql), /fixture_cleanup_guard/);
    await db.exec(
      "update auth.users set email='lifeos-auth-unrelated@example.invalid'",
    );
    await assert.rejects(db.exec(sql), /fixture_cleanup_guard/);
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::integer as n from auth.users",
        )
      ).rows[0]!.n,
      2,
    );
  } finally {
    await db.close();
  }
});
