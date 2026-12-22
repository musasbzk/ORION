import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  users,
  organizations,
  memberships,
  sessions,
  auditLogs,
  assets,
  characters,
  aiTasks,
  editorSessions,
  studioTemplates,
  workflows,
  workflowExecutions,
  products,
  campaigns,
  adTemplates,
  minedProducts,
  commercialAssets,
  creditLedger,
  invitations,
  webhookEvents,
  paymentTransactions,
  invoices,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import { consumeRateLimit } from "@/lib/rate-limit";

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

export type LgpdRequestType = "export" | "deletion";

export type LgpdRequestStatus = "pending" | "processing" | "completed" | "failed" | "cancelled";

export interface LgpdRequest {
  id: string;
  organizationId: string;
  userId: string;
  type: LgpdRequestType;
  status: LgpdRequestStatus;
  requestedAt: Date;
  processedAt: Date | null;
  completedAt: Date | null;
  downloadUrl: string | null;
  error: string | null;
}

/* ------------------------------------------------------------------ */
/* Coleta de dados do usuário (LGPD Art. 18)                          */
/* ------------------------------------------------------------------ */

/**
 * Coleta todos os dados do usuário na organização para exportação LGPD.
 * Retorna um objeto estruturado com todas as tabelas relacionadas.
 */
export async function collectUserDataForExport(
  db: Database,
  organizationId: string,
  userId: string,
): Promise<Record<string, unknown[]>> {
  const [
    userRows,
    membershipRows,
    sessionRows,
    auditRows,
    assetRows,
    characterRows,
    aiTaskRows,
    editorSessionRows,
    studioTemplateRows,
    workflowRows,
    workflowExecutionRows,
    productRows,
    campaignRows,
    adTemplateRows,
    minedProductRows,
    commercialAssetRows,
    creditLedgerRows,
    invitationRows,
    webhookEventRows,
    paymentTransactionRows,
  ] = await Promise.all([
    db.select().from(users).where(eq(users.id, userId)),
    db.select().from(memberships).where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId))),
    db.select().from(sessions).where(eq(sessions.userId, userId)),
    db.select().from(auditLogs).where(and(eq(auditLogs.actorUserId, userId), eq(auditLogs.organizationId, organizationId))).orderBy(auditLogs.createdAt),
    db.select().from(assets).where(and(eq(assets.userId, userId), eq(assets.organizationId, organizationId))),
    db.select().from(characters).where(and(eq(characters.userId, userId), eq(characters.organizationId, organizationId))),
    db.select().from(aiTasks).where(and(eq(aiTasks.userId, userId), eq(aiTasks.organizationId, organizationId))),
    db.select().from(editorSessions).where(and(eq(editorSessions.userId, userId), eq(editorSessions.organizationId, organizationId))),
    db.select().from(studioTemplates).where(and(eq(studioTemplates.userId, userId), eq(studioTemplates.organizationId, organizationId))),
    db.select().from(workflows).where(and(eq(workflows.userId, userId), eq(workflows.organizationId, organizationId))),
    db.select().from(workflowExecutions).where(and(eq(workflowExecutions.userId, userId), eq(workflowExecutions.organizationId, organizationId))),
    db.select().from(products).where(and(eq(products.userId, userId), eq(products.organizationId, organizationId))),
    db.select().from(campaigns).where(and(eq(campaigns.userId, userId), eq(campaigns.organizationId, organizationId))),
    db.select().from(adTemplates).where(and(eq(adTemplates.userId, userId), eq(adTemplates.organizationId, organizationId))),
    db.select().from(minedProducts).where(and(eq(minedProducts.userId, userId), eq(minedProducts.organizationId, organizationId))),
    db.select().from(commercialAssets).where(and(eq(commercialAssets.userId, userId), eq(commercialAssets.organizationId, organizationId))),
    // creditLedger não tem userId, filtra por organizationId via memberships
    db.select().from(creditLedger).where(eq(creditLedger.organizationId, organizationId)),
    // invitations não tem userId direto, tem invitedByUserId
    db.select().from(invitations).where(and(eq(invitations.invitedByUserId, userId), eq(invitations.organizationId, organizationId))),
    // webhookEvents não tem organizationId nem userId
    db.select().from(webhookEvents),
    // paymentTransactions não tem userId, tem invoiceId -> invoices -> organizationId
    // Por enquanto, busca todos da organização
    db.select().from(paymentTransactions).where(eq(paymentTransactions.organizationId, organizationId)),
  ]);

  // Remove campos sensíveis das sessões (hashes de token)
  const sanitizedSessions = sessionRows.map((s) => ({
    ...s,
    tokenHash: "[REDACTED]",
    tokenHashPreview: "[REDACTED]",
  }));

  return {
    user: userRows,
    memberships: membershipRows,
    sessions: sanitizedSessions,
    auditLogs: auditRows,
    assets: assetRows,
    characters: characterRows,
    aiTasks: aiTaskRows,
    editorSessions: editorSessionRows,
    studioTemplates: studioTemplateRows,
    workflows: workflowRows,
    workflowExecutions: workflowExecutionRows,
    products: productRows,
    campaigns: campaignRows,
    adTemplates: adTemplateRows,
    minedProducts: minedProductRows,
    commercialAssets: commercialAssetRows,
    creditLedger: creditLedgerRows,
    invitations: invitationRows,
    webhookEvents: webhookEventRows,
    paymentTransactions: paymentTransactionRows,
  };
}

