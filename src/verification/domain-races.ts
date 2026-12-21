import { z } from "zod";
import { runConcurrentPair } from "./race-runner";
import {
  validateConsumer,
  validateConsumerLease,
  validateDigest,
  validateDigestPolicy,
  validateMemoryCorrection,
  validateMemoryErase,
} from "./domain-proofs";
export async function verifyHostedDomains(
  run: (name: string) => Promise<unknown>,
  report: (value: unknown) => void,
) {
  let stage = "setup";
  let failed = false;
  let cleanupFailed = false;
  try {
    report(
      z
        .object({
          scenario: z.literal("domain_setup"),
          fixtureUsers: z.literal(2),
          consumers: z.literal(3),
          readingClaims: z.literal(0),
        })
        .parse(await run("setup")),
    );
    for (const [name, validate] of [
      ["consumer", validateConsumer],
      ["consumer-stale", validateConsumerLease],
    ] as const) {
      stage = name;
      report(
        await runConcurrentPair((side) => run(`${name}-${side}`), validate),
      );
    }
    stage = "digest_prepare";
    await run("prepare-digests");
    stage = "digest";
    report(
      await runConcurrentPair((side) => run(`digest-${side}`), validateDigest),
    );
    stage = "digest_check";
    report(
      z
        .object({
          scenario: z.literal("digest_check"),
          digests: z.literal(1),
          members: z.literal(2),
          activeEnvelopes: z.literal(1),
        })
        .parse(await run("check-digests")),
    );
    for (const [name, validate] of [
      ["digest-policy", validateDigestPolicy],
      ["memory-correct", validateMemoryCorrection],
      ["memory-erase", validateMemoryErase],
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
      const shape = Object.fromEntries(
        [
          "fixtureUsers",
          "users",
          "jobs",
          "sessions",
          "refreshTokens",
          "identities",
          "preferences",
          "auditEvents",
          "rateLimits",
          "executions",
          "results",
          "domainEvents",
          "consumers",
          "consumerAttempts",
          "notifications",
          "deliveries",
          "deliveryAttempts",
          "sources",
          "digests",
          "digestItems",
          "personalProfiles",
          "records",
          "evidence",
          "links",
          "claims",
          "configs",
        ].map((key) => [key, z.literal(0)]),
      );
      report(
        z
          .object({ ...shape, scenario: z.literal("cleanup") })
          .parse(await run("cleanup")),
      );
    } catch {
      cleanupFailed = true;
    }
  }
  if (cleanupFailed) throw new Error("hosted_domain_cleanup_failed");
  if (failed) throw new Error(`hosted_domain_failed:${stage}`);
}
