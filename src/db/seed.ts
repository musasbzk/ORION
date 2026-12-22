import { and, eq, isNull } from "drizzle-orm";
import { logger } from "../lib/logger";
import { newId } from "../lib/ids";
import {
  ALL_PERMISSIONS,
  PERMISSION_DESCRIPTIONS,
  ROLE_DEFINITIONS,
  ROLE_KEYS,
  type PermissionKey,
} from "../modules/org/permissions";
import { openDatabase, type Database, type OpenDatabaseOptions } from "./connection";
import { PHASE5_MODELS } from "../modules/ai/phase5-models";
import {
  permissions,
  rolePermissions,
  roles,
  plans,
  creditWallet,
  organizations,
  users,
  aiModels,
  providerCosts,
  characters,
  characterReferences,
  assets,
} from "./schema";

/**
 * Seed idempotente: permissões do catálogo, papéis de sistema e o vínculo
 * papel → permissões. Pode rodar quantas vezes for necessário.
 */
export async function seedDatabase(db: Database): Promise<{
  permissions: number;
  roles: number;
  rolePermissions: number;
}> {
  for (const key of ALL_PERMISSIONS) {
    await db
      .insert(permissions)
      .values({
        id: newId(),
        key,
        description: PERMISSION_DESCRIPTIONS[key as PermissionKey],
      })
      .onConflictDoNothing();
  }

  const permissionRows = await db.select().from(permissions);
  const permissionIdByKey = new Map(permissionRows.map((row) => [row.key, row.id]));

  const roleIdByKey = new Map<string, string>();

  for (const roleKey of ROLE_KEYS) {
    const existing = await db
      .select()
      .from(roles)
      .where(and(eq(roles.key, roleKey), isNull(roles.organizationId)))
      .limit(1);

    const found = existing[0];
    if (found) {
      roleIdByKey.set(roleKey, found.id);
      continue;
    }

    const id = newId();
    await db.insert(roles).values({
      id,
      organizationId: null,
      key: roleKey,
      name: ROLE_DEFINITIONS[roleKey].name,
      isSystem: true,
    });
    roleIdByKey.set(roleKey, id);
  }

  let links = 0;
  for (const roleKey of ROLE_KEYS) {
    const roleId = roleIdByKey.get(roleKey);
    if (!roleId) continue;

    const current = await db
      .select({ permissionId: rolePermissions.permissionId })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));
    const currentIds = new Set(current.map((row) => row.permissionId));

    for (const permissionKey of ROLE_DEFINITIONS[roleKey].permissions) {
      const permissionId = permissionIdByKey.get(permissionKey);
      if (!permissionId || currentIds.has(permissionId)) continue;

      await db.insert(rolePermissions).values({ roleId, permissionId }).onConflictDoNothing();
      links += 1;
    }
  }

  return {
    permissions: permissionRows.length,
    roles: roleIdByKey.size,
    rolePermissions: links,
  };
}

/** Seed dos planos de assinatura (idempotente). */
export async function seedPlans(db: Database): Promise<{ plans: number }> {
  const planData = [
    {
      key: "free",
      name: "Gratuito",
      description: "Para testar a plataforma",
      interval: "monthly" as const,
      priceCents: 0,
      currency: "BRL",
      creditsIncluded: 0,
      freeDailyLimit: 10,
      features: {
        generations: "limitadas",
        watermark: true,
        support: "comunidade",
      },
      sortOrder: 0,
    },
    {
      key: "starter",
      name: "Starter",
      description: "Para criadores individuais",
      interval: "monthly" as const,
      priceCents: 4900, // R$ 49,00
      currency: "BRL",
      creditsIncluded: 500,
      freeDailyLimit: null,
      features: {
        generations: "ilimitadas",
        watermark: false,
        support: "e-mail",
        priority_queue: false,
      },
      sortOrder: 1,
    },
    {
      key: "pro",
      name: "Pro",
      description: "Para profissionais e pequenas equipes",
      interval: "monthly" as const,
      priceCents: 14900, // R$ 149,00
      currency: "BRL",
      creditsIncluded: 2000,
      freeDailyLimit: null,
      features: {
        generations: "ilimitadas",
        watermark: false,
        support: "prioritário",
        priority_queue: true,
        api_access: true,
      },
      sortOrder: 2,
    },
    {
      key: "studio",
      name: "Studio",
      description: "Para estúdios e agências",
      interval: "monthly" as const,
      priceCents: 49900, // R$ 499,00
      currency: "BRL",
      creditsIncluded: 10000,
      freeDailyLimit: null,
      features: {
        generations: "ilimitadas",
        watermark: false,
        support: "dedicado",
        priority_queue: true,
        api_access: true,
        sso: true,
        custom_models: true,
      },
      sortOrder: 3,
    },
  ];

  let count = 0;
  for (const plan of planData) {
    const existing = await db.select().from(plans).where(eq(plans.key, plan.key)).limit(1);
    if (existing.length > 0) continue;

    await db.insert(plans).values({
      id: newId(),
      ...plan,
    });
    count += 1;
  }

  return { plans: count };
}