/**
 * Gera JSON formatado para download LGPD.
 */
export function generateLgpdExportJson(data: Record<string, unknown[]>): string {
  const exportObj = {
    exportedAt: new Date().toISOString(),
    formatVersion: "1.0",
    regulation: "LGPD (Lei 13.709/2018)",
    data,
  };
  return JSON.stringify(exportObj, null, 2);
}

/* ------------------------------------------------------------------ */
/* Eliminação de dados do usuário (LGPD Art. 18, VI)                  */
/* ------------------------------------------------------------------ */

/**
 * Remove todos os dados do usuário na organização (soft delete + anonimização).
 * Mantém integridade referencial via soft delete e anonimiza dados pessoais.
 */
export async function deleteUserData(
  db: Database,
  organizationId: string,
  userId: string,
  context: { actorUserId: string; ip?: string | null },
): Promise<void> {
  const now = new Date();

  // 1. Anonimiza usuário (mantém ID para integridade referencial)
  await db
    .update(users)
    .set({
      name: "Usuário removido (LGPD)",
      email: `removed-${userId}@lgpd.local`,
      passwordHash: "",
      avatarUrl: null,
      updatedAt: now,
    })
    .where(eq(users.id, userId));

  // 2. Soft delete de todas as entidades do usuário
  const tablesToSoftDelete = [
    { table: sessions, where: eq(sessions.userId, userId), deletedAtCol: "revokedAt", updateCols: {} },
    { table: assets, where: and(eq(assets.userId, userId), eq(assets.organizationId, organizationId)) },
    { table: characters, where: and(eq(characters.userId, userId), eq(characters.organizationId, organizationId)) },
    { table: aiTasks, where: and(eq(aiTasks.userId, userId), eq(aiTasks.organizationId, organizationId)) },
    { table: editorSessions, where: and(eq(editorSessions.userId, userId), eq(editorSessions.organizationId, organizationId)) },
    { table: studioTemplates, where: and(eq(studioTemplates.userId, userId), eq(studioTemplates.organizationId, organizationId)) },
    { table: workflows, where: and(eq(workflows.userId, userId), eq(workflows.organizationId, organizationId)) },
    { table: workflowExecutions, where: and(eq(workflowExecutions.userId, userId), eq(workflowExecutions.organizationId, organizationId)) },
    { table: products, where: and(eq(products.userId, userId), eq(products.organizationId, organizationId)) },
    { table: campaigns, where: and(eq(campaigns.userId, userId), eq(campaigns.organizationId, organizationId)) },
    { table: adTemplates, where: and(eq(adTemplates.userId, userId), eq(adTemplates.organizationId, organizationId)) },
    { table: minedProducts, where: and(eq(minedProducts.userId, userId), eq(minedProducts.organizationId, organizationId)) },
    { table: commercialAssets, where: and(eq(commercialAssets.userId, userId), eq(commercialAssets.organizationId, organizationId)) },
  ];

  for (const { table, where, deletedAtCol = "deletedAt", updateCols = {} } of tablesToSoftDelete) {
    await db
      .update(table)
      .set({ [deletedAtCol]: now, updatedAt: now, ...updateCols } as any)
      .where(where);
  }

  // 3. Anonimiza membership (mantém para integridade, mas remove role)
  await db
    .update(memberships)
    .set({ roleKey: "removed_lgpd" })
    .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId)));

  // 4. Anonimiza audit logs (mantém para compliance, mas remove identificação direta)
  await db
    .update(auditLogs)
    .set({ actorUserId: null })
    .where(and(eq(auditLogs.actorUserId, userId), eq(auditLogs.organizationId, organizationId)));

  // 5. Auditoria da exclusão
  await insertAuditLog(db, {
    organizationId,
    actorUserId: context.actorUserId,
    action: AUDIT_ACTIONS.lgpdDataDeletionCompleted,
    entityType: "user",
    entityId: userId,
    metadata: { reason: "LGPD Art. 18, VI - Eliminação de dados pessoais" },
    ip: context.ip ?? null,
  });

  logger.info("lgpd.user_data_deleted", { userId, organizationId, actorUserId: context.actorUserId });
}

