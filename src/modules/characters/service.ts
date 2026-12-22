import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  characters,
  characterReferences,
  characterVariations,
  consistencyScores,
  assets,
  type Character,
  type NewCharacter,
  type CharacterReference,
  type CharacterVariation,
  type ConsistencyScore,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import { moderatePrompt } from "@/lib/moderation";

export interface CharacterWithRefs extends Character {
  references: (CharacterReference & { asset: typeof assets.$inferSelect | null })[];
  primaryReference?: CharacterReference & { asset: typeof assets.$inferSelect | null };
}

export interface CreateCharacterInput {
  name: string;
  type: Character["type"];
  description?: string | null;
  attributes?: Character["attributes"];
  consistencyRecipes?: Character["consistencyRecipes"];
}

export interface UpdateCharacterInput {
  name?: string;
  description?: string | null;
  attributes?: Character["attributes"];
  consistencyRecipes?: Character["consistencyRecipes"];
  status?: Character["status"];
}

/** Cria um novo personagem. */
export async function createCharacter(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  input: CreateCharacterInput,
): Promise<Character> {
  // Modera o nome e descrição
  const moderation = moderatePrompt(`${input.name} ${input.description ?? ""}`);
  if (!moderation.allowed) {
    throw new AppError("CONTENT_BLOCKED", `Conteúdo bloqueado: ${moderation.reason}`);
  }

  const characterId = newId();
  const characterData = {
    id: characterId,
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name.trim(),
    type: input.type,
    description: input.description?.trim() ?? null,
    attributes: input.attributes ?? {},
    consistencyRecipes: input.consistencyRecipes ?? {},
    status: "draft" as const,
  };

  await db.insert(characters).values(characterData);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica character:created
    entityType: "character",
    entityId: characterId,
    metadata: { name: input.name, type: input.type },
    ip: context.ip,
  });

  logger.info("character.created", { characterId, name: input.name, type: input.type });

  return characterData as Character;
}

/** Atualiza um personagem. */
export async function updateCharacter(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  characterId: string,
  input: UpdateCharacterInput,
): Promise<Character> {
  const existing = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, characterId), eq(characters.organizationId, context.organizationId)))
    .limit(1);

  if (existing.length === 0) {
    throw new AppError("NOT_FOUND", "Personagem não encontrado");
  }

  const current = existing[0]!;

  // Modera se houver mudança de nome/descrição
  if (input.name || input.description) {
    const moderation = moderatePrompt(`${input.name ?? current.name} ${input.description ?? current.description ?? ""}`);
    if (!moderation.allowed) {
      throw new AppError("CONTENT_BLOCKED", `Conteúdo bloqueado: ${moderation.reason}`);
    }
  }

  const updateData: Partial<typeof characters.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.name) updateData.name = input.name.trim();
  if (input.description !== undefined) updateData.description = input.description?.trim() ?? null;
  if (input.attributes) updateData.attributes = input.attributes;
  if (input.consistencyRecipes) updateData.consistencyRecipes = input.consistencyRecipes;
  if (input.status) updateData.status = input.status;

  const updated = await db
    .update(characters)
    .set(updateData)
    .where(and(eq(characters.id, characterId), eq(characters.organizationId, context.organizationId)))
    .returning();

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // character:updated
    entityType: "character",
    entityId: characterId,
    metadata: { changes: Object.keys(updateData) },
    ip: context.ip,
  });

  logger.info("character.updated", { characterId, changes: Object.keys(updateData) });

  return updated[0]!;
}

/** Obtém um personagem com suas referências. */
export async function getCharacter(
  db: Database,
  organizationId: string,
  characterId: string,
): Promise<CharacterWithRefs | null> {
  const char = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, characterId), eq(characters.organizationId, organizationId)))
    .limit(1);

  if (char.length === 0) return null;

  const refs = await db
    .select({
      reference: characterReferences,
      asset: assets,
    })
    .from(characterReferences)
    .leftJoin(assets, eq(assets.id, characterReferences.assetId))
    .where(and(eq(characterReferences.characterId, characterId), eq(characterReferences.isActive, true)))
    .orderBy(characterReferences.order);

  const primaryRef = refs.find((r) => r.reference.isPrimary);
  const character = char[0]!;

  return {
    ...character,
    references: refs.map((r) => ({ ...r.reference, asset: r.asset })),
    primaryReference: primaryRef ? { ...primaryRef.reference, asset: primaryRef.asset } : undefined,
  };
}

