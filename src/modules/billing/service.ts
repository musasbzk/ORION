import type { Database } from "@/db/connection";
import {
  organizations,
  organizationsBilling,
  creditWallet,
  invoices,
  paymentTransactions,
  webhookEvents,
  type Invoice,
  type PaymentTransaction,
  type NewInvoice,
  type NewPaymentTransaction,
} from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import {
  getPlan,
  listActivePlans,
  type PlanWithFeatures,
} from "./plans";
import {
  getSubscription,
  createSubscription,
  updateSubscription,
  cancelSubscription,
  type SubscriptionWithPlan,
} from "./subscriptions";
import {
  addCredits,
  debitCredits,
  getCreditBalance,
  grantSignupBonus,
} from "./credits";
import type { PaymentProvider } from "./providers";
import { createStripeProvider } from "./stripe";
import { createMercadoPagoProvider } from "./mercadopago";

export type ProviderName = "stripe" | "mercadopago";

function getProvider(name: ProviderName): PaymentProvider {
  switch (name) {
    case "stripe":
      return createStripeProvider();
    case "mercadopago":
      return createMercadoPagoProvider();
    default:
      throw new Error(`Provedor de pagamento desconhecido: ${name}`);
  }
}

export interface BillingContext {
  db: Database;
  organizationId: string;
  actorUserId: string;
  ip: string | null;
}

export async function getBillingSummary(ctx: BillingContext) {
  const { db, organizationId } = ctx;

  const [wallet, subscription, plan] = await Promise.all([
    getCreditBalance(db, organizationId),
    getSubscription(db, organizationId),
    getPlan(db, "free"), // plano padrão
  ]);

  return {
    credits: wallet,
    subscription,
    currentPlan: subscription?.plan ?? plan,
  };
}