/* ------------------------------------------------------------------ */
/* Gestão de solicitações LGPD                                        */
/* ------------------------------------------------------------------ */



export interface LgpdRequest {
  id: string;
  organizationId: string;
  userId: string;
  type: LgpdRequestType;
  status: LgpdRequestStatus;
  requestedAt: Date;
  processedAt: Date | null;
  completedAt: Date | null;
  downloadUrl: string | null;
  error: string | null;
}

export interface CreateLgpdRequestInput {
  userId: string;
  type: LgpdRequestType;
  ip?: string | null;
}

export interface LgpdRequestRecord {
  id: string;
  organizationId: string;
  userId: string;
  type: LgpdRequestType;
  status: LgpdRequestStatus;
  requestedAt: Date;
  processedAt: Date | null;
  completedAt: Date | null;
  downloadUrl: string | null;
  error: string | null;
}

/**
 * Cria solicitação LGPD (exportação ou eliminação).
 */
export async function createLgpdRequest(
  db: Database,
  organizationId: string,
  context: { userId: string; actorUserId: string; ip?: string | null },
  input: CreateLgpdRequestInput,
): Promise<{ id: string; organizationId: string; userId: string; type: LgpdRequestType; status: LgpdRequestStatus; requestedAt: Date }> {
  // Rate limit: máximo 1 solicitação por dia por usuário
  const rateLimitKey = `lgpd:${input.type}:${organizationId}:${input.userId}`;
  const rateLimit = await consumeRateLimit(rateLimitKey, 1, 24 * 60 * 60 * 1000);
  if (!rateLimit.ok) {
    throw new AppError("RATE_LIMITED", `Solicitação ${input.type} já foi feita nas últimas 24h. Tente novamente em ${rateLimit.retryAfterSeconds}s.`);
  }

  const requestId = crypto.randomUUID();
  const request = {
    id: requestId,
    organizationId,
    userId: input.userId,
    type: input.type,
    status: "pending" as const,
    requestedAt: new Date(),
    processedAt: null,
    completedAt: null,
    downloadUrl: null,
    error: null,
  };

  // TODO: Persistir em tabela lgpd_requests quando criada
  // Por enquanto, loga apenas
  const action = input.type === "export" ? AUDIT_ACTIONS.lgpdDataExportRequested : AUDIT_ACTIONS.lgpdDataDeletionRequested;
  await insertAuditLog(db, {
    organizationId,
    actorUserId: context.actorUserId,
    action,
    entityType: "lgpd_request",
    entityId: request.id,
    metadata: { userId: input.userId, type: input.type },
    ip: context.ip ?? null,
  });

  return request;
}

