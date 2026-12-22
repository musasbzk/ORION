import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { readSessionToken } from "./cookie";
import { getSessionContext, type SessionContext } from "./service";

/**
 * Sessão para Server Components. Redireciona para o login quando ausente.
 * A autorização fina continua nas rotas de API (nunca só na UI).
 */
export async function requirePageSession(): Promise<SessionContext> {
  const db = await getDb();
  const token = await readSessionToken();
  const context = await getSessionContext(db, token);

  if (!context) redirect("/login");
  return context;
}

/** Usada em páginas de autenticação: quem já entrou vai direto ao painel. */
export async function redirectIfAuthenticated(): Promise<void> {
  const db = await getDb();
  const token = await readSessionToken();
  const context = await getSessionContext(db, token);

  if (context) redirect("/dashboard");
}
