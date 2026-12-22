import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { AppError, toPublicError } from "./errors";
import { logger } from "./logger";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function jsonError(error: unknown): NextResponse {
  const publicError = toPublicError(error);

  if (publicError.code === "INTERNAL") {
    logger.error("http.internal_error", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
  }

  return NextResponse.json(
    {
      error: {
        code: publicError.code,
        message: publicError.message,
        ...(publicError.details ? { details: publicError.details } : {}),
      },
    },
    { status: publicError.status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Executa a rota convertendo qualquer exceção em resposta JSON padronizada. */
export async function handleRoute(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (error) {
    return jsonError(error);
  }
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Corpo da requisição inválido.");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", "Verifique os campos destacados.", {
      fields: parsed.error.flatten().fieldErrors,
    });
  }

  return parsed.data;
}

/** IP do cliente conforme cabeçalhos do proxy reverso (Vercel/Cloudflare/Nginx). */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || null;
}

export function userAgent(request: Request): string | null {
  return request.headers.get("user-agent")?.slice(0, 400) ?? null;
}

/**
 * Proteção CSRF complementar: mutações por cookie exigem `Origin` conhecida.
 * Requisições sem `Origin` (curl, integrações) continuam exigindo sessão válida.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;

  const allowed = new Set<string>();
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    /* request.url inválida — segue apenas com APP_URL */
  }

  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      allowed.add(new URL(configured).origin);
    } catch {
      /* APP_URL inválida: ignora */
    }
  }

  if (!allowed.has(origin)) {
    throw new AppError("FORBIDDEN", "Origem não autorizada.");
  }
}
