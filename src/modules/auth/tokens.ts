import { createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "orion_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias
export const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + SESSION_TTL_MS);
}