/** Lista personagens da organização. */
export async function listCharacters(
  db: Database,
  organizationId: string,
  options: { status?: Character["status"]; type?: Character["type"]; limit?: number; offset?: number } = {},
): Promise<{ characters: Character[]; total: number }> {
  const { status, type, limit = 20, offset = 0 } = options;

  const conditions = [eq(characters.organizationId, organizationId), isNull(characters.deletedAt)];
  if (status) conditions.push(eq(characters.status, status));
  if (type) conditions.push(eq(characters.type, type));

  const [chars, totalResult] = await Promise.all([
    db
      .select()
      .from(characters)
      .where(and(...conditions))
      .orderBy(desc(characters.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(characters)
      .where(and(...conditions)),
  ]);

  return { characters: chars, total: totalResult[0]?.count ?? 0 };
}

/** Exclui (soft delete) um personagem. */
export async function deleteCharacter(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  characterId: string,
): Promise<void> {
  const result = await db
    .update(characters)
    .set({ deletedAt: new Date(), status: "archived", updatedAt: new Date() })
    .where(and(eq(characters.id, characterId), eq(characters.organizationId, context.organizationId), isNull(characters.deletedAt)))
    .returning({ id: characters.id });

  if (result.length === 0) {
    throw new AppError("NOT_FOUND", "Personagem não encontrado");
  }

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // character:deleted
    entityType: "character",
    entityId: characterId,
    ip: context.ip,
  });

  logger.info("character.deleted", { characterId });
}

/** Adiciona uma referência ao personagem. */
export async function addCharacterReference(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  characterId: string,
  input: {
    assetId: string;
    type: CharacterReference["type"];
    isPrimary?: boolean;
    description?: string;
  },
): Promise<CharacterReference> {
  const char = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, characterId), eq(characters.organizationId, context.organizationId)))
    .limit(1);

  if (char.length === 0) {
    throw new AppError("NOT_FOUND", "Personagem não encontrado");
  }

  const asset = await db.select().from(assets).where(eq(assets.id, input.assetId)).limit(1);
  if (asset.length === 0) {
    throw new AppError("NOT_FOUND", "Asset não encontrado");
  }

  // Se for primária, remove a primária anterior
  if (input.isPrimary) {
    await db
      .update(characterReferences)
      .set({ isPrimary: false })
      .where(and(eq(characterReferences.characterId, characterId), eq(characterReferences.isPrimary, true)));
  }

  const refId = newId();
  const refData = {
    id: refId,
    characterId,
    assetId: input.assetId,
    type: input.type,
    isPrimary: input.isPrimary ?? false,
    description: input.description?.trim() ?? null,
    isActive: true,
    order: 0, // será atualizado
  };

  await db.insert(characterReferences).values(refData);

  // Reordena
  const refs = await db
    .select()
    .from(characterReferences)
    .where(eq(characterReferences.characterId, characterId))
    .orderBy(characterReferences.createdAt);

  for (let i = 0; i < refs.length; i++) {
    await db
      .update(characterReferences)
      .set({ order: i })
      .where(eq(characterReferences.id, refs[i]!.id));
  }

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // character:reference_added
    entityType: "character_reference",
    entityId: refId,
    metadata: { characterId, assetId: input.assetId, type: input.type, isPrimary: input.isPrimary },
    ip: context.ip,
  });

  return refData as CharacterReference;
}

/** Remove uma referência do personagem. */
export async function removeCharacterReference(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  characterId: string,
  referenceId: string,
): Promise<void> {
  const result = await db
    .update(characterReferences)
    .set({ isActive: false })
    .where(and(eq(characterReferences.id, referenceId), eq(characterReferences.characterId, characterId)))
    .returning({ id: characterReferences.id });

  if (result.length === 0) {
    throw new AppError("NOT_FOUND", "Referência não encontrada");
  }

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // character:reference_removed
    entityType: "character_reference",
    entityId: referenceId,
    ip: context.ip,
  });
}

