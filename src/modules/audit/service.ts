import { withContext } from "@/db/context";
import type { Database } from "@/db/connection";
import { auditLogs } from "@/db/schema";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";

export const AUDIT_ACTIONS = {
  userRegistered: "user.registered",
  userLoggedIn: "user.logged_in",
  userLoggedOut: "user.logged_out",
  userEmailVerified: "user.email_verified",
  userPasswordResetRequested: "user.password_reset_requested",
  userPasswordReset: "user.password_reset",
  userProfileUpdated: "user.profile_updated",
  sessionRevoked: "session.revoked",
  verificationResent: "user.verification_resent",
  aiTaskCreated: "ai.task_created",
  editorSessionCreated: "editor.session_created",
  editorSessionUpdated: "editor.session_updated",
  editorSessionDeleted: "editor.session_deleted",
  studioTemplateCreated: "studio.template_created",
  studioTemplateUpdated: "studio.template_updated",
  studioTemplateDeleted: "studio.template_deleted",
  studioGenerated: "studio.generated",
  workflowCreated: "workflow.created",
  workflowUpdated: "workflow.updated",
  workflowDeleted: "workflow.deleted",
  workflowExecuted: "workflow.executed",
  workflowTemplateCreated: "workflow_template.created",
  workflowTemplateUpdated: "workflow_template.updated",
  workflowTemplateDeleted: "workflow_template.deleted",
  productCreated: "product.created",
  productUpdated: "product.updated",
  productDeleted: "product.deleted",
  campaignCreated: "campaign.created",
  campaignUpdated: "campaign.updated",
  campaignDeleted: "campaign.deleted",
  adTemplateCreated: "ad_template.created",
  adTemplateUpdated: "ad_template.updated",
  adTemplateDeleted: "ad_template.deleted",
  minedProductCreated: "mined_product.created",
  minedProductUpdated: "mined_product.updated",
  minedProductDeleted: "mined_product.deleted",
  minedProductPromoted: "mined_product.promoted",
  commercialAssetCreated: "commercial_asset.created",
  moderationPromptBlocked: "moderation.prompt_blocked",
  moderationImageBlocked: "moderation.image_blocked",
  moderationVideoBlocked: "moderation.video_blocked",
  lgpdDataExportRequested: "lgpd.data_export_requested",
  lgpdDataExportCompleted: "lgpd.data_export_completed",
  lgpdDataDeletionRequested: "lgpd.data_deletion_requested",
  lgpdDataDeletionCompleted: "lgpd.data_deletion_completed",
  uploadCreated: "asset.upload_created",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export interface AuditInput {
  organizationId?: string | null;
  actorUserId?: string | null;
  action: AuditAction;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

/** Grava no executor informado (permite participar de uma transação já aberta). */
export async function insertAuditLog(db: Database, input: AuditInput): Promise<void> {
  await db.insert(auditLogs).values({
    id: newId(),
    organizationId: input.organizationId ?? null,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? {},
    ip: input.ip ?? null,
  });
}

/**
 * Grava a auditoria em transação própria, com contexto de tenant.
 * Falha de auditoria não deve derrubar a operação do usuário, mas é registrada.
 */
export async function recordAudit(db: Database, input: AuditInput): Promise<void> {
  try {
    await withContext(db, { organizationId: input.organizationId, userId: input.actorUserId }, async (tx) => {
      await insertAuditLog(tx, input);
    });
  } catch (error) {
    logger.error("audit.write_failed", {
      action: input.action,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
