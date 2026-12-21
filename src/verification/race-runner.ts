import { z } from "zod";
import {
  validateClaimOverlap,
  validateVersionOverlap,
  validateLeaseOverlap,
  validateDisableOverlap,
} from "./concurrency";
export function raceTarget(env: Record<string, string | undefined>): string {
  const ref = env.HOSTED_VERIFY_PROJECT_REF;
  if (
    !ref ||
    !/^[a-z]{20}$/.test(ref) ||
    env.HOSTED_VERIFY_DISPOSABLE !== "true"
  )
    throw new Error("hosted_configuration_required");
  return ref;
}
export function parseCliVerification(raw: string): unknown {
  return z
    .object({
      rows: z.array(z.object({ verification: z.unknown() })).length(1),
    })
    .parse(JSON.parse(raw)).rows[0]!.verification;
}
export async function runConcurrentPair(
  run: (side: "a" | "b") => Promise<unknown>,
  validate: (a: unknown, b: unknown) => unknown,
) {
  // Await both child outcomes on failure as well, before starting cleanup.
  const results = await Promise.allSettled([run("b"), run("a")]);
  if (results[0]!.status !== "fulfilled" || results[1]!.status !== "fulfilled")
    throw new Error("hosted_race_pair_failed");
  return validate(results[1]!.value, results[0]!.value);
}
export async function verifyHostedRaces(
  run: (name: string) => Promise<unknown>,
  report: (result: unknown) => void,
) {
  let stage = "setup";
  let failed = false;
  let cleanupFailed = false;
  try {
    report(
      z
        .object({
          scenario: z.literal("setup"),
          fixtureUsers: z.literal(2),
          queuedJobs: z.literal(2),
        })
        .parse(await run("setup")),
    );
    for (const [name, validate] of [
      ["claim", validateClaimOverlap],
      ["version", validateVersionOverlap],
    ] as const) {
      stage = name;
      report(
        await runConcurrentPair((side) => run(`${name}-${side}`), validate),
      );
    }
    stage = "lease_prepare";
    await run("lease-prepare");
    for (const [name, validate] of [
      ["lease", validateLeaseOverlap],
      ["disable", validateDisableOverlap],
    ] as const) {
      stage = name;
      report(
        await runConcurrentPair((side) => run(`${name}-${side}`), validate),
      );
    }
  } catch {
    failed = true;
  } finally {
    try {
      report(
        z
          .object({
            scenario: z.literal("cleanup"),
            fixtureUsers: z.literal(0),
            users: z.literal(0),
            jobs: z.literal(0),
            sessions: z.literal(0),
            refreshTokens: z.literal(0),
            identities: z.literal(0),
            preferences: z.literal(0),
            auditEvents: z.literal(0),
            rateLimits: z.literal(0),
          })
          .parse(await run("cleanup")),
      );
    } catch {
      cleanupFailed = true;
    }
  }
  if (cleanupFailed) throw new Error("hosted_race_cleanup_failed");
  if (failed) throw new Error(`hosted_race_failed:${stage}`);
}

export function raceCliEnvironment(
  source: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  const env = { ...source };
  // A parent npm exec --call exports these options; do not reinterpret them in child npm exec.
  delete env.npm_config_call;
  delete env.npm_config_package;
  return env;
}
