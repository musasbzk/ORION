import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  products,
  campaigns,
  adTemplates,
  minedProducts,
  commercialAssets,
  assets,
  characters,
  workflows,
  type Product,
  type NewProduct,
  type Campaign,
  type NewCampaign,
  type AdTemplate,
  type NewAdTemplate,
  type MinedProduct,
  type NewMinedProduct,
  type CommercialAsset,
  type NewCommercialAsset,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";

/* ------------------------------------------------------------------ */
/* Contextos                                                          */
/* ------------------------------------------------------------------ */

export interface CommerceContext {
  organizationId: string;
  userId: string;
  ip?: string | null;
}

/* ------------------------------------------------------------------ */
/* Produtos                                                            */
/* ------------------------------------------------------------------ */

export interface CreateProductInput {
  name: string;
  description?: string | null;
  sku?: string | null;
  priceCents?: number | null;
  currency?: string;
  characterId?: string | null;
  imageAssetIds?: string[];
  videoAssetIds?: string[];
  externalUrl?: string | null;
  metadata?: Record<string, unknown>;
}

export interface UpdateProductInput extends Partial<CreateProductInput> {
  status?: Product["status"];
}

export async function createProduct(
  db: Database,
  context: CommerceContext,
  input: CreateProductInput,
): Promise<Product> {
  const product: NewProduct = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name,
    description: input.description ?? null,
    sku: input.sku ?? null,
    priceCents: input.priceCents ?? null,
    currency: input.currency ?? "BRL",
    status: "draft",
    characterId: input.characterId ?? null,
    imageAssetIds: input.imageAssetIds ?? [],
    videoAssetIds: input.videoAssetIds ?? [],
    externalUrl: input.externalUrl ?? null,
    metadata: input.metadata ?? {},
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(products).values(product);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.productCreated,
    entityType: "product",
    entityId: product.id,
    metadata: { name: input.name, sku: input.sku },
    ip: context.ip ?? null,
  });

  logger.info("product.created", { productId: product.id, organizationId: context.organizationId });

  return product as Product;
}

export async function listProducts(
  db: Database,
  organizationId: string,
  options: { status?: Product["status"]; characterId?: string; limit?: number; offset?: number } = {},
): Promise<{ products: Product[]; total: number }> {
  const { status, characterId, limit = 20, offset = 0 } = options;

  const conditions = [eq(products.organizationId, organizationId), isNull(products.deletedAt)];
  if (status) conditions.push(eq(products.status, status));
  if (characterId) conditions.push(eq(products.characterId, characterId));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(products)
      .where(and(...conditions))
      .orderBy(desc(products.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(and(...conditions)),
  ]);

  return { products: rows as Product[], total: totalResult[0]?.count ?? 0 };
}

export async function getProduct(
  db: Database,
  organizationId: string,
  productId: string,
): Promise<Product> {
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.organizationId, organizationId), isNull(products.deletedAt)))
    .limit(1);

  const product = rows[0];
  if (!product) throw new AppError("NOT_FOUND", "Produto não encontrado");
  return product as Product;
}

export async function updateProduct(
  db: Database,
  context: CommerceContext,
  productId: string,
  input: UpdateProductInput,
): Promise<Product> {
  const current = await getProduct(db, context.organizationId, productId);
  if (!current) throw new AppError("NOT_FOUND", "Produto não encontrado");

  await db
    .update(products)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(products.id, productId), eq(products.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.productUpdated,
    entityType: "product",
    entityId: productId,
    metadata: { changes: Object.keys(input) },
    ip: context.ip ?? null,
  });

  return getProduct(db, context.organizationId, productId)!;
}

export async function deleteProduct(
  db: Database,
  context: CommerceContext,
  productId: string,
): Promise<void> {
  await getProduct(db, context.organizationId, productId);

  await db
    .update(products)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(products.id, productId), eq(products.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.productDeleted,
    entityType: "product",
    entityId: productId,
    metadata: {},
    ip: context.ip ?? null,
  });
}

export async function publishProduct(
  db: Database,
  context: CommerceContext,
  productId: string,
): Promise<Product> {
  return updateProduct(db, context, productId, { status: "active" });
}

