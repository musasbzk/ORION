import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  pgEnum,
} from "drizzle-orm/pg-core";

/**
 * Convenções do schema (ver docs/BANCO_DE_DADOS.md):
 * - IDs são UUID gerados na aplicação (portável entre PGlite e Postgres).
 * - Toda tabela de domínio guarda `organization_id` quando aplicável.
 * - Exclusão é lógica (`deleted_at`) em entidades de negócio.
 */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    emailNormalized: text("email_normalized").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    avatarUrl: text("avatar_url"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    locale: text("locale").notNull().default("pt-BR"),
    theme: text("theme").notNull().default("system"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("users_email_normalized_uq").on(table.emailNormalized),
    index("users_created_at_idx").on(table.createdAt),
  ],
);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    planKey: text("plan_key").notNull().default("free"),
    settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [uniqueIndex("organizations_slug_uq").on(table.slug)],
);

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey(),
    // null = papel de sistema, compartilhado por todas as organizações
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    key: text("key").notNull(),
    name: text("name").notNull(),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("roles_org_key_uq").on(table.organizationId, table.key),
    index("roles_key_idx").on(table.key),
  ],
);

export const permissions = pgTable(
  "permissions",
  {
    id: uuid("id").primaryKey(),
    key: text("key").notNull(),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("permissions_key_uq").on(table.key)],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionId] })],
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleKey: text("role_key").notNull(),
    status: text("status").notNull().default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("memberships_org_user_uq").on(table.organizationId, table.userId),
    index("memberships_user_idx").on(table.userId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_uq").on(table.tokenHash),
    index("sessions_user_idx").on(table.userId),
  ],
);

export const emailVerifications = pgTable(
  "email_verifications",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("email_verifications_token_uq").on(table.tokenHash),
    index("email_verifications_user_idx").on(table.userId),
  ],
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("password_resets_token_uq").on(table.tokenHash)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_logs_org_created_idx").on(table.organizationId, table.createdAt),
    index("audit_logs_actor_idx").on(table.actorUserId),
  ],
);

/** Contador auxiliar de uso (será substituído pelo ledger de créditos na Fase 2). */
export const usageCounters = pgTable(
  "usage_counters",
  {
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: integer("value").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.key] })],
);

/* ============================================================
 * FASE 2 — Créditos, Planos, Assinaturas, Pagamentos, Convites
 * ============================================================ */

export const creditTypeEnum = pgEnum("credit_type", [
  "signup",       // bônus inicial
  "promo",        // código promocional / gift
  "subscription", // renovação de plano
  "purchase",     // pacote avulso
  "refund",       // estorno
  "adjustment",   // correção manual (admin)
]);

export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    type: creditTypeEnum("type").notNull(),
    amount: integer("amount").notNull(), // positivo = crédito, negativo = débito
    balanceAfter: integer("balance_after").notNull(),
    description: text("description").notNull(),
    referenceId: uuid("reference_id"), // subscription_id, invoice_id, etc.
    referenceType: text("reference_type"), // "subscription" | "invoice" | "purchase" | "adjustment"
    idempotencyKey: text("idempotency_key"), // único por operação externa
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("credit_ledger_org_created_idx").on(table.organizationId, table.createdAt),
    index("credit_ledger_reference_idx").on(table.referenceId),
    uniqueIndex("credit_ledger_idempotency_uq").on(table.idempotencyKey),
  ],
);

