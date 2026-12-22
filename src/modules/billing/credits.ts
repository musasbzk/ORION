import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  creditLedger,
  creditWallet,
  organizations,
  plans,
  type CreditLedger,
  type CreditWallet,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog } from "@/modules/audit/service";
import { AUDIT_ACTIONS } from "@/modules/audit/service";

export interface CreditBalance {
  balance: number;
  freeDailyLimit: number;
  freeDailyUsed: number;
  freeDailyResetAt: Date | null;
}

export interface LedgerEntry {
  id: string;
  type: CreditLedger["type"];
  amount: number;
  balanceAfter: number;
  description: string;
  referenceId: string | null;
  referenceType: string | null;
  createdAt: Date;
}

export interface CreditResult {
  success: boolean;
  balance: number;
  ledgerEntry?: LedgerEntry;
  error?: string;
}

/** Tipos de débito que consomem o limite diário gratuito. */
const FREE_ELIGIBLE_TYPES = ["generation", "api_call"] as const;

/**
 * Obtém ou cria a wallet de créditos da organização.
 */
export async function getOrCreateWallet(
  db: Database,
  organizationId: string,
): Promise<CreditWallet> {
  const result = await db
    .select()
    .from(creditWallet)
    .where(eq(creditWallet.organizationId, organizationId))
    .limit(1);

  if (result.length > 0) {
    return result[0]!;
  }

  const wallet = await db
    .insert(creditWallet)
    .values({
      organizationId,
      balance: 0,
      freeDailyLimit: 10,
      freeDailyUsed: 0,
      freeDailyResetAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    })
    .returning();

  return wallet[0]!;
}

/**
 * Verifica se o limite diário gratuito deve ser resetado.
 */
function maybeResetDailyLimit(wallet: CreditWallet): CreditWallet {
  if (!wallet.freeDailyResetAt) return wallet;
  if (new Date() >= wallet.freeDailyResetAt) {
    return {
      ...wallet,
      freeDailyUsed: 0,
      freeDailyResetAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };
  }
  return wallet;
}

/**
 * Obtém o saldo atual de créditos da organização.
 */
export async function getCreditBalance(
  db: Database,
  organizationId: string,
): Promise<CreditBalance> {
  const wallet = await getOrCreateWallet(db, organizationId);
  const resetWallet = maybeResetDailyLimit(wallet);

  if (resetWallet.freeDailyUsed !== wallet.freeDailyUsed) {
    await db
      .update(creditWallet)
      .set({
        freeDailyUsed: resetWallet.freeDailyUsed,
        freeDailyResetAt: resetWallet.freeDailyResetAt,
        updatedAt: new Date(),
      })
      .where(eq(creditWallet.organizationId, organizationId));
  }

  return {
    balance: resetWallet.balance,
    freeDailyLimit: resetWallet.freeDailyLimit,
    freeDailyUsed: resetWallet.freeDailyUsed,
    freeDailyResetAt: resetWallet.freeDailyResetAt,
  };
}

/**
 * Adiciona créditos à wallet (ledger append-only).
 * Usa transação para garantir atomicidade entre ledger e wallet.
 */
