import { sql } from "drizzle-orm";
import { getDatabaseHandle } from "@/db/client";
import { jsonOk } from "@/lib/api";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();

  try {
    const handle = await getDatabaseHandle();
    await handle.db.execute(sql`select 1`);

    return jsonOk({
      status: "ok",
      checks: { database: "ok" },
      dialect: handle.dialect,
      version: "0.1.0-scaffold",
      latencyMs: Date.now() - started,
      time: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("health.database_error", { error: error instanceof Error ? error.message : String(error) });
    return jsonOk(
      {
        status: "degraded",
        checks: { database: "error" },
        time: new Date().toISOString(),
      },
      503,
    );
  }
}