export const creditWallet = pgTable(
  "credit_wallets",
  {
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" })
      .primaryKey(),
    balance: integer("balance").notNull().default(0),
    freeDailyLimit: integer("free_daily_limit").notNull().default(10),
    freeDailyUsed: integer("free_daily_used").notNull().default(0),
    freeDailyResetAt: timestamp("free_daily_reset_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const planIntervalEnum = pgEnum("plan_interval", ["monthly", "yearly"]);
export const planStatusEnum = pgEnum("plan_status", ["active", "archived"]);

export const plans = pgTable(
  "plans",
  {
    id: uuid("id").primaryKey(),
    key: text("key").notNull(), // "free", "starter", "pro", "studio", "agency"
    name: text("name").notNull(),
    description: text("description"),
    interval: planIntervalEnum("interval").notNull().default("monthly"),
    priceCents: integer("price_cents").notNull().default(0),
    currency: text("currency").notNull().default("BRL"),
    creditsIncluded: integer("credits_included").notNull().default(0),
    freeDailyLimit: integer("free_daily_limit"),
    features: jsonb("features").$type<Record<string, unknown>>().notNull().default({}),
    stripePriceId: text("stripe_price_id"),
    mercadopagoPlanId: text("mercadopago_plan_id"),
    status: planStatusEnum("status").notNull().default("active"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("plans_key_uq").on(table.key)],
);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "trialing",
  "active",
  "past_due",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "paused",
]);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    stripeSubscriptionId: text("stripe_subscription_id"),
    mercadopagoSubscriptionId: text("mercadopago_subscription_id"),
    status: subscriptionStatusEnum("status").notNull().default("incomplete"),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("subscriptions_org_uq").on(table.organizationId),
    index("subscriptions_stripe_idx").on(table.stripeSubscriptionId),
    index("subscriptions_mp_idx").on(table.mercadopagoSubscriptionId),
  ],
);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "draft",
  "open",
  "paid",
  "void",
  "uncollectible",
]);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, {
      onDelete: "set null",
    }),
    stripeInvoiceId: text("stripe_invoice_id"),
    mercadopagoPaymentId: text("mercadopago_payment_id"),
    status: invoiceStatusEnum("status").notNull().default("draft"),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("BRL"),
    creditsGranted: integer("credits_granted").notNull().default(0),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    hostedInvoiceUrl: text("hosted_invoice_url"),
    invoicePdfUrl: text("invoice_pdf_url"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("invoices_org_created_idx").on(table.organizationId, table.createdAt),
    index("invoices_stripe_idx").on(table.stripeInvoiceId),
    index("invoices_mp_idx").on(table.mercadopagoPaymentId),
  ],
);

export const paymentProviderEnum = pgEnum("payment_provider", ["stripe", "mercadopago"]);

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
    provider: paymentProviderEnum("provider").notNull(),
    providerPaymentId: text("provider_payment_id").notNull(),
    providerCustomerId: text("provider_customer_id"),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("BRL"),
    status: text("status").notNull(), // succeeded, failed, pending, refunded
    failureCode: text("failure_code"),
    failureMessage: text("failure_message"),
    refundedAmountCents: integer("refunded_amount_cents").notNull().default(0),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("payment_tx_org_created_idx").on(table.organizationId, table.createdAt),
    uniqueIndex("payment_tx_provider_uq").on(table.provider, table.providerPaymentId),
  ],
);

export const webhookEventStatusEnum = pgEnum("webhook_event_status", [
  "received",
  "processed",
  "failed",
  "ignored",
]);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").primaryKey(),
    provider: paymentProviderEnum("provider").notNull(),
    eventId: text("event_id").notNull(), // Stripe event.id / MP notification id
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").notNull(),
    status: webhookEventStatusEnum("status").notNull().default("received"),
    errorMessage: text("error_message"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("webhook_events_provider_event_uq").on(table.provider, table.eventId)],
);

/* ============================================================
 * LGPD — Solicitações de titulares
 * ============================================================ */

export const lgpdRequestTypeEnum = pgEnum("lgpd_request_type", ["export", "deletion"]);
export const lgpdRequestStatusEnum = pgEnum("lgpd_request_status", ["pending", "processing", "completed", "failed"]);

export const lgpdRequests = pgTable(
  "lgpd_requests",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: lgpdRequestTypeEnum("type").notNull(),
    status: lgpdRequestStatusEnum("status").notNull().default("pending"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    downloadUrl: text("download_url"),
    error: text("error"),
  },
  (table) => [
    index("lgpd_requests_org_user_idx").on(table.organizationId, table.userId),
    index("lgpd_requests_status_idx").on(table.status),
  ],
);

export const invitationStatusEnum = pgEnum("invitation_status", [
  "pending",
  "accepted",
  "expired",
  "revoked",
]);

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    emailNormalized: text("email_normalized").notNull(),
    roleKey: text("role_key").notNull(),
    invitedByUserId: uuid("invited_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    status: invitationStatusEnum("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("invitations_org_email_uq").on(table.organizationId, table.emailNormalized),
    index("invitations_token_idx").on(table.tokenHash),
  ],
);

