import { connection } from "next/server";

import { checkHealth } from "@/lib/health";

// Health check for the uptime monitor (.github/workflows/uptime.yml,
// docs/DEPLOY.md). Always HTTP 200 while the app runs; "degraded" in the body
// tells a stale Strava cache apart from an outage. connection() keeps it out
// of the build (docs/adr/0006): a prerendered answer would report the build's
// environment, not the container's. no-store keeps Cloudflare and nginx from
// serving an old one.

export async function GET() {
  await connection();
  return Response.json(await checkHealth(), {
    headers: { "Cache-Control": "no-store" },
  });
}
