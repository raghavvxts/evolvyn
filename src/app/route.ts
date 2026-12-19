import { json } from "../server/http";
export const dynamic = "force-dynamic";
export function GET() {
  return json({
    service: process.env.APP_NAME || "LifeOS",
    status: "server_foundation",
    health: "/api/v1/health",
  });
}