/* ------------------------------------------------------------------ */
/* Campanhas                                                           */
/* ------------------------------------------------------------------ */

export interface CreateCampaignInput {
  name: string;
  description?: string | null;
  productIds?: string[];
  workflowId?: string | null;
  budgetCents?: number | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  targets?: Record<string, unknown>;
}

export interface UpdateCampaignInput extends Partial<CreateCampaignInput> {
  status?: Campaign["status"];
  results?: Record<string, unknown>;
}

export async function createCampaign(
  db: Database,
  context: CommerceContext,
  input: CreateCampaignInput,
): Promise<Campaign> {
  const campaign: NewCampaign = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name,
    description: input.description ?? null,
    status: "draft",
    productIds: input.productIds ?? [],
    workflowId: input.workflowId ?? null,
    budgetCents: input.budgetCents ?? null,
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
    targets: input.targets ?? {},
    results: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(campaigns).values(campaign);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.campaignCreated,
    entityType: "campaign",
    entityId: campaign.id,
    metadata: { name: input.name, productCount: input.productIds?.length ?? 0 },
    ip: context.ip ?? null,
  });

  return campaign as Campaign;
}

export async function listCampaigns(
  db: Database,
  organizationId: string,
  options: { status?: Campaign["status"]; limit?: number; offset?: number } = {},
): Promise<{ campaigns: Campaign[]; total: number }> {
  const { status, limit = 20, offset = 0 } = options;

  const conditions = [eq(campaigns.organizationId, organizationId), isNull(campaigns.deletedAt)];
  if (status) conditions.push(eq(campaigns.status, status));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(campaigns)
      .where(and(...conditions))
      .orderBy(desc(campaigns.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(campaigns)
      .where(and(...conditions)),
  ]);

  return { campaigns: rows as Campaign[], total: totalResult[0]?.count ?? 0 };
}

export async function getCampaign(
  db: Database,
  organizationId: string,
  campaignId: string,
): Promise<Campaign> {
  const rows = await db
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.organizationId, organizationId), isNull(campaigns.deletedAt)))
    .limit(1);

  const campaign = rows[0];
  if (!campaign) throw new AppError("NOT_FOUND", "Campanha não encontrada");
  return campaign as Campaign;
}

export async function updateCampaign(
  db: Database,
  context: CommerceContext,
  campaignId: string,
  input: UpdateCampaignInput,
): Promise<Campaign> {
  const current = await getCampaign(db, context.organizationId, campaignId);
  if (!current) throw new AppError("NOT_FOUND", "Campanha não encontrada");

  await db
    .update(campaigns)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.campaignUpdated,
    entityType: "campaign",
    entityId: campaignId,
    metadata: { changes: Object.keys(input) },
    ip: context.ip ?? null,
  });

  return getCampaign(db, context.organizationId, campaignId)!;
}

export async function deleteCampaign(
  db: Database,
  context: CommerceContext,
  campaignId: string,
): Promise<void> {
  await getCampaign(db, context.organizationId, campaignId);

  await db
    .update(campaigns)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.campaignDeleted,
    entityType: "campaign",
    entityId: campaignId,
    metadata: {},
    ip: context.ip ?? null,
  });
}

export async function activateCampaign(
  db: Database,
  context: CommerceContext,
  campaignId: string,
): Promise<Campaign> {
  return updateCampaign(db, context, campaignId, { status: "active" });
}

/* ------------------------------------------------------------------ */
/* Templates de Anúncio                                                */
/* ------------------------------------------------------------------ */

export interface AdTemplateStructure {
  mediaSlots: Array<{ id: string; type: "image" | "video"; aspectRatio: string; duration?: number; required: boolean }>;
  textSlots: Array<{ id: string; label: string; maxLength: number; required: boolean; defaultValue?: string }>;
  ctaSlots: Array<{ id: string; label: string; urlPlaceholder: string }>;
  variables: string[];
}

export interface CreateAdTemplateInput {
  name: string;
  description?: string | null;
  category: AdTemplate["category"];
  structure: AdTemplateStructure;
  exampleData?: Record<string, unknown>;
  isPublic?: boolean;
}

export interface UpdateAdTemplateInput extends Partial<CreateAdTemplateInput> {}

