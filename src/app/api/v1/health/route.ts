import { parseEnvironment } from "../../../../core/env";
import { json } from "../../../../server/http";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    parseEnvironment(process.env);
    return json({ status: "configured", liveConnectivity: "not_checked" });
  } catch {
    return json({ status: "setup_required" }, 503);
  }
}