/** Garante que toda organização tenha uma wallet de créditos. */
export async function ensureCreditWallets(db: Database): Promise<void> {
  const orgs = await db.select({ id: organizations.id }).from(organizations);
  for (const org of orgs) {
    await db
      .insert(creditWallet)
      .values({
        organizationId: org.id,
        balance: 0,
        freeDailyLimit: 10,
        freeDailyUsed: 0,
        freeDailyResetAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      })
      .onConflictDoNothing();
  }
}

export async function runSeed(options: OpenDatabaseOptions) {
  const handle = await openDatabase(options);
  try {
    const result = await seedAll(handle.db);
    logger.info("seed.done", result);
    return result;
  } finally {
    await handle.close();
  }
}

/**
 * Seed completo e idempotente: permissões, planos, modelos, custos,
 * personagens de exemplo e wallets. Usado pelo CLI e pelos testes.
 */
export async function seedAll(db: Database) {
  const permissionsResult = await seedDatabase(db);
  const plansResult = await seedPlans(db);
  const modelsResult = await seedAIModels(db);
  const costsResult = await seedProviderCosts(db);
  const charactersResult = await seedCharacters(db);
  await ensureCreditWallets(db);
  return { ...permissionsResult, ...plansResult, ...modelsResult, ...costsResult, ...charactersResult };
}