/* Adiciona campos de billing à organizations */
export const organizationsBilling = pgTable(
  "organizations_billing",
  {
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" })
      .primaryKey(),
    stripeCustomerId: text("stripe_customer_id"),
    mercadopagoCustomerId: text("mercadopago_customer_id"),
    billingEmail: text("billing_email"),
    taxId: text("tax_id"), // CNPJ/CPF
    address: jsonb("address").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

/* ============================================================
 * FASE 3 — Studio de Imagem/Vídeo (IA Tasks, Assets, Modelos)
 * ============================================================ */

export const taskStatusEnum = pgEnum("task_status", [
  "pending",      // aguardando worker
  "queued",       // na fila
  "running",      // executando no provedor
  "waiting_webhook", // aguardando callback
  "succeeded",    // concluído com sucesso
  "failed",       // erro
  "canceled",     // cancelado pelo usuário
]);

export const taskTypeEnum = pgEnum("task_type", [
  "image_generate",      // texto -> imagem
  "image_edit",          // imagem -> imagem (edit)
  "image_upscale",       // upscale
  "video_upscale",       // upscale de vídeo
  "video_generate",      // imagem -> vídeo
  "video_extend",        // estender vídeo
  "audio_tts",           // texto -> fala
  "audio_clone",         // clonagem de voz
  "lipsync",             // sincronização labial
  "motion_transfer",     // transferência de movimento
]);

export const aiTasks = pgTable(
  "ai_tasks",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: taskTypeEnum("type").notNull(),
    status: taskStatusEnum("status").notNull().default("pending"),
    provider: text("provider").notNull(), // ex: "fal", "google", "openai"
    model: text("model").notNull(), // ex: "flux-pro", "veo-2", "gpt-image"
    inputParams: jsonb("input_params").$type<Record<string, unknown>>().notNull().default({}),
    estimatedCredits: integer("estimated_credits").notNull().default(0),
    actualCredits: integer("actual_credits"),
    externalId: text("external_id"), // ID do provedor (fal run_id, etc.)
    externalStatus: text("external_status"),
    resultAssets: jsonb("result_assets").$type<Array<{ url: string; mimeType: string; metadata?: Record<string, unknown> }>>().notNull().default([]),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ai_tasks_org_status_idx").on(table.organizationId, table.status),
    index("ai_tasks_user_created_idx").on(table.userId, table.createdAt),
    index("ai_tasks_external_id_idx").on(table.externalId),
  ],
);

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => aiTasks.id, { onDelete: "set null" }),
    kind: text("kind").notNull(), // "image", "video", "audio"
    origin: text("origin").notNull().default("generated"), // "generated" | "upload" | "editor"
    mimeType: text("mime_type").notNull(),
    url: text("url").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    width: integer("width"),
    height: integer("height"),
    durationSeconds: integer("duration_seconds"),
    fileSizeBytes: integer("file_size_bytes"),
    storagePath: text("storage_path"), // path no S3/R2
    prompt: text("prompt"),
    negativePrompt: text("negative_prompt"),
    model: text("model"),
    parameters: jsonb("parameters").$type<Record<string, unknown>>().notNull().default({}),
    creditsCost: integer("credits_cost").notNull().default(0),
    isFavorite: boolean("is_favorite").notNull().default(false),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("assets_org_created_idx").on(table.organizationId, table.createdAt),
    index("assets_user_created_idx").on(table.userId, table.createdAt),
    index("assets_kind_idx").on(table.kind),
    index("assets_task_idx").on(table.taskId),
  ],
);

export const aiModels = pgTable(
  "ai_models",
  {
    id: uuid("id").primaryKey(),
    provider: text("provider").notNull(), // "fal", "google", "openai", "replicate", etc.
    modelId: text("model_id").notNull(), // ID do modelo no provedor (ex: "fal-ai/flux-pro")
    name: text("name").notNull(), // nome amigável
    type: taskTypeEnum("type").notNull(),
    capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]), // ex: ["text-to-image", "image-to-image"]
    inputSchema: jsonb("input_schema").$type<Record<string, unknown>>().notNull().default({}), // JSON Schema dos parâmetros
    maxResolution: text("max_resolution"), // ex: "1024x1024", "1920x1080"
    maxDurationSeconds: integer("max_duration_seconds"),
    supportedAspectRatios: jsonb("supported_aspect_ratios").$type<string[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    isDeprecated: boolean("is_deprecated").notNull().default(false),
    /**
     * Nota de verificação honesta: quando preenchida, o endpoint/parâmetros do
     * modelo ainda NÃO foram validados contra a API oficial. A UI exibe o aviso.
     */
    verificationNote: text("verification_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("ai_models_provider_model_uq").on(table.provider, table.modelId),
    index("ai_models_type_active_idx").on(table.type, table.isActive),
  ],
);

export const providerCosts = pgTable(
  "provider_costs",
  {
    id: uuid("id").primaryKey(),
    provider: text("provider").notNull(),
    modelId: text("model_id").notNull(), // ref a ai_models.modelId
    operation: text("operation").notNull(), // "generate", "edit", "upscale", "video_generate", etc.
    unit: text("unit").notNull(), // "per_image", "per_second", "per_megapixel", "per_character"
    costCredits: integer("cost_credits").notNull(), // custo em créditos por unidade
    currency: text("currency").notNull().default("USD"),
    costUsd: integer("cost_usd_cents"), // custo real em centavos USD (para margem)
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull().defaultNow(),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("provider_costs_provider_model_op_idx").on(table.provider, table.modelId, table.operation),
    index("provider_costs_active_idx").on(table.isActive, table.validFrom, table.validUntil),
  ],
);