export async function createAdTemplate(
  db: Database,
  context: CommerceContext,
  input: CreateAdTemplateInput,
): Promise<AdTemplate> {
  const template: NewAdTemplate = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name,
    description: input.description ?? null,
    category: input.category,
    structure: input.structure as any,
    exampleData: input.exampleData ?? {},
    isPublic: input.isPublic ?? false,
    usageCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(adTemplates).values(template);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.adTemplateCreated,
    entityType: "ad_template",
    entityId: template.id,
    metadata: { name: input.name, category: input.category },
    ip: context.ip ?? null,
  });

  return template as AdTemplate;
}

export async function listAdTemplates(
  db: Database,
  organizationId: string,
  options: { category?: AdTemplate["category"]; isPublic?: boolean; limit?: number; offset?: number } = {},
): Promise<{ templates: AdTemplate[]; total: number }> {
  const { category, isPublic, limit = 20, offset = 0 } = options;

  const conditions = [eq(adTemplates.organizationId, organizationId), isNull(adTemplates.deletedAt)];
  if (category) conditions.push(eq(adTemplates.category, category));
  if (isPublic !== undefined) conditions.push(eq(adTemplates.isPublic, isPublic));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(adTemplates)
      .where(and(...conditions))
      .orderBy(desc(adTemplates.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(adTemplates)
      .where(and(...conditions)),
  ]);

  return { templates: rows as AdTemplate[], total: totalResult[0]?.count ?? 0 };
}

export async function getAdTemplate(
  db: Database,
  organizationId: string,
  templateId: string,
): Promise<AdTemplate> {
  const rows = await db
    .select()
    .from(adTemplates)
    .where(and(eq(adTemplates.id, templateId), eq(adTemplates.organizationId, organizationId), isNull(adTemplates.deletedAt)))
    .limit(1);

  const template = rows[0];
  if (!template) throw new AppError("NOT_FOUND", "Template não encontrado");
  return template as AdTemplate;
}

export async function updateAdTemplate(
  db: Database,
  context: CommerceContext,
  templateId: string,
  input: UpdateAdTemplateInput,
): Promise<AdTemplate> {
  const current = await getAdTemplate(db, context.organizationId, templateId);
  if (!current) throw new AppError("NOT_FOUND", "Template não encontrado");

  await db
    .update(adTemplates)
    .set({
      ...input,
      structure: input.structure as any,
      updatedAt: new Date(),
    })
    .where(and(eq(adTemplates.id, templateId), eq(adTemplates.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.adTemplateUpdated,
    entityType: "ad_template",
    entityId: templateId,
    metadata: { changes: Object.keys(input) },
    ip: context.ip ?? null,
  });

  return getAdTemplate(db, context.organizationId, templateId)!;
}

export async function deleteAdTemplate(
  db: Database,
  context: CommerceContext,
  templateId: string,
): Promise<void> {
  await getAdTemplate(db, context.organizationId, templateId);

  await db
    .update(adTemplates)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(adTemplates.id, templateId), eq(adTemplates.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.adTemplateDeleted,
    entityType: "ad_template",
    entityId: templateId,
    metadata: {},
    ip: context.ip ?? null,
  });
}

export async function incrementAdTemplateUsage(
  db: Database,
  organizationId: string,
  templateId: string,
): Promise<void> {
  await db
    .update(adTemplates)
    .set({ usageCount: sql`${adTemplates.usageCount} + 1` })
    .where(and(eq(adTemplates.id, templateId), eq(adTemplates.organizationId, organizationId)));
}

/* ------------------------------------------------------------------ */
/* Produtos Minerados                                                  */
/* ------------------------------------------------------------------ */

export interface CreateMinedProductInput {
  rawName: string;
  normalizedName?: string | null;
  source: MinedProduct["source"];
  sourceUrl: string;
  sourceMetrics?: Record<string, unknown>;
  tags?: string[];
  reviewStatus?: MinedProduct["reviewStatus"];
  notes?: string | null;
}

export interface UpdateMinedProductInput extends Partial<CreateMinedProductInput> {
  promotedToProductId?: string | null;
}

