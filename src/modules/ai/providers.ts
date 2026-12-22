/**
 * Camada de abstração de provedores de IA (Fase 3).
 * Segue o contrato definido em docs/INTEGRACOES_IA.md §3.
 */

export type Capability =
  | "text-to-image"
  | "image-to-image"
  | "character-consistency"
  | "image-to-video"
  | "text-to-video"
  | "upscale"
  | "tts"
  | "clone"
  | "lipsync"
  | "motion-transfer";

export interface AIModelSpec {
  provider: string;
  modelId: string;
  name: string;
  type: string;
  capabilities: Capability[];
  inputSchema: Record<string, unknown>; // JSON Schema
  maxResolution?: string;
  maxDurationSeconds?: number;
  supportedAspectRatios?: string[];
}

export interface ProviderCostSpec {
  provider: string;
  modelId: string;
  operation: string;
  unit: "per_image" | "per_second" | "per_megapixel" | "per_character" | "per_run";
  costCredits: number;
  costUsd?: number;
}

export interface TaskInput {
  prompt?: string;
  negativePrompt?: string;
  imageUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
  audioUrl?: string;
  maskUrl?: string;
  text?: string;
  voice?: string;
  language?: string;
  speed?: number;
  keepOriginalSound?: boolean;
  loraUrl?: string;
  loraScale?: number;
  aspectRatio?: string;
  numImages?: number;
  duration?: number | string;
  cfgScale?: number;
  strength?: number;
  scale?: number;
  upscaleFactor?: number;
  width?: number;
  height?: number;
  seed?: number;
  [key: string]: unknown;
}

export interface TaskHandle {
  externalId: string;
  pollAfterMs: number;
  statusUrl?: string;
  /** APIs síncronas devolvem o resultado junto com a submissão. */
  immediateResult?: TaskResult;
}

export interface TaskResult {
  assets: Array<{
    url: string;
    mimeType: string;
    width?: number;
    height?: number;
    durationSeconds?: number;
    fileSizeBytes?: number;
    metadata?: Record<string, unknown>;
  }>;
  creditsUsed?: number;
  providerMetadata?: Record<string, unknown>;
}

export interface ProviderError {
  code: "RATE_LIMIT" | "CONTENT_BLOCKED" | "INVALID_INPUT" | "PROVIDER_DOWN" | "TIMEOUT" | "QUOTA" | "UNKNOWN";
  message: string;
  retryAfterMs?: number;
  providerError?: unknown;
}

export interface AIProvider {
  readonly name: string;
  readonly capabilities: Capability[];
  readonly supportedModels: AIModelSpec[];

  /** Valida e normaliza entrada para o formato do provedor. */
  validateInput(modelId: string, input: TaskInput): { valid: boolean; normalized: TaskInput; errors?: string[] };

  /** Envia a tarefa ao provedor. Retorna handle para polling/webhook. */
  submit(modelId: string, input: TaskInput): Promise<TaskHandle>;

  /** Faz polling do resultado (para provedores sem webhook). */
  poll(handle: TaskHandle): Promise<{ status: "running" | "succeeded" | "failed"; result?: TaskResult; error?: ProviderError }>;

  /** Processa callback de webhook (para provedores com webhook). */
  parseWebhook?(payload: Record<string, unknown>, signature?: string): { handle: TaskHandle; status: "succeeded" | "failed"; result?: TaskResult; error?: ProviderError };

  /** Verifica assinatura de webhook (para provedores com webhook assinado). */
  verifyWebhookSignature?(payload: string | Buffer, signature: string): boolean;

  /** Estimativa de custo em créditos antes de executar. */
  estimateCost(modelId: string, input: TaskInput): number;

  /** Health check do provedor. */
  health(): Promise<"ok" | "degraded" | "down">;
}

/** Registry de provedores - singleton global. */
class ProviderRegistry {
  private providers = new Map<string, AIProvider>();

  register(provider: AIProvider) {
    this.providers.set(provider.name, provider);
  }

  get(name: string): AIProvider | undefined {
    return this.providers.get(name);
  }

  getByCapability(capability: Capability): AIProvider[] {
    return Array.from(this.providers.values()).filter((p) => p.capabilities.includes(capability));
  }

  getModel(providerName: string, modelId: string): AIModelSpec | undefined {
    const provider = this.providers.get(providerName);
    return provider?.supportedModels.find((m) => m.modelId === modelId);
  }

  listAll(): AIProvider[] {
    return Array.from(this.providers.values());
  }
}

export const providerRegistry = new ProviderRegistry();

/** Função helper para registrar provedores no bootstrap da aplicação. */
export function registerProvider(provider: AIProvider) {
  providerRegistry.register(provider);
}

/** Helper para obter custo estimado de um modelo. */
export function getEstimatedCost(providerName: string, modelId: string, input: TaskInput): number {
  const provider = providerRegistry.get(providerName);
  if (!provider) return 0;
  return provider.estimateCost(modelId, input);
}