export const generationResults = pgTable(
  "generation_results",
  {
    id: uuid("id").primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => aiTasks.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id")
      .references(() => assets.id, { onDelete: "set null" }),
    index: integer("index").notNull().default(0), // para múltiplos outputs
    url: text("url").notNull(),
    mimeType: text("mime_type").notNull(),
    width: integer("width"),
    height: integer("height"),
    durationSeconds: integer("duration_seconds"),
    fileSizeBytes: integer("file_size_bytes"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("generation_results_task_idx").on(table.taskId),
  ],
);

/* ============================================================
 * FASE 4 — Personagens e Consistência
 * ============================================================ */

export const characterTypeEnum = pgEnum("character_type", [
  "person",       // pessoa real ou fictícia
  "creature",     // criatura/fantasia
  "object",       // objeto/produto
  "style",        // estilo artístico
]);

export const characterStatusEnum = pgEnum("character_status", [
  "draft",        // em criação
  "active",       // pronto para uso
  "archived",     // arquivado
]);

export const referenceTypeEnum = pgEnum("reference_type", [
  "primary",      // referência principal (rosto/corpo inteiro)
  "secondary",    // ângulos auxiliares, detalhes
  "style",        // referência de estilo artístico
  "outfit",       // roupa/acessório específico
]);

export const characters = pgTable(
  "characters",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: characterTypeEnum("type").notNull().default("person"),
    description: text("description"),
    status: characterStatusEnum("status").notNull().default("draft"),
    // Atributos estruturados para prompt building
    attributes: jsonb("attributes").$type<{
      age?: string;
      gender?: string;
      ethnicity?: string;
      hairColor?: string;
      hairStyle?: string;
      eyeColor?: string;
      skinTone?: string;
      bodyType?: string;
      height?: string;
      distinguishingFeatures?: string[];
      clothingStyle?: string;
      defaultOutfit?: string;
    }>().notNull().default({}),
    // "Receita" de consistência por modelo
    consistencyRecipes: jsonb("consistency_recipes").$type<Record<string, unknown>>().notNull().default({}),
    // Embedding/vetor para busca por similaridade (futuro)
    embedding: jsonb("embedding").$type<number[] | null>(),
    // Metadados de uso
    usageCount: integer("usage_count").notNull().default(0),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("characters_org_status_idx").on(table.organizationId, table.status),
    index("characters_user_created_idx").on(table.userId, table.createdAt),
    index("characters_type_idx").on(table.type),
  ],
);

