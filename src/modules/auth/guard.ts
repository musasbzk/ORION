import type { Database } from "@/db/connection";
import { AppError } from "@/lib/errors";
import { readSessionToken } from "./cookie";
import { getSessionContext, type SessionContext } from "./service";

/**
 * Sessão obrigatória em rotas de API.
 * A autorização é sempre verificada no servidor, nunca no componente de UI.
 */
export async function requireAuth(db: Database): Promise<SessionContext> {
  const token = await readSessionToken();
  const context = await getSessionContext(db, token);

  if (!context) {
    throw new AppError("UNAUTHENTICATED", "Sessão expirada. Entre novamente.");
  }

  return context;
}
