import { openDatabase, type DatabaseHandle } from "@/db/connection";
import { seedAll } from "@/db/seed";

/** Banco Postgres real (PGlite em memória) migrado e com o seed completo aplicado. */
export async function createTestDatabase(): Promise<DatabaseHandle> {
  const handle = await openDatabase({ url: null, dataDir: null });
  await handle.applyMigrations();
  await seedAll(handle.db);
  return handle;
}