/** Define uma referência como primária. */
export async function setPrimaryReference(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  characterId: string,
  referenceId: string,
): Promise<void> {
  await db
    .update(characterReferences)
    .set({ isPrimary: false })
    .where(and(eq(characterReferences.characterId, characterId), eq(characterReferences.isPrimary, true)));

  await db
    .update(characterReferences)
    .set({ isPrimary: true })
    .where(and(eq(characterReferences.id, referenceId), eq(characterReferences.characterId, characterId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // character:primary_changed
    entityType: "character_reference",
    entityId: referenceId,
    metadata: { characterId },
    ip: context.ip,
  });
}

/** Registra uma variação do personagem. */
export async function recordCharacterVariation(
  db: Database,
  context: { organizationId: string; userId: string; ip: string | null },
  input: {
    characterId: string;
    baseAssetId: string;
    variationAssetId: string;
    variationType: CharacterVariation["variationType"];
    prompt: string;
    negativePrompt?: string | null;
    parameters: Record<string, unknown>;
    modelId: string;
    provider: string;
    consistencyScore?: number;
    metadata?: Record<string, unknown>;
  },
): Promise<CharacterVariation> {
  const char = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, input.characterId), eq(characters.organizationId, context.organizationId)))
    .limit(1);

  if (char.length === 0) {
    throw new AppError("NOT_FOUND", "Personagem não encontrado");
  }

  const variationId = newId();
  const variationData = {
    id: variationId,
    characterId: input.characterId,
    baseAssetId: input.baseAssetId,
    variationAssetId: input.variationAssetId,
    variationType: input.variationType,
    prompt: input.prompt,
    negativePrompt: input.negativePrompt ?? null,
    parameters: input.parameters,
    modelId: input.modelId,
    provider: input.provider,
    consistencyScore: input.consistencyScore ?? null,
    metadata: input.metadata ?? {},
  };

  await db.insert(characterVariations).values(variationData);

  // Atualiza contador de uso do personagem
  await db
    .update(characters)
    .set({ usageCount: sql`${characters.usageCount} + 1`, lastUsedAt: new Date(), updatedAt: new Date() })
    .where(eq(characters.id, input.characterId));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.userLoggedIn, // character:variation_created
    entityType: "character_variation",
    entityId: variationId,
    metadata: { characterId: input.characterId, variationType: input.variationType, modelId: input.modelId, provider: input.provider },
    ip: context.ip,
  });

  logger.info("character.variation_recorded", { variationId, characterId: input.characterId });

  return variationData as CharacterVariation;
}

/** Obtém variações de um personagem. */
export async function getCharacterVariations(
  db: Database,
  organizationId: string,
  characterId: string,
  limit = 20,
  offset = 0,
): Promise<{ variations: CharacterVariation[]; total: number }> {
  const char = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, characterId), eq(characters.organizationId, organizationId)))
    .limit(1);

  if (char.length === 0) {
    throw new AppError("NOT_FOUND", "Personagem não encontrado");
  }

  const [variations, totalResult] = await Promise.all([
    db
      .select()
      .from(characterVariations)
      .where(eq(characterVariations.characterId, characterId))
      .orderBy(desc(characterVariations.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(characterVariations)
      .where(eq(characterVariations.characterId, characterId)),
  ]);

  return { variations, total: totalResult[0]?.count ?? 0 };
}

/** Calcula score de consistência entre asset gerado e referência. */
export async function calculateConsistencyScore(
  db: Database,
  input: {
    characterId: string;
    assetId: string;
    referenceAssetId?: string | null;
    method: ConsistencyScore["method"];
    overallScore: number;
    faceScore?: number;
    poseScore?: number;
    clothingScore?: number;
    styleScore?: number;
    details?: Record<string, unknown>;
  },
): Promise<ConsistencyScore> {
  const scoreId = newId();
  const scoreData = {
    id: scoreId,
    characterId: input.characterId,
    assetId: input.assetId,
    referenceAssetId: input.referenceAssetId ?? null,
    overallScore: input.overallScore,
    faceScore: input.faceScore ?? null,
    poseScore: input.poseScore ?? null,
    clothingScore: input.clothingScore ?? null,
    styleScore: input.styleScore ?? null,
    method: input.method,
    details: input.details ?? {},
  };

  await db.insert(consistencyScores).values(scoreData);

  return scoreData as ConsistencyScore;
}

/** Obtém scores de consistência de um personagem. */
export async function getConsistencyScores(
  db: Database,
  characterId: string,
  limit = 50,
  offset = 0,
): Promise<{ scores: ConsistencyScore[]; total: number }> {
  const [scores, totalResult] = await Promise.all([
    db
      .select()
      .from(consistencyScores)
      .where(eq(consistencyScores.characterId, characterId))
      .orderBy(desc(consistencyScores.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(consistencyScores)
      .where(eq(consistencyScores.characterId, characterId)),
  ]);

  return { scores, total: totalResult[0]?.count ?? 0 };
}

/** Obtém o "Identity Kit" do personagem para uso no Studio. */
export async function getCharacterIdentityKit(
  db: Database,
  organizationId: string,
  characterId: string,
): Promise<{
  character: Character;
  primaryReference: (CharacterReference & { asset: typeof assets.$inferSelect | null }) | null;
  allReferences: (CharacterReference & { asset: typeof assets.$inferSelect | null })[];
  consistencyRecipes: Character["consistencyRecipes"];
  attributes: Character["attributes"];
} | null> {
  const withRefs = await getCharacter(db, organizationId, characterId);
  if (!withRefs) return null;

  return {
    character: withRefs,
    primaryReference: withRefs.primaryReference ?? null,
    allReferences: withRefs.references,
    consistencyRecipes: withRefs.consistencyRecipes,
    attributes: withRefs.attributes,
  };
}