export async function listInvoices(
  db: Database,
  organizationId: string,
  limit = 20,
  offset = 0,
): Promise<Invoice[]> {
  return db
    .select()
    .from(invoices)
    .where(eq(invoices.organizationId, organizationId))
    .orderBy(desc(invoices.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function listPaymentTransactions(
  db: Database,
  organizationId: string,
  limit = 50,
  offset = 0,
): Promise<PaymentTransaction[]> {
  return db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.organizationId, organizationId))
    .orderBy(desc(paymentTransactions.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function createCheckoutSession(
  ctx: BillingContext,
  input: {
    planKey: string;
    provider: ProviderName;
    successUrl: string;
    cancelUrl: string;
  },
): Promise<{ sessionId: string; url: string }> {
  const { db, organizationId, actorUserId, ip } = ctx;

  const plan = await getPlan(db, input.planKey);
  if (!plan) {
    throw new Error("Plano não encontrado");
  }

  const provider = getProvider(input.provider);
  const result = await provider.createCheckoutSession({
    organizationId,
    plan,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    metadata: {
      actor_user_id: actorUserId,
    },
  });

  await insertAuditLog(db, {
    organizationId,
    actorUserId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica
    entityType: "checkout_session",
    entityId: result.sessionId,
    metadata: { planKey: input.planKey, provider: input.provider },
    ip,
  });

  return result;
}

export async function createPortalSession(
  ctx: BillingContext,
  input: {
    provider: ProviderName;
    returnUrl: string;
  },
): Promise<{ url: string }> {
  const { db, organizationId, actorUserId, ip } = ctx;

  const provider = getProvider(input.provider);
  const result = await provider.createPortalSession({
    organizationId,
    returnUrl: input.returnUrl,
  });

  await insertAuditLog(db, {
    organizationId,
    actorUserId,
    action: AUDIT_ACTIONS.userLoggedIn,
    entityType: "portal_session",
    metadata: { provider: input.provider },
    ip,
  });

  return result;
}

/** Processa webhook do Stripe */
export async function processStripeWebhook(
  db: Database,
  rawPayload: string,
  signature: string,
): Promise<void> {
  const provider = createStripeProvider();
  const event = provider.constructWebhookEvent(rawPayload, signature);

  // Idempotência: verifica se já processou este evento
  const existing = await db
    .select()
    .from(webhookEvents)
    .where(and(eq(webhookEvents.provider, "stripe"), eq(webhookEvents.eventId, event.id)))
    .limit(1);

  if (existing.length > 0) {
    logger.info("webhook.duplicate", { provider: "stripe", eventId: event.id });
    return;
  }

  await db.insert(webhookEvents).values({
    id: newId(),
    provider: "stripe",
    eventId: event.id,
    eventType: event.type,
    payload: event.payload,
    status: "received",
  });

  // Processar baseado no tipo
  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleStripeCheckoutCompleted(db, event.payload);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await handleStripeSubscriptionUpdated(db, event.payload);
        break;
      case "customer.subscription.deleted":
        await handleStripeSubscriptionDeleted(db, event.payload);
        break;
      case "invoice.payment_succeeded":
        await handleStripeInvoicePaid(db, event.payload);
        break;
      case "invoice.payment_failed":
        await handleStripeInvoiceFailed(db, event.payload);
        break;
      case "payment_intent.succeeded":
        await handleStripePaymentSucceeded(db, event.payload);
        break;
      case "payment_intent.payment_failed":
        await handleStripePaymentFailed(db, event.payload);
        break;
      default:
        logger.info("webhook.unhandled", { provider: "stripe", type: event.type });
    }

    await db
      .update(webhookEvents)
      .set({ status: "processed", processedAt: new Date() })
      .where(and(eq(webhookEvents.provider, "stripe"), eq(webhookEvents.eventId, event.id)));
  } catch (error) {
    await db
      .update(webhookEvents)
      .set({ status: "failed", errorMessage: error instanceof Error ? error.message : String(error) })
      .where(and(eq(webhookEvents.provider, "stripe"), eq(webhookEvents.eventId, event.id)));
    throw error;
  }
}

/** Processa webhook do Mercado Pago */
export async function processMercadoPagoWebhook(
  db: Database,
  event: {
    id: string;
    type: string;
    payload: Record<string, unknown>;
  },
): Promise<void> {
  const existing = await db
    .select()
    .from(webhookEvents)
    .where(and(eq(webhookEvents.provider, "mercadopago"), eq(webhookEvents.eventId, event.id)))
    .limit(1);

  if (existing.length > 0) {
    logger.info("webhook.duplicate", { provider: "mercadopago", eventId: event.id });
    return;
  }

  await db.insert(webhookEvents).values({
    id: newId(),
    provider: "mercadopago",
    eventId: event.id,
    eventType: event.type,
    payload: event.payload,
    status: "received",
  });

  try {
    // Mercado Pago envia notificações com topic e resource ID
    // Precisa buscar o recurso completo via API
    logger.info("webhook.received", { provider: "mercadopago", type: event.type, payload: event.payload });

    await db
      .update(webhookEvents)
      .set({ status: "processed", processedAt: new Date() })
      .where(and(eq(webhookEvents.provider, "mercadopago"), eq(webhookEvents.eventId, event.id)));
  } catch (error) {
    await db
      .update(webhookEvents)
      .set({ status: "failed", errorMessage: error instanceof Error ? error.message : String(error) })
      .where(and(eq(webhookEvents.provider, "mercadopago"), eq(webhookEvents.eventId, event.id)));
    throw error;
  }
}

/** Handlers Stripe específicos */
async function handleStripeCheckoutCompleted(db: Database, payload: Record<string, unknown>) {
  const session = payload as {
    subscription: string;
    customer: string;
    metadata: { organization_id: string; plan_key: string };
  };

  const organizationId = session.metadata?.organization_id;
  const planKey = session.metadata?.plan_key;

  if (!organizationId || !planKey) return;

  const plan = await getPlan(db, planKey);
  if (!plan) return;

  // Criar/atualizar assinatura
  await createSubscription(db, {
    organizationId,
    planId: plan.id,
    stripeSubscriptionId: session.subscription,
    status: "active",
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    metadata: { stripeCustomerId: session.customer },
  });

  // Conceder créditos do plano
  if (plan.creditsIncluded > 0) {
    await addCredits(db, {
      organizationId,
      type: "subscription",
      amount: plan.creditsIncluded,
      description: `Créditos do plano ${plan.name}`,
      referenceId: session.subscription,
      referenceType: "subscription",
      idempotencyKey: `stripe:credits:${session.subscription}:${planKey}`,
    });
  }

  logger.info("stripe.checkout_completed", { organizationId, planKey, subscriptionId: session.subscription });
}

async function handleStripeSubscriptionUpdated(db: Database, payload: Record<string, unknown>) {
  const sub = payload as {
    id: string;
    status: string;
    current_period_start: number;
    current_period_end: number;
    cancel_at_period_end: boolean;
    canceled_at: number | null;
    trial_end: number | null;
    metadata: { organization_id: string };
  };

  const organizationId = sub.metadata?.organization_id;
  if (!organizationId) return;

  await updateSubscription(db, organizationId, {
    status: sub.status as any,
    currentPeriodStart: new Date(sub.current_period_start * 1000),
    currentPeriodEnd: new Date(sub.current_period_end * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null,
    trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
  });

  logger.info("stripe.subscription_updated", { organizationId, subscriptionId: sub.id, status: sub.status });
}

async function handleStripeSubscriptionDeleted(db: Database, payload: Record<string, unknown>) {
  const sub = payload as { id: string; metadata: { organization_id: string } };
  const organizationId = sub.metadata?.organization_id;
  if (!organizationId) return;

  await cancelSubscription(db, organizationId, false);
  logger.info("stripe.subscription_deleted", { organizationId, subscriptionId: sub.id });
}

async function handleStripeInvoicePaid(db: Database, payload: Record<string, unknown>) {
  const inv = payload as {
    id: string;
    subscription: string | null;
    amount_due: number;
    currency: string;
    status: string;
    period_start: number | null;
    period_end: number | null;
    due_date: number | null;
    status_transitions: { paid_at: number | null } | null;
    hosted_invoice_url: string | null;
    invoice_pdf: string | null;
    metadata: Record<string, unknown>;
  };

  const organizationId = inv.metadata?.organization_id as string;
  if (!organizationId) return;

  const invoiceValues = {
    id: newId(),
    organizationId,
    stripeInvoiceId: inv.id,
    status: "paid" as const,
    amountCents: inv.amount_due,
    currency: inv.currency.toUpperCase(),
    creditsGranted: 0,
    periodStart: inv.period_start ? new Date(inv.period_start * 1000) : null,
    periodEnd: inv.period_end ? new Date(inv.period_end * 1000) : null,
    dueAt: inv.due_date ? new Date(inv.due_date * 1000) : null,
    paidAt: inv.status_transitions?.paid_at ? new Date(inv.status_transitions.paid_at * 1000) : new Date(),
    hostedInvoiceUrl: inv.hosted_invoice_url,
    invoicePdfUrl: inv.invoice_pdf,
    metadata: inv.metadata,
  } satisfies typeof invoices.$inferInsert;
  await db.insert(invoices).values(invoiceValues);

  logger.info("stripe.invoice_paid", { organizationId, invoiceId: inv.id, amount: inv.amount_due });
}

async function handleStripeInvoiceFailed(db: Database, payload: Record<string, unknown>) {
  const inv = payload as { id: string; amount_due: number; currency: string; metadata: Record<string, unknown> };
  const organizationId = inv.metadata?.organization_id as string;
  if (!organizationId) return;

  const invoiceValues = {
    id: newId(),
    organizationId,
    stripeInvoiceId: inv.id,
    status: "open" as const,
    amountCents: inv.amount_due,
    currency: inv.currency.toUpperCase(),
    creditsGranted: 0,
    metadata: inv.metadata,
  } satisfies typeof invoices.$inferInsert;
  await db.insert(invoices).values(invoiceValues);

  logger.warn("stripe.invoice_failed", { organizationId, invoiceId: inv.id });
}

async function handleStripePaymentSucceeded(db: Database, payload: Record<string, unknown>) {
  const pi = payload as {
    id: string;
    amount: number;
    currency: string;
    invoice: string | null;
    metadata: Record<string, unknown>;
  };

  const organizationId = pi.metadata?.organization_id as string;
  if (!organizationId) return;

  const paymentValues = {
    id: newId(),
    organizationId,
    invoiceId: pi.invoice ?? null,
    provider: "stripe" as const,
    providerPaymentId: pi.id,
    amountCents: pi.amount,
    currency: pi.currency.toUpperCase(),
    status: "succeeded" as const,
    metadata: pi.metadata,
  } satisfies typeof paymentTransactions.$inferInsert;
  await db.insert(paymentTransactions).values(paymentValues);

  logger.info("stripe.payment_succeeded", { organizationId, paymentId: pi.id, amount: pi.amount });
}

async function handleStripePaymentFailed(db: Database, payload: Record<string, unknown>) {
  const pi = payload as {
    id: string;
    amount: number;
    currency: string;
    last_payment_error: { code: string; message: string } | null;
    metadata: Record<string, unknown>;
  };

  const organizationId = pi.metadata?.organization_id as string;
  if (!organizationId) return;

  const paymentValues = {
    id: newId(),
    organizationId,
    provider: "stripe" as const,
    providerPaymentId: pi.id,
    amountCents: pi.amount,
    currency: pi.currency.toUpperCase(),
    status: "failed" as const,
    failureCode: pi.last_payment_error?.code ?? null,
    failureMessage: pi.last_payment_error?.message ?? null,
    metadata: pi.metadata,
  } satisfies typeof paymentTransactions.$inferInsert;
  await db.insert(paymentTransactions).values(paymentValues);

  logger.warn("stripe.payment_failed", { organizationId, paymentId: pi.id, error: pi.last_payment_error });
}

/** Concede créditos recorrentes da assinatura (ex: renovação mensal) */
export async function grantSubscriptionCredits(
  ctx: BillingContext,
  subscriptionId: string,
): Promise<void> {
  const { db, organizationId, actorUserId, ip } = ctx;

  const sub = await getSubscription(db, organizationId);
  if (!sub || sub.id !== subscriptionId) return;

  const plan = sub.plan;
  if (plan.creditsIncluded <= 0) return;

  await addCredits(db, {
    organizationId,
    type: "subscription",
    amount: plan.creditsIncluded,
    description: `Renovação do plano ${plan.name}`,
    referenceId: subscriptionId,
    referenceType: "subscription",
    idempotencyKey: `subscription_renewal:${subscriptionId}:${Date.now()}`,
    actorUserId,
    ip,
  });
}