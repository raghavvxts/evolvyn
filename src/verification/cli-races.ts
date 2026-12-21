import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCliVerification, raceCliEnvironment } from "./race-runner";
export async function withRaceSqlRunner(
  ref: string,
  sourceDirectory: URL,
  body: (run: (name: string) => Promise<unknown>) => Promise<void>,
) {
  const ids = [randomUUID(), randomUUID()];
  const directory = await mkdtemp(join(tmpdir(), "lifeos-races-"));
  try {
    const run = async (name: string) => {
      if (!/^[a-z][a-z0-9-]{0,63}$/.test(name))
        throw new Error("invalid_race_step");
      const source = await readFile(
        name === "cleanup"
          ? new URL(
              "../../supabase/verification/concurrency/cleanup.sql",
              import.meta.url,
            )
          : new URL(`${name}.sql`, sourceDirectory),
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
          if (code !== 0 || timedOut)
            reject(new Error("hosted_race_cli_failed"));
          else resolve(stdout);
        });
      });
      return parseCliVerification(output);
    };
    await body(run);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
