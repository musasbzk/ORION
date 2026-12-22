import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  subscriptions,
  plans,
  type Subscription,
  type Plan,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";

export interface SubscriptionWithPlan extends Subscription {
  plan: Plan;
}

export async function getSubscription(db: Database, organizationId: string): Promise<SubscriptionWithPlan | null> {
  const rows = await db
    .select({
      subscription: subscriptions,
      plan: plans,
    })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);

  if (rows.length === 0) return null;

  const row = rows[0]!;
  return { ...row.subscription, plan: row.plan };
}

export async function getSubscriptionByStripeId(db: Database, stripeSubscriptionId: string): Promise<Subscription | null> {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getSubscriptionByMpId(db: Database, mpSubscriptionId: string): Promise<Subscription | null> {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.mercadopagoSubscriptionId, mpSubscriptionId))
    .limit(1);
  return rows[0] ?? null;
}

export async function createSubscription(
  db: Database,
  input: {
    organizationId: string;
    planId: string;
    stripeSubscriptionId?: string | null;
    mercadopagoSubscriptionId?: string | null;
    status: Subscription["status"];
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd?: boolean;
    trialEndsAt?: Date | null;
    metadata?: Record<string, unknown>;
  },
): Promise<Subscription> {
  const existing = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, input.organizationId))
    .limit(1);

  if (existing.length > 0) {
    throw new AppError("CONFLICT", "Organização já possui assinatura ativa");
  }

  const rows = await db
    .insert(subscriptions)
    .values({
      id: newId(),
      ...input,
      metadata: input.metadata ?? {},
    })
    .returning();

  return rows[0]!;
}

export async function updateSubscription(
  db: Database,
  organizationId: string,
  input: Partial<{
    planId: string;
    status: Subscription["status"];
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    canceledAt: Date | null;
    trialEndsAt: Date | null;
    stripeSubscriptionId: string | null;
    mercadopagoSubscriptionId: string | null;
    metadata: Record<string, unknown>;
  }>,
): Promise<Subscription> {
  const rows = await db
    .update(subscriptions)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(subscriptions.organizationId, organizationId))
    .returning();

  if (rows.length === 0) {
    throw new AppError("NOT_FOUND", "Assinatura não encontrada");
  }

  return rows[0]!;
}

export async function cancelSubscription(
  db: Database,
  organizationId: string,
  atPeriodEnd = true,
): Promise<Subscription> {
  return updateSubscription(db, organizationId, {
    cancelAtPeriodEnd: atPeriodEnd,
    canceledAt: atPeriodEnd ? null : new Date(),
    status: atPeriodEnd ? "active" : "canceled",
  });
}

export async function resumeSubscription(db: Database, organizationId: string): Promise<Subscription> {
  return updateSubscription(db, organizationId, {
    cancelAtPeriodEnd: false,
    canceledAt: null,
    status: "active",
  });
}

export function isSubscriptionActive(sub: Subscription | null): boolean {
  if (!sub) return false;
  return ["trialing", "active"].includes(sub.status);
}

export function isSubscriptionPastDue(sub: Subscription | null): boolean {
  if (!sub) return false;
  return sub.status === "past_due";
}

export function subscriptionEndsAt(sub: Subscription | null): Date | null {
  if (!sub) return null;
  return sub.currentPeriodEnd;
}