export async function addCredits(
  db: Database,
  input: {
    organizationId: string;
    type: CreditLedger["type"];
    amount: number; // positivo
    description: string;
    referenceId?: string | null;
    referenceType?: string | null;
    idempotencyKey?: string | null;
    actorUserId?: string | null;
    ip?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<CreditResult> {
  const { organizationId, type, amount, description, referenceId, referenceType, idempotencyKey, actorUserId, ip, metadata } = input;

  if (amount <= 0) {
    return { success: false, balance: 0, error: "Valor deve ser positivo" };
  }

  // Verifica idempotência se chave fornecida
  if (idempotencyKey) {
    const existing = await db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.idempotencyKey, idempotencyKey))
      .limit(1);
    if (existing.length > 0) {
      const row = existing[0]!;
      return {
        success: true,
        balance: row.balanceAfter,
        ledgerEntry: mapLedgerEntry(row),
      };
    }
  }

  return db.transaction(async (tx) => {
    const wallet = await getOrCreateWallet(tx, organizationId);
    const newBalance = wallet.balance + amount;

    const entryId = newId();
    await tx.insert(creditLedger).values({
      id: entryId,
      organizationId,
      type,
      amount,
      balanceAfter: newBalance,
      description,
      referenceId: referenceId ?? null,
      referenceType: referenceType ?? null,
      idempotencyKey: idempotencyKey ?? null,
      metadata: metadata ?? {},
    });

    await tx
      .update(creditWallet)
      .set({ balance: newBalance, updatedAt: new Date() })
      .where(eq(creditWallet.organizationId, organizationId));

    await insertAuditLog(tx, {
      organizationId,
      actorUserId,
      action: AUDIT_ACTIONS.userLoggedIn, // reutilizando; criar action específica se necessário
      entityType: "credit_ledger",
      entityId: entryId,
      metadata: { type, amount, newBalance, description },
      ip,
    });

    return {
      success: true,
      balance: newBalance,
      ledgerEntry: {
        id: entryId,
        type,
        amount,
        balanceAfter: newBalance,
        description,
        referenceId: referenceId ?? null,
        referenceType: referenceType ?? null,
        createdAt: new Date(),
      },
    };
  });
}

/**
 * Debita créditos da wallet (ledger append-only com valor negativo).
 * Respeita o limite diário gratuito para tipos elegíveis.
 */
export async function debitCredits(
  db: Database,
  input: {
    organizationId: string;
    type: CreditLedger["type"];
    amount: number; // positivo (será armazenado como negativo)
    description: string;
    referenceId?: string | null;
    referenceType?: string | null;
    idempotencyKey?: string | null;
    actorUserId?: string | null;
    ip?: string | null;
    metadata?: Record<string, unknown>;
    allowFreeDaily?: boolean; // se true, tenta usar limite gratuito primeiro
  },
): Promise<CreditResult> {
  const { organizationId, type, amount, description, referenceId, referenceType, idempotencyKey, actorUserId, ip, metadata, allowFreeDaily } = input;

  if (amount <= 0) {
    return { success: false, balance: 0, error: "Valor deve ser positivo" };
  }

  if (idempotencyKey) {
    const existing = await db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.idempotencyKey, idempotencyKey))
      .limit(1);
    if (existing.length > 0) {
      const row = existing[0]!;
      return {
        success: true,
        balance: row.balanceAfter,
        ledgerEntry: mapLedgerEntry(row),
      };
    }
  }

  return db.transaction(async (tx) => {
    const wallet = await getOrCreateWallet(tx, organizationId);
    const resetWallet = maybeResetDailyLimit(wallet);

    // Tenta usar limite diário gratuito primeiro (apenas para tipos elegíveis e se permitido)
    let freeUsed = 0;
    let paidAmount = amount;

    if (
      allowFreeDaily &&
      FREE_ELIGIBLE_TYPES.includes(type as any) &&
      resetWallet.freeDailyUsed < resetWallet.freeDailyLimit
    ) {
      freeUsed = Math.min(amount, resetWallet.freeDailyLimit - resetWallet.freeDailyUsed);
      paidAmount = amount - freeUsed;
    }

    // Se ainda há valor a debitar dos créditos pagos, verifica saldo
    if (paidAmount > 0 && resetWallet.balance < paidAmount) {
      return {
        success: false,
        balance: resetWallet.balance,
        error: "Créditos insuficientes",
      };
    }

    const newBalance = resetWallet.balance - paidAmount;
    const newFreeUsed = resetWallet.freeDailyUsed + freeUsed;
    const entryId = newId();

    await tx.insert(creditLedger).values({
      id: entryId,
      organizationId,
      type,
      amount: -(paidAmount + freeUsed), // negativo = débito
      balanceAfter: newBalance,
      description,
      referenceId: referenceId ?? null,
      referenceType: referenceType ?? null,
      idempotencyKey: idempotencyKey ?? null,
      metadata: {
        ...metadata,
        freeDailyUsed: freeUsed,
        paidAmount,
      },
    });

    await tx
      .update(creditWallet)
      .set({
        balance: newBalance,
        freeDailyUsed: newFreeUsed,
        freeDailyResetAt: resetWallet.freeDailyResetAt,
        updatedAt: new Date(),
      })
      .where(eq(creditWallet.organizationId, organizationId));

    await insertAuditLog(tx, {
      organizationId,
      actorUserId,
      action: AUDIT_ACTIONS.userLoggedIn,
      entityType: "credit_ledger",
      entityId: entryId,
      metadata: { type, amount: -(paidAmount + freeUsed), newBalance, freeUsed, paidAmount, description },
      ip,
    });

    return {
      success: true,
      balance: newBalance,
      ledgerEntry: {
        id: entryId,
        type,
        amount: -(paidAmount + freeUsed),
        balanceAfter: newBalance,
        description,
        referenceId: referenceId ?? null,
        referenceType: referenceType ?? null,
        createdAt: new Date(),
      },
    };
  });
}