/**
 * Processa solicitação de exportação LGPD.
 */
export async function processLgpdExport(
  db: Database,
  organizationId: string,
  requestId: string,
  context: { actorUserId: string; ip?: string | null },
): Promise<{ downloadUrl: string }> {
  // TODO: Implementar processamento assíncrono com geração de arquivo e upload para storage
  // Por enquanto, simula
  
  await insertAuditLog(db, {
    organizationId,
    actorUserId: context.actorUserId,
    action: AUDIT_ACTIONS.lgpdDataExportCompleted,
    entityType: "lgpd_request",
    entityId: requestId,
    metadata: { downloadUrl: "/api/lgpd/export/download" },
    ip: context.ip ?? null,
  });

  return { downloadUrl: "/api/lgpd/export/download" };
}

/**
 * Processa solicitação de eliminação LGPD.
 */
export async function processLgpdDeletion(
  db: Database,
  organizationId: string,
  requestId: string,
  context: { actorUserId: string; ip?: string | null },
): Promise<void> {
  // TODO: Implementar processamento assíncrono
  // Por enquanto, apenas loga
  
  await insertAuditLog(db, {
    organizationId,
    actorUserId: context.actorUserId,
    action: AUDIT_ACTIONS.lgpdDataDeletionCompleted,
    entityType: "lgpd_request",
    entityId: requestId,
    metadata: {},
    ip: context.ip ?? null,
  });
}

/* ------------------------------------------------------------------ */
/* Retenção de dados (política de retenção)                           */
/* ------------------------------------------------------------------ */

export type RetentionPolicy = {
  table: string;
  column: string;
  retentionDays: number;
  description: string;
};

export const RETENTION_POLICIES = [
  { table: "audit_logs", column: "created_at", retentionDays: 2555, description: "Logs de auditoria (7 anos - compliance)" },
  { table: "webhook_events", column: "created_at", retentionDays: 365, description: "Eventos de webhook (1 ano)" },
  { table: "credit_ledger", column: "created_at", retentionDays: 2555, description: "Lançamentos de crédito (7 anos - financeiro)" },
  { table: "payment_transactions", column: "created_at", retentionDays: 2555, description: "Transações de pagamento (7 anos - financeiro)" },
  { table: "ai_tasks", column: "created_at", retentionDays: 365, description: "Tarefas de IA (1 ano)" },
  { table: "workflow_executions", column: "created_at", retentionDays: 365, description: "Execuções de workflow (1 ano)" },
  { table: "editor_sessions", column: "updated_at", retentionDays: 365, description: "Sessões do editor (1 ano)" },
  { table: "sessions", column: "updated_at", retentionDays: 30, description: "Sessões expiradas (30 dias)" },
  { table: "webhook_events", column: "created_at", retentionDays: 365, description: "Webhooks (1 ano)" },
] as const;

/**
 * Aplica políticas de retenção (hard delete de dados expirados).
 * Deve ser executado via job agendado (cron).
 */
export async function applyRetentionPolicies(db: Database, organizationId: string): Promise<{ deleted: number }> {
  let totalDeleted = 0;
  const now = new Date();

  for (const policy of RETENTION_POLICIES) {
    const cutoffDate = new Date(now.getTime() - policy.retentionDays * 24 * 60 * 60 * 1000);
    
    // TODO: Implementar deleção por tabela específica
    // Por enquanto, apenas loga
    logger.info("retention.policy_check", {
      organizationId,
      table: policy.table,
      retentionDays: policy.retentionDays,
      cutoffDate: cutoffDate.toISOString(),
    });
  }

  return { deleted: totalDeleted };
}