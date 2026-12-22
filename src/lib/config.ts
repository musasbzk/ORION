/** Configuração de comportamento do produto (não é segredo). */

export const APP_NAME = process.env.APP_NAME?.trim() || "ORION";

export const isProduction = (): boolean => process.env.NODE_ENV === "production";

/**
 * Em desenvolvimento expomos o link de confirmação na resposta da API,
 * porque não há transporte de e-mail real contratado nesta fase.
 * Em produção isto é sempre `false`.
 */
export const exposeDevTokens = (): boolean =>
  !isProduction() && process.env.AUTH_DEV_EXPOSE_TOKENS !== "false";

export function resolveOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}