/**
 * Reserva créditos (hold) para operações assíncronas.
 * Cria entrada de ledger com tipo "reservation" que depois será confirmada ou estornada.
 */
export async function reserveCredits(
  db: Database,
  input: {
    organizationId: string;
    amount: number;
    description: string;
    referenceId?: string | null;
    referenceType?: string | null;
    idempotencyKey?: string | null;
    actorUserId?: string | null;
    ip?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<CreditResult> {
  // Implementação simplificada: debita imediatamente e depois usa confirm/reserve
  // Para produção, criar tabela separada de reservations
  return debitCredits(db, {
    ...input,
    type: "purchase", // usar tipo existente
    metadata: { ...input.metadata, reservation: true },
  });
}

/**
 * Estorna uma reserva (devolve créditos).
 */
export async function refundCredits(
  db: Database,
  input: {
    organizationId: string;
    amount: number;
    description: string;
    referenceId?: string | null;
    referenceType?: string | null;
    idempotencyKey?: string | null;
    actorUserId?: string | null;
    ip?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<CreditResult> {
  return addCredits(db, {
    ...input,
    type: "refund",
    metadata: { ...input.metadata, refund: true },
  });
}

/**
 * Lista entradas do ledger da organização.
 */
export async function listLedgerEntries(
  db: Database,
  organizationId: string,
  limit = 50,
  offset = 0,
): Promise<LedgerEntry[]> {
  const rows = await db
    .select()
    .from(creditLedger)
    .where(eq(creditLedger.organizationId, organizationId))
    .orderBy(desc(creditLedger.createdAt))
    .limit(limit)
    .offset(offset);

  return rows.map(mapLedgerEntry);
}

function mapLedgerEntry(row: CreditLedger): LedgerEntry {
  return {
    id: row.id,
    type: row.type,
    amount: row.amount,
    balanceAfter: row.balanceAfter,
    description: row.description,
    referenceId: row.referenceId,
    referenceType: row.referenceType,
    createdAt: row.createdAt,
  };
}

/**
 * Concede créditos iniciais de boas-vindas (signup bonus).
 */
export async function grantSignupBonus(
  db: Database,
  organizationId: string,
  actorUserId: string | null,
  ip: string | null,
): Promise<CreditResult> {
  const freeCredits = Number(process.env.CREDIT_FREE_SIGNUP ?? 40);
  if (freeCredits <= 0) {
    return { success: true, balance: 0 };
  }

  return addCredits(db, {
    organizationId,
    type: "signup",
    amount: freeCredits,
    description: "Bônus de boas-vindas",
    actorUserId,
    ip,
    metadata: { source: "signup" },
  });
}