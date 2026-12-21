import { raceTarget } from "../src/verification/race-runner";
import { withRaceSqlRunner } from "../src/verification/cli-races";
import { verifyHostedDomains } from "../src/verification/domain-races";
try {
  const ref = raceTarget(process.env);
  await withRaceSqlRunner(
    ref,
    new URL("../supabase/verification/domain-races/", import.meta.url),
    (run) =>
      verifyHostedDomains(run, (value) =>
        console.log(JSON.stringify({ status: "passed", result: value })),
      ),
  );
  console.log(
    JSON.stringify({
      status: "passed",
      scope: "consumer_digest_memory_races",
      externalDelivery: "not_tested",
    }),
  );
} catch (error) {
  const raw = error instanceof Error ? error.message : "";
  const code =
    /^hosted_(configuration_required|domain_cleanup_failed|domain_failed:[a-z_-]+)$/.test(
      raw,
    )
      ? raw
      : "hosted_domain_failed";
  console.error(
    JSON.stringify({
      status: code === "hosted_configuration_required" ? "not_run" : "failed",
      code,
    }),
  );
  process.exitCode = code === "hosted_configuration_required" ? 2 : 1;
}
