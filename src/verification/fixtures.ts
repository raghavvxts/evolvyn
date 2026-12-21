import { readFile, lstat } from "node:fs/promises";
import { z } from "zod";
export const authFixtureSchema = z
  .array(
    z.strictObject({
      id: z.uuid(),
      email: z.email().regex(/^lifeos-auth-[0-9a-f-]{36}@example\.invalid$/),
      password: z.string().min(32).max(128),
    }),
  )
  .length(2)
  .refine(
    (rows) => rows[0]!.id !== rows[1]!.id && rows[0]!.email !== rows[1]!.email,
  );
export type AuthFixtures = z.infer<typeof authFixtureSchema>;
export async function loadAuthFixtures(path: string): Promise<AuthFixtures> {
  const info = await lstat(path);
  if (
    !info.isFile() ||
    info.isSymbolicLink() ||
    info.size > 8192 ||
    (info.mode & 0o077) !== 0
  )
    throw new Error("hosted_fixture_file_permissions");
  return authFixtureSchema.parse(JSON.parse(await readFile(path, "utf8")));
}
