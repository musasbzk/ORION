/** Cliente HTTP das rotas internas. Nenhuma regra de negócio mora aqui. */

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: { fields?: Record<string, string[]> };
  };
}

export class ClientApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fields: Record<string, string[]>;

  constructor(status: number, payload: ApiErrorPayload | null) {
    super(payload?.error.message ?? "Não foi possível concluir a solicitação.");
    this.name = "ClientApiError";
    this.status = status;
    this.code = payload?.error.code ?? "UNKNOWN";
    this.fields = payload?.error.details?.fields ?? {};
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    credentials: "same-origin",
    cache: "no-store",
  });

  return readApiResponse<T>(response);
}

/**
 * Envia `FormData` (uploads). Não define Content-Type: o navegador precisa
 * gerar o boundary do multipart.
 */
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    body: formData,
    credentials: "same-origin",
    cache: "no-store",
  });

  return readApiResponse<T>(response);
}

async function readApiResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    /* resposta sem corpo */
  }

  if (!response.ok) {
    throw new ClientApiError(response.status, (payload as ApiErrorPayload) ?? null);
  }

  return payload as T;
}

export function fieldError(
  error: unknown,
  field: string,
): string | undefined {
  if (error instanceof ClientApiError) {
    return error.fields[field]?.[0];
  }
  return undefined;
}

export async function estimateTaskCost(
  provider: string,
  model: string,
  operation: string,
  inputParams: Record<string, unknown>,
): Promise<{ estimatedCredits: number }> {
  const response = await apiRequest<{ estimatedCredits: number }>("/api/ai/estimate", {
    method: "POST",
    body: JSON.stringify({ provider, model, operation, inputParams }),
  });
  return response;
}
