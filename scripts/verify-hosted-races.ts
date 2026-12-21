import { raceTarget, verifyHostedRaces } from "../src/verification/race-runner";
import { withRaceSqlRunner } from "../src/verification/cli-races";
try {
  const ref = raceTarget(process.env);
  await withRaceSqlRunner(
    ref,
    new URL("../supabase/verification/concurrency/", import.meta.url),
    (run) =>
      verifyHostedRaces(run, (result) =>
        console.log(JSON.stringify({ status: "passed", result })),
      ),
  );
  console.log(
    JSON.stringify({
      status: "passed",
      scope: "independent_database_races",
      externalDelivery: "not_tested",
    }),
  );
} catch (error) {
  const raw = error instanceof Error ? error.message : "";
  const code =
    /^hosted_(configuration_required|race_cleanup_failed|race_failed:[a-z_]+)$/.test(
      raw,
    )
      ? raw
      : "hosted_race_failed";
  console.error(
    JSON.stringify({
      status: code === "hosted_configuration_required" ? "not_run" : "failed",
      code,
    }),
  );
  process.exitCode = code === "hosted_configuration_required" ? 2 : 1;
}