export async function createMinedProduct(
  db: Database,
  context: CommerceContext,
  input: CreateMinedProductInput,
): Promise<MinedProduct> {
  // Verifica se URL já existe
  const existing = await db
    .select()
    .from(minedProducts)
    .where(and(eq(minedProducts.sourceUrl, input.sourceUrl), eq(minedProducts.organizationId, context.organizationId)))
    .limit(1);

  if (existing.length > 0) {
    throw new AppError("CONFLICT", "Esta URL já foi minerada.");
  }

  const mined: NewMinedProduct = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    rawName: input.rawName,
    normalizedName: input.normalizedName ?? null,
    source: input.source,
    sourceUrl: input.sourceUrl,
    sourceMetrics: input.sourceMetrics ?? {},
    collectedAt: new Date(),
    promotedToProductId: null,
    tags: input.tags ?? [],
    reviewStatus: input.reviewStatus ?? "pending",
    notes: input.notes ?? null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(minedProducts).values(mined);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.minedProductCreated,
    entityType: "mined_product",
    entityId: mined.id,
    metadata: { rawName: input.rawName, source: input.source, sourceUrl: input.sourceUrl },
    ip: context.ip ?? null,
  });

  return mined as MinedProduct;
}

export async function listMinedProducts(
  db: Database,
  organizationId: string,
  options: { source?: MinedProduct["source"]; reviewStatus?: MinedProduct["reviewStatus"]; limit?: number; offset?: number } = {},
): Promise<{ products: MinedProduct[]; total: number }> {
  const { source, reviewStatus, limit = 20, offset = 0 } = options;

  const conditions = [eq(minedProducts.organizationId, organizationId), isNull(minedProducts.deletedAt)];
  if (source) conditions.push(eq(minedProducts.source, source));
  if (reviewStatus) conditions.push(eq(minedProducts.reviewStatus, reviewStatus));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(minedProducts)
      .where(and(...conditions))
      .orderBy(desc(minedProducts.collectedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(minedProducts)
      .where(and(...conditions)),
  ]);

  return { products: rows as MinedProduct[], total: totalResult[0]?.count ?? 0 };
}

export async function getMinedProduct(
  db: Database,
  organizationId: string,
  minedProductId: string,
): Promise<MinedProduct> {
  const rows = await db
    .select()
    .from(minedProducts)
    .where(and(eq(minedProducts.id, minedProductId), eq(minedProducts.organizationId, organizationId), isNull(minedProducts.deletedAt)))
    .limit(1);

  const mined = rows[0];
  if (!mined) throw new AppError("NOT_FOUND", "Produto minerado não encontrado");
  return mined as MinedProduct;
}

export async function updateMinedProduct(
  db: Database,
  context: CommerceContext,
  minedProductId: string,
  input: UpdateMinedProductInput,
): Promise<MinedProduct> {
  const current = await getMinedProduct(db, context.organizationId, minedProductId);
  if (!current) throw new AppError("NOT_FOUND", "Produto minerado não encontrado");

  await db
    .update(minedProducts)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(minedProducts.id, minedProductId), eq(minedProducts.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.minedProductUpdated,
    entityType: "mined_product",
    entityId: minedProductId,
    metadata: { changes: Object.keys(input) },
    ip: context.ip ?? null,
  });

  return getMinedProduct(db, context.organizationId, minedProductId)!;
}

export async function deleteMinedProduct(
  db: Database,
  context: CommerceContext,
  minedProductId: string,
): Promise<void> {
  await getMinedProduct(db, context.organizationId, minedProductId);

  await db
    .update(minedProducts)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(minedProducts.id, minedProductId), eq(minedProducts.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.minedProductDeleted,
    entityType: "mined_product",
    entityId: minedProductId,
    metadata: {},
    ip: context.ip ?? null,
  });
}

