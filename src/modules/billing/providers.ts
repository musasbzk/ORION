import type { Plan } from "@/db/schema";

export interface CheckoutSessionInput {
  organizationId: string;
  plan: Plan;
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSessionResult {
  sessionId: string;
  url: string;
}

export interface PortalSessionInput {
  organizationId: string;
  returnUrl: string;
}

export interface PortalSessionResult {
  url: string;
}

export interface WebhookEvent {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface PaymentProvider {
  readonly name: "stripe" | "mercadopago";

  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult>;
  createPortalSession(input: PortalSessionInput): Promise<PortalSessionResult>;
  constructWebhookEvent(payload: string | Buffer, signature: string): WebhookEvent;
  verifyWebhookSignature(payload: string | Buffer, signature: string): boolean;
}

export interface SubscriptionData {
  id: string;
  status: "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "incomplete_expired" | "paused";
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  trialEndsAt: Date | null;
  planId: string; // provider-specific plan/price ID
  metadata: Record<string, unknown>;
}

export interface InvoiceData {
  id: string;
  subscriptionId: string | null;
  status: "draft" | "open" | "paid" | "void" | "uncollectible";
  amountCents: number;
  currency: string;
  periodStart: Date | null;
  periodEnd: Date | null;
  dueAt: Date | null;
  paidAt: Date | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  metadata: Record<string, unknown>;
}

export interface PaymentData {
  id: string;
  invoiceId: string | null;
  amountCents: number;
  currency: string;
  status: "succeeded" | "failed" | "pending" | "refunded";
  failureCode?: string | null;
  failureMessage?: string | null;
  metadata: Record<string, unknown>;
}

export function mapProviderStatusToInternal(
  provider: "stripe" | "mercadopago",
  status: string,
): "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "incomplete_expired" | "paused" {
  if (provider === "stripe") {
    const map: Record<string, "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "incomplete_expired" | "paused"> = {
      trialing: "trialing",
      active: "active",
      past_due: "past_due",
      canceled: "canceled",
      incomplete: "incomplete",
      incomplete_expired: "incomplete_expired",
      paused: "paused",
    };
    return map[status] ?? "incomplete";
  }

  // Mercado Pago status mapping
  const mpMap: Record<string, "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "incomplete_expired" | "paused"> = {
    authorized: "active",
    pending: "incomplete",
    approved: "active",
    rejected: "canceled",
    cancelled: "canceled",
    refunded: "canceled",
    charged_back: "past_due",
  };
  return mpMap[status] ?? "incomplete";
}

export function mapProviderInvoiceStatus(
  provider: "stripe" | "mercadopago",
  status: string,
): "draft" | "open" | "paid" | "void" | "uncollectible" {
  if (provider === "stripe") {
    const map: Record<string, "draft" | "open" | "paid" | "void" | "uncollectible"> = {
      draft: "draft",
      open: "open",
      paid: "paid",
      void: "void",
      uncollectible: "uncollectible",
    };
    return map[status] ?? "open";
  }

  const mpMap: Record<string, "draft" | "open" | "paid" | "void" | "uncollectible"> = {
    pending: "open",
    approved: "paid",
    rejected: "void",
    cancelled: "void",
    refunded: "void",
  };
  return mpMap[status] ?? "open";
}

export function mapProviderPaymentStatus(
  provider: "stripe" | "mercadopago",
  status: string,
): "succeeded" | "failed" | "pending" | "refunded" {
  if (provider === "stripe") {
    const map: Record<string, "succeeded" | "failed" | "pending" | "refunded"> = {
      succeeded: "succeeded",
      failed: "failed",
      pending: "pending",
      requires_action: "pending",
      refunded: "refunded",
    };
    return map[status] ?? "pending";
  }

  const mpMap: Record<string, "succeeded" | "failed" | "pending" | "refunded"> = {
    approved: "succeeded",
    pending: "pending",
    rejected: "failed",
    refunded: "refunded",
    cancelled: "failed",
  };
  return mpMap[status] ?? "pending";
}