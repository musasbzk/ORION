import { openDatabase, type Database, type DatabaseHandle } from "./connection";

type GlobalWithHandle = typeof globalThis & {
  __orionDbHandle?: Promise<DatabaseHandle>;
  __orionSystemDbHandle?: Promise<DatabaseHandle>;
};

const globalWithHandle = globalThis as GlobalWithHandle;

/**
 * URL do banco com privilégios de sistema (BYPASSRLS), usada por webhooks,
 * worker de IA e bootstrap de convites — operações legítimas que cruzam tenants.
 * Em produção, configure `DATABASE_URL_SYSTEM` com um papel BYPASSRLS.
 * Sem ela, cai para `DATABASE_URL` (e as policies de RLS serão aplicadas).
 */
export function resolveSystemDatabaseUrl(): string | null {
  return (
    process.env.DATABASE_URL_SYSTEM?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    null
  );
}

async function createHandle(): Promise<DatabaseHandle> {
  const url = process.env.DATABASE_URL?.trim() || null;

  if (!url && process.env.NODE_ENV === "production") {
    throw new Error(
      "DATABASE_URL não configurada. Em produção o PGlite não é usado; configure o Postgres gerenciado.",
    );
  }

  return openDatabase({
    url,
    dataDir: url ? null : (process.env.PGLITE_DATA_DIR ?? ".data/pglite"),
  });
}

export function getDatabaseHandle(): Promise<DatabaseHandle> {
  if (!globalWithHandle.__orionDbHandle) {
    globalWithHandle.__orionDbHandle = createHandle();
  }
  return globalWithHandle.__orionDbHandle;
}

export async function getDb(): Promise<Database> {
  const handle = await getDatabaseHandle();
  return handle.db;
}

/**
 * Banco de sistema (cross-tenant). Em dev/PGlite reutiliza o handle normal
 * (superusuário, RLS inativa). Em produção deve apontar para um papel
 * com BYPASSRLS via `DATABASE_URL_SYSTEM`.
 */
export function getSystemDatabaseHandle(): Promise<DatabaseHandle> {
  if (!globalWithHandle.__orionSystemDbHandle) {
    const url = resolveSystemDatabaseUrl();

    if (!url) {
      globalWithHandle.__orionSystemDbHandle = getDatabaseHandle();
    } else if (url === (process.env.DATABASE_URL?.trim() || null)) {
      // Mesma URL do runtime: reutiliza o pool (documentado como fallback).
      globalWithHandle.__orionSystemDbHandle = getDatabaseHandle();
    } else {
      globalWithHandle.__orionSystemDbHandle = openDatabase({ url, dataDir: null });
    }
  }

  return globalWithHandle.__orionSystemDbHandle;
}

export async function getSystemDb(): Promise<Database> {
  const handle = await getSystemDatabaseHandle();
  return handle.db;
}
