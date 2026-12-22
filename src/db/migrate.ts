import { logger } from "@/lib/logger";
import { openDatabase, type OpenDatabaseOptions } from "./connection";

/**
 * Aplica as migrations versionadas de `drizzle/` (inclui as policies de RLS).
 * Uso: `npm run db:migrate`.
 */
export async function runMigrations(options: OpenDatabaseOptions, folder = "drizzle") {
  const handle = await openDatabase(options);
  try {
    await handle.applyMigrations(folder);
    logger.info("migrations.applied", { dialect: handle.dialect, folder });
  } finally {
    await handle.close();
  }
}

const isDirectRun = process.argv[1]?.endsWith("src/db/migrate.ts");

if (isDirectRun) {
  const url = process.env.DATABASE_URL?.trim() || null;
  const dataDir = url ? null : (process.env.PGLITE_DATA_DIR ?? ".data/pglite");

  runMigrations({ url, dataDir })
    .then(() => {
      logger.info("migrations.done", { target: url ? "postgres" : `pglite:${dataDir}` });
    })
    .catch((error: unknown) => {
      logger.error("migrations.failed", { error: error instanceof Error ? error.message : String(error) });
      process.exitCode = 1;
    });
}