export const characterReferences = pgTable(
  "character_references",
  {
    id: uuid("id").primaryKey(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    type: referenceTypeEnum("type").notNull().default("primary"),
    isPrimary: boolean("is_primary").notNull().default(false),
    order: integer("order").notNull().default(0),
    // Metadados da referência
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("character_references_character_idx").on(table.characterId),
    index("character_references_asset_idx").on(table.assetId),
    // Partial unique index for primary reference handled in custom migration 0006
    index("character_references_primary_idx").on(table.characterId, table.isPrimary),
  ],
);

export const consistencyScores = pgTable(
  "consistency_scores",
  {
    id: uuid("id").primaryKey(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    referenceAssetId: uuid("reference_asset_id")
      .references(() => assets.id, { onDelete: "set null" }),
    // Score de similaridade (0-1)
    overallScore: integer("overall_score").notNull(), // 0-100
    faceScore: integer("face_score"),
    poseScore: integer("pose_score"),
    clothingScore: integer("clothing_score"),
    styleScore: integer("style_score"),
    // Detalhes do cálculo
    method: text("method").notNull(), // "clip", "dinov2", "face_recognition", "manual"
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("consistency_scores_character_idx").on(table.characterId),
    index("consistency_scores_asset_idx").on(table.assetId),
  ],
);

export const characterVariations = pgTable(
  "character_variations",
  {
    id: uuid("id").primaryKey(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    baseAssetId: uuid("base_asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    variationAssetId: uuid("variation_asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    // Tipo de variação
    variationType: text("variation_type").notNull(), // "outfit", "pose", "expression", "lighting", "background", "style_transfer"
    // Parâmetros usados
    prompt: text("prompt").notNull(),
    negativePrompt: text("negative_prompt"),
    parameters: jsonb("parameters").$type<Record<string, unknown>>().notNull().default({}),
    modelId: text("model_id").notNull(),
    provider: text("provider").notNull(),
    // Score de consistência
    consistencyScore: integer("consistency_score"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("character_variations_character_idx").on(table.characterId),
    index("character_variations_base_asset_idx").on(table.baseAssetId),
  ],
);

/* ============================================================
 * FASE 5 — Ferramentas avançadas (editor com histórico)
 * ============================================================ */

export const editorSessionStatusEnum = pgEnum("editor_session_status", [
  "editing",   // em edição
  "saved",     // salvo no histórico
  "archived",  // arquivado
]);

/**
 * Sessão do editor de imagem: guarda a cadeia de operações aplicadas
 * (determinísticas no canvas ou geradas por IA) para permitir
 * histórico, desfazer/refazer e comparação antes/depois.
 */
export const editorSessions = pgTable(
  "editor_sessions",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("Edição sem título"),
    sourceAssetId: uuid("source_asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    currentAssetId: uuid("current_asset_id").references(() => assets.id, { onDelete: "set null" }),
    status: editorSessionStatusEnum("status").notNull().default("editing"),
    /**
     * Cadeia de operações, em ordem. Cada item:
     * { id, type, params, assetId?, taskId?, createdAt }
     * `type` cobre operações determinísticas (crop, rotate, flip, resize,
     * adjust) e operações de IA (inpaint, upscale).
     */
    operations: jsonb("operations")
      .$type<
        Array<{
          id: string;
          type: string;
          params: Record<string, unknown>;
          assetId?: string | null;
          taskId?: string | null;
          createdAt: string;
        }>
      >()
      .notNull()
      .default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("editor_sessions_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("editor_sessions_user_created_idx").on(table.userId, table.createdAt),
    index("editor_sessions_source_asset_idx").on(table.sourceAssetId),
  ],
);

/* ============================================================
 * FASE 6 — Studio Universal (templates de configuração)
 * ============================================================ */

export const studioTemplateModeEnum = pgEnum("studio_template_mode", ["image", "video"]);

/**
 * Template do Studio Universal: guarda a configuração dos blocos, o
 * modelo escolhido e os parâmetros já normalizados pelo adaptador.
 * O prompt é recalculado no servidor a cada leitura/uso — o valor
 * persistido serve apenas como cache/inspeção.
 */
export const studioTemplates = pgTable(
  "studio_templates",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    mode: studioTemplateModeEnum("mode").notNull(),
    provider: text("provider").notNull(),
    modelId: text("model_id").notNull(),
    blocks: jsonb("blocks").notNull().default({}),
    params: jsonb("params").notNull().default({}),
    promptPreview: text("prompt_preview").notNull().default(""),
    usageCount: integer("usage_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("studio_templates_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("studio_templates_user_created_idx").on(table.userId, table.createdAt),
    index("studio_templates_model_idx").on(table.provider, table.modelId),
  ],
);

/* ============================================================
 * FASE 7 — Workflow Builder (DAG de automação)
 * ============================================================ */

export const workflowStatusEnum = pgEnum("workflow_status", [
  "draft",      // em edição
  "active",     // publicado/pronto para execução
  "archived",   // arquivado
]);

export const workflowExecutionStatusEnum = pgEnum("workflow_execution_status", [
  "pending",    // enfileirado
  "running",    // em execução
  "succeeded",  // concluído com sucesso
  "failed",     // falhou
  "canceled",   // cancelado pelo usuário
  "paused",     // pausado (aguardando retry/manual)
]);

export const nodeTypeEnum = pgEnum("node_type", [
  "generate_image",    // geração de imagem (FLUX, etc.)
  "generate_video",    // geração de vídeo (Veo, Kling, etc.)
  "upscale_image",     // upscale de imagem
  "upscale_video",     // upscale de vídeo
  "inpaint",           // inpainting/outpainting
  "lipsync",           // lip sync
  "tts",               // text-to-speech
  "motion_control",    // motion control (Kling)
  "editor",            // operação do editor (crop, rotate, etc.)
  "condition",         // branch condicional
  "parallel",          // fork/join paralelo
  "delay",             // espera
  "webhook",           // chamada HTTP externa
  "set_variable",      // define variável no contexto
]);

export const nodeStatusEnum = pgEnum("node_status", [
  "pending",
  "running",
  "succeeded",
  "failed",
  "canceled",
  "skipped",
]);

/**
 * Workflow (DAG) — definição do grafo.
 * `nodes` e `edges` são JSONB validados no servidor (validação de ciclos, tipos, handles).
 */
export const workflows = pgTable(
  "workflows",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: workflowStatusEnum("status").notNull().default("draft"),
    /** Nodes do DAG: [{ id, type, position: {x,y}, config: {...}, inputHandles: [], outputHandles: [] }] */
    nodes: jsonb("nodes")
      .$type<
        Array<{
          id: string;
          type: string;
          position: { x: number; y: number };
          config: Record<string, unknown>;
          inputHandles: string[];
          outputHandles: string[];
        }>
      >()
      .notNull()
      .default([]),
    /** Edges do DAG: [{ id, sourceNodeId, sourceHandle, targetNodeId, targetHandle }] */
    edges: jsonb("edges")
      .$type<
        Array<{
          id: string;
          sourceNodeId: string;
          sourceHandle: string;
          targetNodeId: string;
          targetHandle: string;
        }>
      >()
      .notNull()
      .default([]),
    /** Variáveis de entrada do workflow (schema para UI/form). */
    inputSchema: jsonb("input_schema")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    /** Estimativa de custo total em créditos (recalculada a cada save). */
    estimatedCredits: integer("estimated_credits").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("workflows_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("workflows_user_created_idx").on(table.userId, table.createdAt),
    index("workflows_status_idx").on(table.status),
  ],
);

/**
 * Execução de um workflow — estado runtime.
 * Guarda o snapshot do DAG no momento da execução + estado de cada node.
 */
export const workflowExecutions = pgTable(
  "workflow_executions",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    workflowId: uuid("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    workflowVersion: integer("workflow_version").notNull(),
    /** Snapshot do DAG no momento da execução (imutável). */
    nodesSnapshot: jsonb("nodes_snapshot")
      .$type<
        Array<{
          id: string;
          type: string;
          position: { x: number; y: number };
          config: Record<string, unknown>;
          inputHandles: string[];
          outputHandles: string[];
        }>
      >()
      .notNull(),
    edgesSnapshot: jsonb("edges_snapshot")
      .$type<
        Array<{
          id: string;
          sourceNodeId: string;
          sourceHandle: string;
          targetNodeId: string;
          targetHandle: string;
        }>
      >()
      .notNull(),
    /** Inputs fornecidos na execução (resolvem variáveis do workflow). */
    inputs: jsonb("inputs").$type<Record<string, unknown>>().notNull().default({}),
    /** Estado atual de cada node: { [nodeId]: { status, startedAt, completedAt, creditsUsed, output, error, retryCount } } */
    nodeStates: jsonb("node_states")
      .$type<
        Record<
          string,
          {
            status: string;
            startedAt: string | null;
            completedAt: string | null;
            creditsUsed: number | null;
            output: Record<string, unknown> | null;
            error: string | null;
            retryCount: number;
            taskId: string | null; // ref a ai_task se o node criou tarefa
          }
        >
      >()
      .notNull()
      .default({}),
    status: workflowExecutionStatusEnum("status").notNull().default("pending"),
    /** Créditos totais reservados/gastos. */
    totalCreditsReserved: integer("total_credits_reserved").notNull().default(0),
    totalCreditsUsed: integer("total_credits_used").notNull().default(0),
    /** Node atualmente em execução (para polling/UI). */
    currentNodeId: text("current_node_id"),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("workflow_executions_org_created_idx").on(table.organizationId, table.createdAt),
    index("workflow_executions_workflow_idx").on(table.workflowId),
    index("workflow_executions_status_idx").on(table.status),
  ],
);

/**
 * Logs por node de uma execução (auditoria granular).
 */
export const workflowNodeLogs = pgTable(
  "workflow_node_logs",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    executionId: uuid("execution_id")
      .notNull()
      .references(() => workflowExecutions.id, { onDelete: "cascade" }),
    nodeId: text("node_id").notNull(),
    nodeType: text("node_type").notNull(),
    level: text("level").notNull(), // "info", "warn", "error", "debug"
    message: text("message").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("workflow_node_logs_execution_idx").on(table.executionId),
    index("workflow_node_logs_node_idx").on(table.nodeId),
  ],
);

/**
 * Templates de workflow (reutilizáveis, versionados).
 */
export const workflowTemplates = pgTable(
  "workflow_templates",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category"),
    /** Mesmo formato de nodes/edges de workflow. */
    nodes: jsonb("nodes")
      .$type<
        Array<{
          id: string;
          type: string;
          position: { x: number; y: number };
          config: Record<string, unknown>;
          inputHandles: string[];
          outputHandles: string[];
        }>
      >()
      .notNull()
      .default([]),
    edges: jsonb("edges")
      .$type<
        Array<{
          id: string;
          sourceNodeId: string;
          sourceHandle: string;
          targetNodeId: string;
          targetHandle: string;
        }>
      >()
      .notNull()
      .default([]),
    inputSchema: jsonb("input_schema")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    estimatedCredits: integer("estimated_credits").notNull().default(0),
    isPublic: boolean("is_public").notNull().default(false),
    usageCount: integer("usage_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("workflow_templates_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("workflow_templates_category_idx").on(table.category),
    index("workflow_templates_public_idx").on(table.isPublic),
  ],
);

export type WorkflowTemplate = typeof workflowTemplates.$inferSelect;
export type NewWorkflowTemplate = typeof workflowTemplates.$inferInsert;

/* ============================================================
 * FASE 8 — Comércio e conteúdo
 * ============================================================ */

export const productStatusEnum = pgEnum("product_status", [
  "draft",      // em criação
  "active",     // publicado/ativo
  "archived",   // arquivado
]);

export const campaignStatusEnum = pgEnum("campaign_status", [
  "draft",
  "active",
  "paused",
  "completed",
  "archived",
]);

export const adTemplateCategoryEnum = pgEnum("ad_template_category", [
  "tiktok_shop",
  "reels",
  "shorts",
  "facebook_ads",
  "google_ads",
  "generic",
]);

export const miningSourceEnum = pgEnum("mining_source", [
  "tiktok",
  "instagram",
  "youtube",
  "amazon",
  "aliexpress",
  "manual",
]);

/**
 * Produtos para TikTok Shop / comércio.
 * Integra com personagens (character_id) para consistência visual.
 */
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    sku: text("sku"),
    priceCents: integer("price_cents"),
    currency: text("currency").notNull().default("BRL"),
    status: productStatusEnum("status").notNull().default("draft"),
    /** Link para personagem (opcional) para usar em gerações consistentes. */
    characterId: uuid("character_id").references(() => characters.id, { onDelete: "set null" }),
    /** Imagens do produto (assets). */
    imageAssetIds: jsonb("image_asset_ids").$type<string[]>().notNull().default([]),
    /** Vídeos do produto (assets). */
    videoAssetIds: jsonb("video_asset_ids").$type<string[]>().notNull().default([]),
    /** URL externa do produto (TikTok Shop, Amazon, etc.). */
    externalUrl: text("external_url"),
    /** Metadados extras (tags, categorias, specs). */
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("products_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("products_character_idx").on(table.characterId),
    index("products_status_idx").on(table.status),
  ],
);

/**
 * Campanhas comerciais — agrupam assets, produtos e workflows para uma meta.
 */
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: campaignStatusEnum("status").notNull().default("draft"),
    /** Produtos incluídos na campanha. */
    productIds: jsonb("product_ids").$type<string[]>().notNull().default([]),
    /** Workflow usado para gerar conteúdo da campanha. */
    workflowId: uuid("workflow_id").references(() => workflows.id, { onDelete: "set null" }),
    /** Orçamento em centavos. */
    budgetCents: integer("budget_cents"),
    /** Data de início/fim. */
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    /** KPIs/metas (ex: { views: 10000, ctr: 0.02, roas: 3 }). */
    targets: jsonb("targets").$type<Record<string, unknown>>().notNull().default({}),
    /** Resultados reais (preenchidos ao longo da campanha). */
    results: jsonb("results").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("campaigns_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("campaigns_status_idx").on(table.status),
    index("campaigns_workflow_idx").on(table.workflowId),
  ],
);

/**
 * Templates de anúncio — estrutura reutilizável para gerar criativos.
 */
export const adTemplates = pgTable(
  "ad_templates",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    category: adTemplateCategoryEnum("category").notNull(),
    /** Estrutura do template (JSON com slots para imagem, vídeo, texto, CTA, etc.). */
    structure: jsonb("structure").$type<{
      /** Slots de mídia: { type: "image"|"video", aspectRatio, duration?, required } */
      mediaSlots: Array<{ id: string; type: "image" | "video"; aspectRatio: string; duration?: number; required: boolean }>;
      /** Slots de texto: { id, label, maxLength, required, defaultValue? } */
      textSlots: Array<{ id: string; label: string; maxLength: number; required: boolean; defaultValue?: string }>;
      /** Slots de CTA: { id, label, urlPlaceholder } */
      ctaSlots: Array<{ id: string; label: string; urlPlaceholder: string }>;
      /** Variáveis de interpolação {{product.name}}, {{product.price}}, etc. */
      variables: string[];
    }>().notNull(),
    /** Exemplo de preenchimento (para preview). */
    exampleData: jsonb("example_data").$type<Record<string, unknown>>().notNull().default({}),
    isPublic: boolean("is_public").notNull().default(false),
    usageCount: integer("usage_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("ad_templates_org_updated_idx").on(table.organizationId, table.updatedAt),
    index("ad_templates_category_idx").on(table.category),
    index("ad_templates_public_idx").on(table.isPublic),
  ],
);

/**
 * Produtos minerados/virais — descobertos via mineração ou entrada manual.
 * Fonte declarada obrigatória (não inventamos dados).
 */
export const minedProducts = pgTable(
  "mined_products",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Nome do produto como encontrado na fonte. */
    rawName: text("raw_name").notNull(),
    /** Nome normalizado/limpo. */
    normalizedName: text("normalized_name"),
    /** Fonte da descoberta. */
    source: miningSourceEnum("source").notNull(),
    /** URL original da descoberta. */
    sourceUrl: text("source_url").notNull(),
    /** Métricas da fonte (views, likes, sales, etc. — conforme disponível). */
    sourceMetrics: jsonb("source_metrics").$type<Record<string, unknown>>().notNull().default({}),
    /** Data da coleta. */
    collectedAt: timestamp("collected_at", { withTimezone: true }).notNull().defaultNow(),
    /** Se foi promovido a produto do catálogo. */
    promotedToProductId: uuid("promoted_to_product_id").references(() => products.id, { onDelete: "set null" }),
    /** Tags para busca/filtro. */
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    /** Status de revisão. */
    reviewStatus: text("review_status").notNull().default("pending"), // pending, approved, rejected
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("mined_products_org_collected_idx").on(table.organizationId, table.collectedAt),
    index("mined_products_source_idx").on(table.source),
    index("mined_products_review_idx").on(table.reviewStatus),
    uniqueIndex("mined_products_source_url_uq").on(table.sourceUrl),
  ],
);

/**
 * Biblioteca comercial — assets aprovados para uso em campanhas.
 * Diferencia de assets gerais por ter metadados de uso comercial.
 */
export const commercialAssets = pgTable(
  "commercial_assets",
  {
    id: uuid("id").primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    /** Produto associado (opcional). */
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    /** Campanha onde foi usado (opcional). */
    campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "set null" }),
    /** Template de anúncio usado para gerar (opcional). */
    adTemplateId: uuid("ad_template_id").references(() => adTemplates.id, { onDelete: "set null" }),
    /** Tipo de uso: "hero", "carousel", "story", "reel", "thumbnail", etc. */
    usageType: text("usage_type").notNull(),
    /** Plataforma alvo: "tiktok", "instagram", "facebook", "youtube", "google", etc. */
    platform: text("platform").notNull(),
    /** Métricas de performance (preenchidas após veiculação). */
    performance: jsonb("performance").$type<Record<string, unknown>>().notNull().default({}),
    /** Aprovado para uso comercial. */
    approved: boolean("approved").notNull().default(false),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("commercial_assets_org_created_idx").on(table.organizationId, table.createdAt),
    index("commercial_assets_product_idx").on(table.productId),
    index("commercial_assets_campaign_idx").on(table.campaignId),
    index("commercial_assets_approved_idx").on(table.approved),
  ],
);

