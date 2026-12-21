import { hostedTargetConfig } from "../src/verification/target";
import { loadAuthFixtures } from "../src/verification/fixtures";
import { verifyHostedAuth } from "../src/verification/auth";
try {
  const target = hostedTargetConfig(process.env);
  const path = process.env.HOSTED_AUTH_FIXTURES_FILE;
  if (!path) throw new Error("hosted_fixture_file_required");
  const fixtures = await loadAuthFixtures(path);
  await verifyHostedAuth(target, fixtures, (stage) =>
    console.log(JSON.stringify({ stage, status: "passed" })),
  );
  console.log(
    JSON.stringify({
      status: "passed",
      scope: "hosted_auth_jwt_ssr_rls",
      fixtureRows: "require_owner_cleanup",
      externalDelivery: "not_tested",
    }),
  );
} catch (error) {
  const raw = error instanceof Error ? error.message : "";
  const code =
    /^hosted_(configuration_required|fixture_file_required|fixture_file_permissions|session_cleanup_failed|auth_failed:[a-z_]+)$/.test(
      raw,
    )
      ? raw
      : "hosted_auth_failed";
  console.error(
    JSON.stringify({
      status: code === "hosted_configuration_required" ? "not_run" : "failed",
      code,
    }),
  );
  process.exitCode = code === "hosted_configuration_required" ? 2 : 1;
}
