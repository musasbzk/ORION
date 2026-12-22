import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Tipo único de banco para o resto da aplicação.
 * Os dois drivers (PGlite em dev, node-postgres em produção) são
 * estruturalmente compatíveis com `PgDatabase`.
 */
export type Database = PgDatabase<any, typeof schema>;

export type Dialect = "pglite" | "postgres";

export interface OpenDatabaseOptions {
  /** Connection string Postgres. Quando presente, ignora PGlite. */
  url?: string | null;
  /** Diretório do PGlite. `undefined` usa memória (bom para testes). */
  dataDir?: string | null;
}

export interface DatabaseHandle {
  db: Database;
  dialect: Dialect;
  applyMigrations(folder?: string): Promise<void>;
  close(): Promise<void>;
}

function isPostgresUrl(value: string): boolean {
  return value.startsWith("postgres://") || value.startsWith("postgresql://");
}

export async function openDatabase(options: OpenDatabaseOptions = {}): Promise<DatabaseHandle> {
  const url = options.url?.trim();

  if (url) {
    if (!isPostgresUrl(url)) {
      throw new Error(
        `DATABASE_URL inválida: esperado postgres:// ou postgresql://, recebido "${url.split(":")[0]}".`,
      );
    }

    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");

    const pool = new Pool({ connectionString: url, max: 10 });
    const db = drizzle(pool, { schema }) as unknown as Database;

    return {
      db,
      dialect: "postgres",
      async applyMigrations(folder = "drizzle") {
        await migrate(db as never, { migrationsFolder: folder });
      },
      async close() {
        await pool.end();
      },
    };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");

  if (options.dataDir) {
    const { mkdir } = await import("node:fs/promises");
    const { dirname } = await import("node:path");
    await mkdir(dirname(options.dataDir), { recursive: true });
  }

  const client = options.dataDir ? new PGlite(options.dataDir) : new PGlite();
  await client.waitReady;
  const db = drizzle(client, { schema }) as unknown as Database;

  return {
    db,
    dialect: "pglite",
    async applyMigrations(folder = "drizzle") {
      await migrate(db as never, { migrationsFolder: folder });
    },
    async close() {
      await client.close();
    },
  };
}
