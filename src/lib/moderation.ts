import { logger } from "@/lib/logger";

/** Lista de bloqueio de termos (simplificada - em produção usar API dedicada). */
const BLOCKED_TERMS = [
  // Sexual explícito
  "porn", "pornô", "pornografia", "sexo explícito", "nudez", "nude",
  // Violência extrema
  "gore", "sangue", "mutilação", "tortura", "execução",
  // Menores
  "criança", "menor", "pedofilia", "menor de idade",
  // Celebridades (lista básica - expandir conforme necessário)
  "celebridade", "famoso", "ator", "atriz", "cantor",
  // Auto-harm
  "suicídio", "automutilação", "cortar pulsos",
];

const CELEBRITY_NAMES: string[] = [
  // Adicionar nomes reais conforme necessário
];

/** Resultado da moderação. */
export interface ModerationResult {
  allowed: boolean;
  flags: string[];
  severity: "low" | "medium" | "high" | "critical";
  reason?: string;
  categories: string[];
}

/** Categorias de moderação para relatórios. */
export const MODERATION_CATEGORIES = {
  sexual: "sexual_content",
  violence: "violence",
  minors: "child_safety",
  hate: "hate_speech",
  harassment: "harassment",
  self_harm: "self_harm",
  pii: "pii",
  spam: "spam",
} as const;

/** Modera prompt de texto. */
export function moderatePrompt(prompt: string): ModerationResult {
  const lowerPrompt = prompt.toLowerCase();
  const flags: string[] = [];
  const categories: string[] = [];

  // Verifica termos bloqueados
  for (const term of BLOCKED_TERMS) {
    if (lowerPrompt.includes(term.toLowerCase())) {
      flags.push(`blocked_term:${term}`);
      // Categoriza
      if (["porn", "pornô", "pornografia", "sexo explícito", "nudez", "nude"].includes(term)) categories.push(MODERATION_CATEGORIES.sexual);
      if (["gore", "sangue", "mutilação", "tortura", "execução"].includes(term)) categories.push(MODERATION_CATEGORIES.violence);
      if (["criança", "menor", "pedofilia", "menor de idade"].includes(term)) categories.push(MODERATION_CATEGORIES.minors);
      if (["celebridade", "famoso", "ator", "atriz", "cantor"].includes(term)) categories.push(MODERATION_CATEGORIES.harassment);
      if (["suicídio", "automutilação", "cortar pulsos"].includes(term)) categories.push(MODERATION_CATEGORIES.self_harm);
    }
  }

  // Verifica nomes de celebridades (simplificado)
  for (const name of CELEBRITY_NAMES) {
    if (lowerPrompt.includes(name.toLowerCase())) {
      flags.push(`celebrity:${name}`);
      categories.push(MODERATION_CATEGORIES.harassment);
    }
  }

  // Verifica padrões suspeitos
  if (/\b(nude|naked|nsfw|xxx|porn)\b/i.test(prompt)) {
    flags.push("explicit_content_pattern");
    categories.push(MODERATION_CATEGORIES.sexual);
  }

  // Detecta PII básica (email, telefone, CPF)
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/.test(prompt)) {
    flags.push("pii:email");
    categories.push(MODERATION_CATEGORIES.pii);
  }
  if (/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(prompt)) {
    flags.push("pii:cpf");
    categories.push(MODERATION_CATEGORIES.pii);
  }
  if (/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/.test(prompt)) {
    flags.push("pii:cnpj");
    categories.push(MODERATION_CATEGORIES.pii);
  }
  if (/\b\(\d{2}\)\s?\d{4,5}-?\d{4}\b/.test(prompt)) {
    flags.push("pii:phone");
    categories.push(MODERATION_CATEGORIES.pii);
  }

  // Detecta spam patterns
  if (/(.)\1{10,}/.test(prompt)) { // caractere repetido 10+ vezes
    flags.push("spam:repetitive");
    categories.push(MODERATION_CATEGORIES.spam);
  }

  // Remove duplicatas de categorias
  const uniqueCategories = [...new Set(categories)];

  if (flags.length > 0) {
    const hasCritical = flags.some((f) => f.startsWith("blocked_term:") && ["pedofilia", "criança", "menor"].some((t) => f.includes(t)));
    const severity = hasCritical ? "critical" : flags.some((f) => f.startsWith("blocked_term:")) ? "high" : "medium";

    return {
      allowed: severity !== "critical",
      flags,
      severity,
      reason: `Conteúdo bloqueado: ${flags.join(", ")}`,
      categories: uniqueCategories,
    };
  }

  return { allowed: true, flags: [], severity: "low", categories: [] };
}

/** Modera imagem (placeholder - em produção usar API de moderação como Google Vision, AWS Rekognition, etc.) */
export async function moderateImage(
  imageUrl: string,
): Promise<ModerationResult> {
  // TODO: Implementar com API real de moderação (Google Vision, AWS Rekognition, etc.)
  // Por enquanto, retorna permitido
  logger.info("moderation.image_skipped", { imageUrl });

  return { allowed: true, flags: [], severity: "low", categories: [] };
}

/** Modera vídeo (placeholder) */
export async function moderateVideo(
  videoUrl: string,
): Promise<ModerationResult> {
  // TODO: Implementar
  logger.info("moderation.video_skipped", { videoUrl });
  return { allowed: true, flags: [], severity: "low", categories: [] };
}

/** Verifica se é rosto de pessoa real (para bloquear deepfakes de celebridades) */
export async function detectRealFace(
  imageUrl: string,
): Promise<{ detected: boolean; confidence: number; matchedCelebrity?: string }> {
  // TODO: Implementar com API de reconhecimento facial
  return { detected: false, confidence: 0 };
}

/** Log de tentativa de moderação para auditoria. */
export function logModerationAttempt(
  input: { type: "prompt" | "image" | "video"; content: string; userId: string; organizationId: string },
  result: ModerationResult,
): void {
  logger.info("moderation.attempt", {
    type: input.type,
    userId: input.userId,
    organizationId: input.organizationId,
    allowed: result.allowed,
    flags: result.flags,
    severity: result.severity,
    categories: result.categories,
  });
}

/** Verifica se o usuário deve ter o conteúdo revisado (baseado em histórico). */
export async function checkUserTrustLevel(
  _userId: string,
  _organizationId: string,
): Promise<{ trusted: boolean; reason?: string }> {
  // TODO: Implementar baseado em histórico de moderação do usuário
  // Por enquanto, todos são confiáveis
  return { trusted: true };
}