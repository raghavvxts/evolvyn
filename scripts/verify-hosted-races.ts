import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  raceTarget,
  parseCliVerification,
  verifyHostedRaces,
  raceCliEnvironment,
} from "../src/verification/race-runner";
let directory: string | undefined;
try {
  const ref = raceTarget(process.env);
  const ids = [randomUUID(), randomUUID()];
  directory = await mkdtemp(join(tmpdir(), "lifeos-races-"));
  const run = async (name: string) => {
    if (
      !/^(setup|cleanup|claim-[ab]|version-[ab]|lease-(prepare|[ab])|disable-[ab])$/.test(
        name,
      )
    )
      throw new Error("invalid_race_step");
    const source = await readFile(
      new URL(
        `../supabase/verification/concurrency/${name}.sql`,
        import.meta.url,
      ),
      "utf8",
    );
    const file = join(directory!, `${name}.sql`);
    await writeFile(
      file,
      source
        .replaceAll("__FIXTURE_A__", ids[0]!)
        .replaceAll("__FIXTURE_B__", ids[1]!),
      { mode: 0o600 },
    );
    const output = await new Promise<string>((resolve, reject) => {
      const env = raceCliEnvironment(process.env);
      const child = spawn(
        "npm",
        [
          "exec",
          "--yes",
          "--package=supabase",
          "--",
          "supabase",
          "db",
          "query",
          `--remote=${ref}`,
          "--file",
          file,
          "--yes",
          "--output-format",
          "json",
        ],
        { env, stdio: ["ignore", "pipe", "pipe"] },
      );
      let stdout = "";
      let size = 0;
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
      }, 30000);
      child.stdout.on("data", (chunk) => {
        size += chunk.length;
        if (size > 65536) {
          timedOut = true;
          child.kill("SIGTERM");
        } else stdout += String(chunk);
      });
      child.stderr.on("data", () => {}); // Upstream SQL/account details are not printed.
      child.on("error", () => {
        clearTimeout(timer);
        reject(new Error("hosted_race_cli_failed"));
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code !== 0 || timedOut) reject(new Error("hosted_race_cli_failed"));
        else resolve(stdout);
      });
    });
    return parseCliVerification(output);
  };
  await verifyHostedRaces(run, (result) =>
    console.log(JSON.stringify({ status: "passed", result })),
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
} finally {
  if (directory) await rm(directory, { recursive: true, force: true });
}
