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

/**
 * Cliente Mercado Pago simplificado.
 * Em produção, usar o SDK oficial: `mercadopago`
 */
class MercadoPagoClient {
  private accessToken: string;
  private baseUrl: string;

  constructor() {
    this.accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN ?? "";
    this.baseUrl = "https://api.mercadopago.com";
    if (!this.accessToken) {
      throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
    }
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const response = await fetch(url, {
      method,
      headers: {
        "Authorization": `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Mercado Pago API error: ${response.status} ${error}`);
    }

    return response.json();
  }

  async createPreapprovalPlan(planData: {
    reason: string;
    auto_recurring: {
      frequency: number;
      frequency_type: "months" | "days";
      transaction_amount: number;
      currency_id: string;
    };
    back_url: string;
  }): Promise<{ id: string }> {
    return this.request<{ id: string }>("POST", "/preapproval_plan", planData);
  }

  async createPreapproval(preapprovalData: {
    preapproval_plan_id: string;
    payer_email: string;
    card_token_id?: string;
    back_url: string;
    reason: string;
    external_reference: string;
  }): Promise<{ id: string; init_point: string }> {
    return this.request<{ id: string; init_point: string }>("POST", "/preapproval", preapprovalData);
  }

  async getPreapproval(id: string): Promise<{
    id: string;
    status: string;
    preapproval_plan_id: string;
    payer_email: string;
    next_payment_date: string;
    date_created: string;
    last_modified: string;
    external_reference: string;
  }> {
    return this.request("GET", `/preapproval/${id}`);
  }

  async cancelPreapproval(id: string): Promise<void> {
    await this.request("PUT", `/preapproval/${id}`, { status: "cancelled" });
  }

  async getPayment(id: string): Promise<{
    id: string;
    status: string;
    status_detail: string;
    transaction_amount: number;
    currency_id: string;
    date_created: string;
    date_approved: string | null;
    external_reference: string | null;
    description: string;
    metadata: Record<string, unknown>;
  }> {
    return this.request("GET", `/v1/payments/${id}`);
  }
}

let mpClient: MercadoPagoClient | null = null;

function getMpClient(): MercadoPagoClient {
  if (!mpClient) {
    mpClient = new MercadoPagoClient();
  }
  return mpClient;
}

export function createMercadoPagoProvider(): PaymentProvider {
  return {
    name: "mercadopago",

    async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult> {
      const client = getMpClient();

      // Criar plano de preapproval se não existir
      // Em produção, cachear o plan ID por plan.key
      const plan = await client.createPreapprovalPlan({
        reason: `Assinatura ${input.plan.name}`,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: input.plan.priceCents / 100,
          currency_id: input.plan.currency,
        },
        back_url: input.successUrl,
      });

      const preapproval = await client.createPreapproval({
        preapproval_plan_id: plan.id,
        payer_email: input.customerEmail ?? "",
        back_url: input.successUrl,
        reason: `Assinatura ${input.plan.name}`,
        external_reference: input.organizationId,
      });

      return {
        sessionId: preapproval.id,
        url: preapproval.init_point,
      };
    },

    async createPortalSession(input: PortalSessionInput): Promise<PortalSessionResult> {
      // Mercado Pago não tem portal de cliente nativo como Stripe
      // Retornar URL de gerenciamento de assinaturas do MP ou página customizada
      return {
        url: `https://www.mercadopago.com.br/subscriptions?organization=${input.organizationId}`,
      };
    },

    constructWebhookEvent(payload: string | Buffer, signature: string): WebhookEvent {
      // Mercado Pago envia notificações via webhook com `topic` e `id`
      // A validação de assinatura é feita verificando o hash HMAC
      const body = typeof payload === "string" ? payload : payload.toString("utf-8");
      const data = JSON.parse(body);

      return {
        id: data.id ?? data.resource ?? "",
        type: data.topic ?? data.type ?? "unknown",
        payload: data,
        createdAt: new Date(),
      };
    },

    verifyWebhookSignature(payload: string | Buffer, signature: string): boolean {
      // Implementar validação HMAC com MERCADOPAGO_WEBHOOK_SECRET
      // Por enquanto, aceitar todas em desenvolvimento
      return process.env.NODE_ENV !== "production";
    },
  };
}

/** Helpers para mapear objetos Mercado Pago para tipos internos */
export function mapMpPreapproval(preapproval: {
  id: string;
  status: string;
  preapproval_plan_id: string;
  next_payment_date: string;
  date_created: string;
  last_modified: string;
}): SubscriptionData {
  return {
    id: preapproval.id,
    status: mapMpStatus(preapproval.status),
    currentPeriodStart: new Date(preapproval.date_created),
    currentPeriodEnd: new Date(preapproval.next_payment_date),
    cancelAtPeriodEnd: preapproval.status === "cancelled",
    canceledAt: preapproval.status === "cancelled" ? new Date(preapproval.last_modified) : null,
    trialEndsAt: null,
    planId: preapproval.preapproval_plan_id,
    metadata: {},
  };
}

export function mapMpPayment(payment: {
  id: string;
  status: string;
  status_detail: string;
  transaction_amount: number;
  currency_id: string;
  date_created: string;
  date_approved: string | null;
  external_reference: string | null;
  description: string;
  metadata: Record<string, unknown>;
}): PaymentData {
  return {
    id: payment.id,
    invoiceId: payment.external_reference,
    amountCents: Math.round(payment.transaction_amount * 100),
    currency: payment.currency_id,
    status: mapMpPaymentStatus(payment.status),
    failureCode: payment.status_detail ?? null,
    failureMessage: null,
    metadata: payment.metadata,
  };
}

function mapMpStatus(status: string): SubscriptionData["status"] {
  const map: Record<string, SubscriptionData["status"]> = {
    authorized: "active",
    pending: "incomplete",
    approved: "active",
    rejected: "canceled",
    cancelled: "canceled",
    refunded: "canceled",
    charged_back: "past_due",
  };
  return map[status] ?? "incomplete";
}

function mapMpPaymentStatus(status: string): PaymentData["status"] {
  const map: Record<string, PaymentData["status"]> = {
    approved: "succeeded",
    pending: "pending",
    rejected: "failed",
    refunded: "refunded",
    cancelled: "failed",
    charged_back: "failed",
  };
  return map[status] ?? "pending";
}

function mapMpInvoiceStatus(status: string): InvoiceData["status"] {
  const map: Record<string, InvoiceData["status"]> = {
    pending: "open",
    approved: "paid",
    rejected: "void",
    cancelled: "void",
    refunded: "void",
  };
  return map[status] ?? "open";
}