export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type CreditLedger = typeof creditLedger.$inferSelect;
export type CreditWallet = typeof creditWallet.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;
export type PaymentTransaction = typeof paymentTransactions.$inferSelect;
export type NewPaymentTransaction = typeof paymentTransactions.$inferInsert;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;
export type AITask = typeof aiTasks.$inferSelect;
export type NewAITask = typeof aiTasks.$inferInsert;
export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;
export type AIModel = typeof aiModels.$inferSelect;
export type ProviderCost = typeof providerCosts.$inferSelect;
export type GenerationResult = typeof generationResults.$inferSelect;
export type Character = typeof characters.$inferSelect;
export type NewCharacter = typeof characters.$inferInsert;
export type CharacterReference = typeof characterReferences.$inferSelect;
export type CharacterVariation = typeof characterVariations.$inferSelect;
export type ConsistencyScore = typeof consistencyScores.$inferSelect;
export type EditorSession = typeof editorSessions.$inferSelect;
export type NewEditorSession = typeof editorSessions.$inferInsert;
export type StudioTemplate = typeof studioTemplates.$inferSelect;
export type NewStudioTemplate = typeof studioTemplates.$inferInsert;
export type Workflow = typeof workflows.$inferSelect;
export type NewWorkflow = typeof workflows.$inferInsert;
export type WorkflowExecution = typeof workflowExecutions.$inferSelect;
export type NewWorkflowExecution = typeof workflowExecutions.$inferInsert;
export type WorkflowNodeLog = typeof workflowNodeLogs.$inferSelect;
export type NewWorkflowNodeLog = typeof workflowNodeLogs.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Campaign = typeof campaigns.$inferSelect;
export type NewCampaign = typeof campaigns.$inferInsert;
export type AdTemplate = typeof adTemplates.$inferSelect;
export type NewAdTemplate = typeof adTemplates.$inferInsert;
export type MinedProduct = typeof minedProducts.$inferSelect;
export type NewMinedProduct = typeof minedProducts.$inferInsert;
export type CommercialAsset = typeof commercialAssets.$inferSelect;
export type NewCommercialAsset = typeof commercialAssets.$inferInsert;
