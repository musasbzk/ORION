import { randomUUID } from "node:crypto";

/**
 * IDs são gerados na aplicação para garantir portabilidade
 * entre PGlite (dev) e Postgres (produção).
 */
export function newId(): string {
  return randomUUID();
}