/** Seed de modelos de IA (idempotente). */
export async function seedAIModels(db: Database): Promise<{ models: number }> {
  const models = [
    // Imagem - FAL (agregador)
    {
      provider: "fal",
      modelId: "fal-ai/flux-pro",
      name: "FLUX Pro",
      type: "image_generate" as const,
      capabilities: ["text-to-image", "image-to-image"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "Prompt de geração" },
          image_url: { type: "string", format: "uri", description: "Imagem de referência (opcional)" },
          strength: { type: "number", minimum: 0, maximum: 1, description: "Força da referência (0-1)" },
          aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4"] },
          num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
          enable_safety_checker: { type: "boolean", default: true },
        },
        required: ["prompt"],
      },
      maxResolution: "1024x1024",
      supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"],
    },
    {
      provider: "fal",
      modelId: "fal-ai/flux-pro/v1.1-ultra",
      name: "FLUX Pro Ultra",
      type: "image_generate" as const,
      capabilities: ["text-to-image", "image-to-image"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          image_url: { type: "string", format: "uri" },
          strength: { type: "number", minimum: 0, maximum: 1 },
          aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9"] },
          num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
        },
        required: ["prompt"],
      },
      maxResolution: "2048x2048",
      supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9"],
    },
    {
      provider: "fal",
      modelId: "fal-ai/flux-lora",
      name: "FLUX LoRA (Personagens)",
      type: "image_generate" as const,
      capabilities: ["text-to-image", "character-consistency"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          lora_url: { type: "string", format: "uri", description: "URL do LoRA treinado" },
          lora_scale: { type: "number", minimum: 0, maximum: 2, default: 1 },
          aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4"] },
          num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
        },
        required: ["prompt", "lora_url"],
      },
      maxResolution: "1024x1024",
      supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"],
    },
    // Imagem - Google
    {
      provider: "google",
      modelId: "imagen-3",
      name: "Imagen 3",
      type: "image_generate" as const,
      capabilities: ["text-to-image"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          negative_prompt: { type: "string" },
          aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4"] },
          sample_count: { type: "integer", minimum: 1, maximum: 4, default: 1 },
        },
        required: ["prompt"],
      },
      maxResolution: "1024x1024",
      supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"],
    },
    // Vídeo - FAL (Kling/Veo via agregador)
    {
      provider: "fal",
      modelId: "fal-ai/kling-video/v1.6/pro",
      name: "Kling 1.6 Pro",
      type: "video_generate" as const,
      capabilities: ["image-to-video"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          image_url: { type: "string", format: "uri" },
          duration: { type: "string", enum: ["5", "10"] },
          aspect_ratio: { type: "string", enum: ["16:9", "9:16", "1:1"] },
          cfg_scale: { type: "number", minimum: 0, maximum: 10, default: 0.5 },
        },
        required: ["prompt", "image_url"],
      },
      maxResolution: "1280x720",
      maxDurationSeconds: 10,
      supportedAspectRatios: ["16:9", "9:16", "1:1"],
    },
    {
      provider: "fal",
      modelId: "fal-ai/veo2",
      name: "Veo 2 (Google)",
      type: "video_generate" as const,
      capabilities: ["image-to-video", "text-to-video"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          image_url: { type: "string", format: "uri" },
          duration: { type: "integer", minimum: 5, maximum: 8, default: 8 },
          aspect_ratio: { type: "string", enum: ["16:9", "9:16"] },
        },
        required: ["prompt"],
      },
      maxResolution: "1920x1080",
      maxDurationSeconds: 8,
      supportedAspectRatios: ["16:9", "9:16"],
    },
    // Upscale
    {
      provider: "fal",
      modelId: "fal-ai/upscaler",
      name: "ESRGAN Upscaler",
      type: "image_upscale" as const,
      capabilities: ["upscale"],
      inputSchema: {
        type: "object",
        properties: {
          image_url: { type: "string", format: "uri" },
          scale: { type: "integer", enum: [2, 4], default: 4 },
        },
        required: ["image_url"],
      },
      maxResolution: "4096x4096",
      supportedAspectRatios: [],
    },
  ];

  // Fase 5 — ferramentas avançadas (catálogo único em modules/ai/phase5-models.ts)
  const phase5Models = PHASE5_MODELS.map((entry) => ({
    provider: entry.spec.provider,
    modelId: entry.spec.modelId,
    name: entry.spec.name,
    type: entry.spec.type as (typeof aiModels.$inferInsert)["type"],
    capabilities: entry.spec.capabilities,
    inputSchema: entry.spec.inputSchema,
    maxResolution: entry.spec.maxResolution ?? null,
    maxDurationSeconds: entry.spec.maxDurationSeconds ?? null,
    supportedAspectRatios: entry.spec.supportedAspectRatios ?? [],
    verificationNote: entry.verificationNote,
  }));

  const allModels = [
    ...models.map((model) => ({ ...model, verificationNote: null as string | null })),
    ...phase5Models,
  ];

  let count = 0;
  for (const model of allModels) {
    const existing = await db
      .select()
      .from(aiModels)
      .where(and(eq(aiModels.provider, model.provider), eq(aiModels.modelId, model.modelId)))
      .limit(1);
    if (existing.length > 0) continue;

    await db.insert(aiModels).values({
      id: newId(),
      ...model,
    });
    count += 1;
  }

  return { models: count };
}

