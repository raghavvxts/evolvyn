import {
  hostedVerificationConfig,
  verifyHosted,
} from "../src/verification/hosted";
try {
  const config = hostedVerificationConfig(process.env);
  await verifyHosted(config, (stage) =>
    console.log(JSON.stringify({ stage, status: "passed" })),
  );
  console.log(
    JSON.stringify({
      status: "passed",
      scope: "hosted_auth_operational_rls_rpc",
      externalDelivery: "not_tested",
    }),
  );
} catch (error) {
  const message =
    error instanceof Error ? error.message : "hosted_verification_failed";
  const code =
    message === "hosted_configuration_required" ||
    message === "hosted_fixture_cleanup_failed" ||
    /^hosted_verification_failed:[a-z_]+$/.test(message)
      ? message
      : "hosted_verification_failed";
  console.error(
    JSON.stringify({
      status: code === "hosted_configuration_required" ? "not_run" : "failed",
      code,
    }),
  );
  process.exitCode = code === "hosted_configuration_required" ? 2 : 1;
}