export async function promoteMinedProductToProduct(
  db: Database,
  context: CommerceContext,
  minedProductId: string,
  productInput: Omit<CreateProductInput, "name"> & { name?: string },
): Promise<{ minedProduct: MinedProduct; product: Product }> {
  const mined = await getMinedProduct(db, context.organizationId, minedProductId);
  if (!mined) throw new AppError("NOT_FOUND", "Produto minerado não encontrado");

  const product = await createProduct(db, context, {
    name: productInput.name ?? mined.normalizedName ?? mined.rawName,
    description: productInput.description ?? mined.notes,
    sku: productInput.sku,
    priceCents: productInput.priceCents,
    currency: productInput.currency,
    characterId: productInput.characterId,
    imageAssetIds: productInput.imageAssetIds,
    videoAssetIds: productInput.videoAssetIds,
    externalUrl: mined.sourceUrl,
    metadata: { ...productInput.metadata, minedSource: mined.source, minedUrl: mined.sourceUrl },
  });

  await db
    .update(minedProducts)
    .set({ promotedToProductId: product.id, reviewStatus: "approved", updatedAt: new Date() })
    .where(and(eq(minedProducts.id, minedProductId), eq(minedProducts.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.minedProductPromoted,
    entityType: "mined_product",
    entityId: minedProductId,
    metadata: { promotedToProductId: product.id },
    ip: context.ip ?? null,
  });

  const updatedMined = await getMinedProduct(db, context.organizationId, minedProductId)!;
  return { minedProduct: updatedMined, product };
}

/* ------------------------------------------------------------------ */
/* Assets Comerciais                                                   */
/* ------------------------------------------------------------------ */

export interface CreateCommercialAssetInput {
  assetId: string;
  productId?: string | null;
  campaignId?: string | null;
  adTemplateId?: string | null;
  usageType: string;
  platform: string;
  approved?: boolean;
}

export async function createCommercialAsset(
  db: Database,
  context: CommerceContext,
  input: CreateCommercialAssetInput,
): Promise<CommercialAsset> {
  // Verifica se o asset existe e pertence à organização
  const asset = await db
    .select()
    .from(assets)
    .where(and(eq(assets.id, input.assetId), eq(assets.organizationId, context.organizationId)))
    .limit(1);

  if (asset.length === 0) {
    throw new AppError("NOT_FOUND", "Asset não encontrado.");
  }

  const commercialAsset: NewCommercialAsset = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    assetId: input.assetId,
    productId: input.productId ?? null,
    campaignId: input.campaignId ?? null,
    adTemplateId: input.adTemplateId ?? null,
    usageType: input.usageType,
    platform: input.platform,
    performance: {},
    approved: input.approved ?? false,
    approvedBy: input.approved ? context.userId : null,
    approvedAt: input.approved ? new Date() : null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(commercialAssets).values(commercialAsset);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.commercialAssetCreated,
    entityType: "commercial_asset",
    entityId: commercialAsset.id,
    metadata: { assetId: input.assetId, usageType: input.usageType, platform: input.platform },
    ip: context.ip ?? null,
  });

  return commercialAsset as CommercialAsset;
}

export async function listCommercialAssets(
  db: Database,
  organizationId: string,
  options: { productId?: string; campaignId?: string; approved?: boolean; limit?: number; offset?: number } = {},
): Promise<{ assets: CommercialAsset[]; total: number }> {
  const { productId, campaignId, approved, limit = 20, offset = 0 } = options;

  const conditions = [eq(commercialAssets.organizationId, organizationId), isNull(commercialAssets.deletedAt)];
  if (productId) conditions.push(eq(commercialAssets.productId, productId));
  if (campaignId) conditions.push(eq(commercialAssets.campaignId, campaignId));
  if (approved !== undefined) conditions.push(eq(commercialAssets.approved, approved));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(commercialAssets)
      .where(and(...conditions))
      .orderBy(desc(commercialAssets.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(commercialAssets)
      .where(and(...conditions)),
  ]);

  return { assets: rows as CommercialAsset[], total: totalResult[0]?.count ?? 0 };
}

export async function approveCommercialAsset(
  db: Database,
  context: CommerceContext,
  commercialAssetId: string,
): Promise<CommercialAsset> {
  await db
    .update(commercialAssets)
    .set({
      approved: true,
      approvedBy: context.userId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(commercialAssets.id, commercialAssetId), eq(commercialAssets.organizationId, context.organizationId)));

  return (await db
    .select()
    .from(commercialAssets)
    .where(and(eq(commercialAssets.id, commercialAssetId), eq(commercialAssets.organizationId, context.organizationId)))
    .limit(1))[0] as CommercialAsset;
}