/** Seed de custos dos provedores (idempotente). */
export async function seedProviderCosts(db: Database): Promise<{ costs: number }> {
  const costs = [
    // FAL - FLUX Pro
    { provider: "fal", modelId: "fal-ai/flux-pro", operation: "generate", unit: "per_image", costCredits: 5, costUsd: 5, currency: "USD" },
    { provider: "fal", modelId: "fal-ai/flux-pro", operation: "edit", unit: "per_image", costCredits: 8, costUsd: 8, currency: "USD" },
    // FAL - FLUX Pro Ultra
    { provider: "fal", modelId: "fal-ai/flux-pro/v1.1-ultra", operation: "generate", unit: "per_image", costCredits: 12, costUsd: 12, currency: "USD" },
    { provider: "fal", modelId: "fal-ai/flux-pro/v1.1-ultra", operation: "edit", unit: "per_image", costCredits: 15, costUsd: 15, currency: "USD" },
    // FAL - FLUX LoRA
    { provider: "fal", modelId: "fal-ai/flux-lora", operation: "generate", unit: "per_image", costCredits: 10, costUsd: 10, currency: "USD" },
    // Google - Imagen 3
    { provider: "google", modelId: "imagen-3", operation: "generate", unit: "per_image", costCredits: 8, costUsd: 8, currency: "USD" },
    // FAL - Kling Video
    { provider: "fal", modelId: "fal-ai/kling-video/v1.6/pro", operation: "video_generate", unit: "per_second", costCredits: 15, costUsd: 15, currency: "USD" },
    // FAL - Veo 2
    { provider: "fal", modelId: "fal-ai/veo2", operation: "video_generate", unit: "per_second", costCredits: 20, costUsd: 20, currency: "USD" },
    // FAL - Upscale
    { provider: "fal", modelId: "fal-ai/upscaler", operation: "upscale", unit: "per_image", costCredits: 3, costUsd: 3, currency: "USD" },
    // Fase 5 — custos declarados no catálogo único
    ...PHASE5_MODELS.flatMap((entry) =>
      entry.costs.map((cost) => ({
        provider: cost.provider,
        modelId: cost.modelId,
        operation: cost.operation,
        unit: cost.unit,
        costCredits: cost.costCredits,
        currency: "USD",
      })),
    ),
  ];

  let count = 0;
  for (const cost of costs) {
    const existing = await db
      .select()
      .from(providerCosts)
      .where(and(eq(providerCosts.provider, cost.provider), eq(providerCosts.modelId, cost.modelId), eq(providerCosts.operation, cost.operation)))
      .limit(1);
    if (existing.length > 0) continue;

    await db.insert(providerCosts).values({
      id: newId(),
      ...cost,
      validFrom: new Date(),
      isActive: true,
    });
    count += 1;
  }

  return { costs: count };
}

