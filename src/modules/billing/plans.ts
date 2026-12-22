import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connection";
import { plans, type Plan } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";

export interface PlanWithFeatures extends Plan {
  features: Record<string, unknown>;
}

export async function getPlan(db: Database, key: string): Promise<PlanWithFeatures | null> {
  const rows = await db.select().from(plans).where(eq(plans.key, key)).limit(1);
  return rows[0] ?? null;
}

export async function getPlanById(db: Database, id: string): Promise<PlanWithFeatures | null> {
  const rows = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listActivePlans(db: Database): Promise<PlanWithFeatures[]> {
  return db
    .select()
    .from(plans)
    .where(eq(plans.status, "active"))
    .orderBy(plans.sortOrder);
}

export async function listAllPlans(db: Database): Promise<PlanWithFeatures[]> {
  return db.select().from(plans).orderBy(plans.sortOrder);
}

export async function createPlan(
  db: Database,
  input: {
    key: string;
    name: string;
    description?: string | null;
    interval: "monthly" | "yearly";
    priceCents: number;
    currency: string;
    creditsIncluded: number;
    freeDailyLimit?: number | null;
    features: Record<string, unknown>;
    stripePriceId?: string | null;
    mercadopagoPlanId?: string | null;
    sortOrder?: number;
  },
): Promise<PlanWithFeatures> {
  const existing = await db.select().from(plans).where(eq(plans.key, input.key)).limit(1);
  if (existing.length > 0) {
    throw new AppError("CONFLICT", "Plano com esta chave já existe");
  }

  const rows = await db
    .insert(plans)
    .values({
      id: newId(),
      ...input,
      features: input.features,
    })
    .returning();

  return rows[0]!;
}

export async function updatePlan(
  db: Database,
  id: string,
  input: Partial<{
    name: string;
    description: string | null;
    priceCents: number;
    creditsIncluded: number;
    freeDailyLimit: number | null;
    features: Record<string, unknown>;
    stripePriceId: string | null;
    mercadopagoPlanId: string | null;
    status: "active" | "archived";
    sortOrder: number;
  }>,
): Promise<PlanWithFeatures> {
  const rows = await db
    .update(plans)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(plans.id, id))
    .returning();

  if (rows.length === 0) {
    throw new AppError("NOT_FOUND", "Plano não encontrado");
  }

  return rows[0]!;
}

export async function archivePlan(db: Database, id: string): Promise<void> {
  await db
    .update(plans)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(plans.id, id));
}

export function getPlanFeatures(plan: PlanWithFeatures): Record<string, unknown> {
  return plan.features ?? {};
}

export function planHasFeature(plan: PlanWithFeatures, featureKey: string): boolean {
  const features = getPlanFeatures(plan);
  return features[featureKey] === true;
}

export function getEffectiveDailyLimit(plan: PlanWithFeatures, walletDailyLimit: number | null): number | null {
  if (plan.freeDailyLimit !== null && plan.freeDailyLimit !== undefined) {
    return plan.freeDailyLimit;
  }
  return walletDailyLimit;
}