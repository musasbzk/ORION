import { sql } from "drizzle-orm";
import type { Database } from "./connection";

export interface TenantContext {
  organizationId?: string | null;
  userId?: string | null;
}

/** Formato mínimo de sessão aceito por `withTenant` (evita import circular). */
export interface TenantSessionLike {
  organization: { id: string | null };
  user: { id: string };
}

/**
 * Atalho para rotas autenticadas: abre a transação com o contexto da sessão.
 * Toda leitura/escrita em tabela de tenant deve acontecer dentro deste escopo,
 * caso contrário as policies estritas de RLS retornam zero linhas.
 */
export async function withTenant<T>(
  db: Database,
  session: TenantSessionLike,
  fn: (tx: Database) => Promise<T>,
): Promise<T> {
  return withContext(
    db,
    { organizationId: session.organization.id, userId: session.user.id },
    fn,
  );
}

/**
 * Abre uma transação e define o contexto lido pelas policies de RLS.
 * Usa `set_config(..., true)`, que é local à transação (equivalente a SET LOCAL).
 *
 * Em PGlite (superusuário) as policies ficam inativas; em Postgres com um papel
 * de runtime não-owner elas passam a valer automaticamente.
 */
export async function withContext<T>(
  db: Database,
  context: TenantContext,
  fn: (tx: Database) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    const executor = tx as unknown as Database;

    if (context.organizationId) {
      await executor.execute(sql`select set_config('app.org_id', ${context.organizationId}, true)`);
    }
    if (context.userId) {
      await executor.execute(sql`select set_config('app.user_id', ${context.userId}, true)`);
    }

    return fn(executor);
  });
}