/** Seed de personagens de exemplo (idempotente). */
export async function seedCharacters(db: Database): Promise<{ characters: number }> {
  // Busca uma organização e usuário existentes para associar
  const org = await db.select({ id: organizations.id }).from(organizations).limit(1);
  const user = await db.select({ id: users.id }).from(users).limit(1);

  if (org.length === 0 || user.length === 0) {
    logger.warn("seed.characters_skipped", { reason: "No org or user found" });
    return { characters: 0 };
  }

  const orgId = org[0]!.id;
  const userId = user[0]!.id;

  const sampleCharacters = [
    {
      name: "Luna",
      type: "person" as const,
      description: "Jovem artista digital com cabelo azul e olhos verdes",
      status: "active" as const,
      attributes: {
        age: "24",
        gender: "female",
        ethnicity: "latina",
        hairColor: "azul pastel",
        hairStyle: "corte bob com franja",
        eyeColor: "verde esmeralda",
        skinTone: "clara",
        bodyType: "magra",
        height: "1.65m",
        distinguishingFeatures: ["sardas no nariz", "tattoo pequena no pulso"],
        clothingStyle: "streetwear artístico",
        defaultOutfit: "jaqueta jeans oversized, camiseta preta, calça cargo",
      },
      consistencyRecipes: {
        "fal-ai/flux-pro": {
          modelId: "fal-ai/flux-pro",
          positivePrompt: "young woman, blue pastel bob haircut with bangs, emerald green eyes, fair skin with freckles on nose, artistic streetwear, denim oversized jacket, black tee, cargo pants, confident smile, soft natural lighting, high quality portrait",
          negativePrompt: "blurry, low quality, distorted features, bad anatomy, extra limbs, watermark, text, signature, ugly, deformed",
          parameters: { aspect_ratio: "1:1", num_images: 1 },
          strength: 0.8,
        },
        "fal-ai/flux-lora": {
          modelId: "fal-ai/flux-lora",
          positivePrompt: "character portrait, consistent facial features, blue hair, green eyes, freckles",
          negativePrompt: "inconsistent features, different person, blurry, low quality",
          parameters: { aspect_ratio: "1:1", num_images: 1 },
          loraUrl: "https://example.com/luna-lora.safetensors",
          loraScale: 1.0,
        },
      },
    },
    {
      name: "Orion",
      type: "person" as const,
      description: "Explorador espacial futurista com armadura modular",
      status: "active" as const,
      attributes: {
        age: "32",
        gender: "male",
        ethnicity: "indeterminado",
        hairColor: "prata",
        hairStyle: "curto militar",
        eyeColor: "âmbar",
        skinTone: "bronzeada",
        bodyType: "atlético",
        height: "1.88m",
        distinguishingFeatures: ["cicatriz no rosto", "implante cibernético no olho esquerdo"],
        clothingStyle: "techwear futurista",
        defaultOutfit: "armadura modular branca e azul, capa tática, botas de gravidade",
      },
      consistencyRecipes: {
        "fal-ai/flux-pro": {
          modelId: "fal-ai/flux-pro",
          positivePrompt: "futuristic space explorer, silver short hair, amber eyes, cybernetic eye implant, facial scar, tanned athletic build, modular white and blue armor, tactical cape, gravity boots, sci-fi environment, cinematic lighting, highly detailed",
          negativePrompt: "blurry, low quality, distorted, bad anatomy, extra limbs, watermark, cartoon, anime, low resolution",
          parameters: { aspect_ratio: "16:9", num_images: 1 },
          strength: 0.85,
        },
      },
    },
    {
      name: "Estilo Cyberpunk Neon",
      type: "style" as const,
      description: "Estilo visual cyberpunk com cores neon, chuva, reflexos",
      status: "active" as const,
      attributes: {
        colorPalette: ["cyan", "magenta", "amarelo neon", "preto", "branco"],
        lighting: "neon signs, volumetric fog, rain reflections, volumetric lighting",
        atmosphere: "chuva constante, névoa, cidade vertical, hologramas",
        composition: "low angle, wide shot, leading lines, rule of thirds",
      },
      consistencyRecipes: {
        "fal-ai/flux-pro": {
          modelId: "fal-ai/flux-pro",
          positivePrompt: "cyberpunk aesthetic, neon cyan magenta yellow lighting, rain-slick streets, volumetric fog, holographic advertisements, towering megastructures, reflective surfaces, volumetric lighting, cinematic composition, low angle, highly detailed, 8k",
          negativePrompt: "bright daylight, pastel colors, cartoon, anime, blurry, low quality, distorted, watermark, text",
          parameters: { aspect_ratio: "16:9", num_images: 1 },
        },
      },
    },
  ];

  let count = 0;
  for (const charData of sampleCharacters) {
    const existing = await db
      .select()
      .from(characters)
      .where(and(eq(characters.name, charData.name), eq(characters.organizationId, orgId)))
      .limit(1);

    if (existing.length > 0) continue;

    const charId = newId();
    await db.insert(characters).values({
      id: charId,
      organizationId: orgId,
      userId,
      ...charData,
    });
    count += 1;
  }

  return { characters: count };
}

const isDirectRun = process.argv[1]?.endsWith("src/db/seed.ts");

if (isDirectRun) {
  const url = process.env.DATABASE_URL?.trim() || null;
  const dataDir = url ? null : (process.env.PGLITE_DATA_DIR ?? ".data/pglite");

  runSeed({ url, dataDir }).catch((error: unknown) => {
    logger.error("seed.failed", { error: error instanceof Error ? error.message : String(error) });
    process.exitCode = 1;
  });
}
