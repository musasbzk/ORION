import Stripe from "stripe";
import type {
  PaymentProvider,
  CheckoutSessionInput,
  CheckoutSessionResult,
  PortalSessionInput,
  PortalSessionResult,
  WebhookEvent,
  SubscriptionData,
  InvoiceData,
  PaymentData,
} from "./providers";

export function createStripeProvider(): PaymentProvider {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY não configurada");
  }

  const stripe = new Stripe(secretKey, {
    apiVersion: "2026-10-28.endive",
    typescript: true,
  });

  return {
    name: "stripe",

    async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult> {
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        customer_email: input.customerEmail,
        line_items: [
          {
            price: input.plan.stripePriceId!,
            quantity: 1,
          },
        ],
        metadata: {
          organization_id: input.organizationId,
          plan_key: input.plan.key,
          ...input.metadata,
        },
        subscription_data: {
          metadata: {
            organization_id: input.organizationId,
            plan_key: input.plan.key,
          },
        },
        allow_promotion_codes: true,
        billing_address_collection: "required",
      });

      if (!session.id || !session.url) {
        throw new Error("Falha ao criar sessão de checkout Stripe");
      }

      return { sessionId: session.id, url: session.url };
    },

    async createPortalSession(input: PortalSessionInput): Promise<PortalSessionResult> {
      // Buscar customer ID da organização
      // Isso seria buscado do banco; aqui assumimos que vem no metadata ou configuração
      const session = await stripe.billingPortal.sessions.create({
        customer: input.organizationId, // temporário - precisa buscar o customer ID real
        return_url: input.returnUrl,
      });

      return { url: session.url };
    },

    constructWebhookEvent(payload: string | Buffer, signature: string): WebhookEvent {
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!webhookSecret) {
        throw new Error("STRIPE_WEBHOOK_SECRET não configurado");
      }

      const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
      return {
        id: event.id,
        type: event.type,
        payload: event.data.object as unknown as Record<string, unknown>,
        createdAt: new Date(event.created * 1000),
      };
    },

    verifyWebhookSignature(payload: string | Buffer, signature: string): boolean {
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!webhookSecret) return false;

      try {
        stripe.webhooks.constructEvent(payload, signature, webhookSecret);
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** Helpers para mapear objetos Stripe para tipos internos */
export function mapStripeSubscription(sub: Stripe.Subscription): SubscriptionData {
  const s = sub as unknown as {
    id: string;
    status: string;
    current_period_start: number;
    current_period_end: number;
    cancel_at_period_end: boolean;
    canceled_at: number | null;
    trial_end: number | null;
    items: { data: Array<{ price: { id: string } }> };
    metadata: Record<string, unknown>;
  };
  return {
    id: s.id,
    status: mapStripeStatus(s.status),
    currentPeriodStart: new Date(s.current_period_start * 1000),
    currentPeriodEnd: new Date(s.current_period_end * 1000),
    cancelAtPeriodEnd: s.cancel_at_period_end,
    canceledAt: s.canceled_at ? new Date(s.canceled_at * 1000) : null,
    trialEndsAt: s.trial_end ? new Date(s.trial_end * 1000) : null,
    planId: s.items.data[0]?.price.id ?? "",
    metadata: s.metadata as Record<string, unknown>,
  };
}

export function mapStripeInvoice(inv: Stripe.Invoice): InvoiceData {
  const i = inv as unknown as {
    id: string;
    subscription: string | null;
    status: string;
    amount_due: number;
    currency: string;
    period_start: number | null;
    period_end: number | null;
    due_date: number | null;
    status_transitions: { paid_at: number | null } | null;
    hosted_invoice_url: string | null;
    invoice_pdf: string | null;
    metadata: Record<string, unknown>;
  };
  return {
    id: i.id,
    subscriptionId: i.subscription ?? null,
    status: mapStripeInvoiceStatus(i.status ?? ""),
    amountCents: i.amount_due,
    currency: i.currency.toUpperCase(),
    periodStart: i.period_start ? new Date(i.period_start * 1000) : null,
    periodEnd: i.period_end ? new Date(i.period_end * 1000) : null,
    dueAt: i.due_date ? new Date(i.due_date * 1000) : null,
    paidAt: i.status_transitions?.paid_at ? new Date(i.status_transitions.paid_at * 1000) : null,
    hostedInvoiceUrl: i.hosted_invoice_url,
    invoicePdfUrl: i.invoice_pdf,
    metadata: i.metadata as Record<string, unknown>,
  };
}

export function mapStripePaymentIntent(pi: Stripe.PaymentIntent): PaymentData {
  const p = pi as unknown as {
    id: string;
    invoice: string | null;
    amount: number;
    currency: string;
    status: string;
    last_payment_error: { code: string; message: string } | null;
    metadata: Record<string, unknown>;
  };
  return {
    id: p.id,
    invoiceId: p.invoice ?? null,
    amountCents: p.amount,
    currency: p.currency.toUpperCase(),
    status: mapStripePaymentStatus(p.status),
    failureCode: p.last_payment_error?.code ?? null,
    failureMessage: p.last_payment_error?.message ?? null,
    metadata: p.metadata as Record<string, unknown>,
  };
}

function mapStripeStatus(status: Stripe.Subscription.Status): SubscriptionData["status"] {
  const map: Record<Stripe.Subscription.Status, SubscriptionData["status"]> = {
    trialing: "trialing",
    active: "active",
    past_due: "past_due",
    canceled: "canceled",
    incomplete: "incomplete",
    incomplete_expired: "incomplete_expired",
    paused: "paused",
    unpaid: "past_due",
  };
  return map[status] ?? "incomplete";
}

function mapStripeInvoiceStatus(status: string): InvoiceData["status"] {
  const map: Record<string, InvoiceData["status"]> = {
    draft: "draft",
    open: "open",
    paid: "paid",
    void: "void",
    uncollectible: "uncollectible",
  };
  return map[status] ?? "open";
}

function mapStripePaymentStatus(status: Stripe.PaymentIntent.Status): PaymentData["status"] {
  const map: Record<Stripe.PaymentIntent.Status, PaymentData["status"]> = {
    succeeded: "succeeded",
    processing: "pending",
    requires_payment_method: "failed",
    requires_confirmation: "pending",
    requires_action: "pending",
    canceled: "failed",
    requires_capture: "pending",
  };
  return map[status] ?? "pending";
}