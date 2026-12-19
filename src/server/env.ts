import "server-only";
import { parseEnvironment } from "../core/env";
import { HttpError } from "./http";
export function getEnvironment() {
  const parsed = (() => {
    try {
      return parseEnvironment(process.env);
    } catch {
      return null;
    }
  })();
  if (!parsed) throw new HttpError(503, "setup_required");
  return parsed;
}
