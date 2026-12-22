import { and, desc, eq, isNull, ne } from "drizzle-orm";
import type { Database } from "@/db/connection";
import { withContext } from "@/db/context";
import {
  emailVerifications,
  memberships,
  organizations,
  passwordResets,
  sessions,
  users,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { uniqueSlug } from "@/lib/slug";
import { AUDIT_ACTIONS, insertAuditLog } from "@/modules/audit/service";
import { grantSignupBonus } from "@/modules/billing/credits";
import { isRoleKey, permissionsForRole, type PermissionKey, type RoleKey } from "@/modules/org/permissions";
import { hashPassword, verifyPassword } from "./password";
import {
  EMAIL_TOKEN_TTL_MS,
  RESET_TOKEN_TTL_MS,
  generateToken,
  hashToken,
  sessionExpiry,
} from "./tokens";
import type { RegisterInput } from "./validation";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  theme: string;
  locale: string;
  createdAt: Date;
}

export interface PublicOrganization {
  id: string;
  name: string;
  slug: string;
  planKey: string;
  createdAt: Date;
}

export interface SessionContext {
  user: PublicUser;
  organization: PublicOrganization;
  roleKey: RoleKey;
  permissions: PermissionKey[];
  sessionId: string;
  sessionExpiresAt: Date;
}

export interface RequestMeta {
  ip?: string | null;
  userAgent?: string | null;
}

type UserRow = typeof users.$inferSelect;
type OrganizationRow = typeof organizations.$inferSelect;

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatarUrl,
    emailVerifiedAt: row.emailVerifiedAt,
    theme: row.theme,
    locale: row.locale,
    createdAt: row.createdAt,
  };
}

function toPublicOrganization(row: OrganizationRow): PublicOrganization {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    planKey: row.planKey,
    createdAt: row.createdAt,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

let dummyHashPromise: Promise<string> | null = null;

/** Hash descartável para manter tempo de resposta parecido quando o e-mail não existe. */
async function dummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword("orion-timing-equalizer-placeholder");
  }
  return dummyHashPromise;
}

export interface RegisterResult {
  user: PublicUser;
  organization: PublicOrganization;
  verificationToken: string;
}

export async function registerUser(
  db: Database,
  input: RegisterInput,
  meta: RequestMeta = {},
): Promise<RegisterResult> {
  const email = normalizeEmail(input.email);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.emailNormalized, email))
    .limit(1);

  if (existing.length > 0) {
    throw new AppError("EMAIL_IN_USE", "Este e-mail já está cadastrado. Tente entrar.");
  }

  const passwordHash = await hashPassword(input.password);

  const userId = newId();
  const organizationId = newId();
  const membershipId = newId();
  const verificationId = newId();
  const organizationName = input.organizationName?.trim() || `Workspace de ${input.name.split(" ")[0]}`;
  const verificationToken = generateToken();

  try {
    await withContext(db, { organizationId, userId }, async (tx) => {
      await tx.insert(users).values({
        id: userId,
        email: input.email.trim(),
        emailNormalized: email,
        name: input.name.trim(),
        passwordHash,
      });

      await tx.insert(organizations).values({
        id: organizationId,
        name: organizationName,
        slug: uniqueSlug(organizationName),
        planKey: "free",
      });

      await tx.insert(memberships).values({
        id: membershipId,
        organizationId,
        userId,
        roleKey: "owner",
        status: "active",
      });

      await tx.insert(emailVerifications).values({
        id: verificationId,
        userId,
        tokenHash: hashToken(verificationToken),
        expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
      });

      await insertAuditLog(tx, {
        organizationId,
        actorUserId: userId,
        action: AUDIT_ACTIONS.userRegistered,
        entityType: "organization",
        entityId: organizationId,
        ip: meta.ip ?? null,
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("EMAIL_IN_USE", "Este e-mail já está cadastrado. Tente entrar.");
    }
    throw error;
  }

  const [userRow, orgRow] = await withContext(
    db,
    { organizationId, userId },
    async (tx) => {
      const usersResult = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      const orgsResult = await tx
        .select()
        .from(organizations)
        .where(eq(organizations.id, organizationId))
        .limit(1);
      return [usersResult, orgsResult] as const;
    },
  );

  const user = userRow[0];
  const organization = orgRow[0];
  if (!user || !organization) {
    throw new AppError("INTERNAL", "Não foi possível concluir o cadastro.");
  }

  // Bônus de boas-vindas (free tier). Uma falha aqui não pode derrubar o cadastro.
  try {
    await withContext(db, { organizationId, userId }, (tx) =>
      grantSignupBonus(tx, organizationId, userId, meta.ip ?? null),
    );
  } catch (error) {
    logger.error("signup.bonus_failed", {
      organizationId,
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return { user: toPublicUser(user), organization: toPublicOrganization(organization), verificationToken };
}

export interface LoginResult {
  user: PublicUser;
  token: string;
  sessionId: string;
  expiresAt: Date;
}

export async function authenticateUser(
  db: Database,
  emailRaw: string,
  password: string,
  meta: RequestMeta = {},
): Promise<LoginResult> {
  const email = normalizeEmail(emailRaw);

  const rows = await db.select().from(users).where(eq(users.emailNormalized, email)).limit(1);
  const user = rows[0];

  if (!user || user.deletedAt) {
    await verifyPassword(password, await dummyHash());
    logger.warn("auth.login_failed", { email, ip: meta.ip ?? null, reason: "unknown_user" });
    throw new AppError("INVALID_CREDENTIALS", "E-mail ou senha inválidos.");
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    logger.warn("auth.login_failed", { email, ip: meta.ip ?? null, reason: "bad_password" });
    throw new AppError("INVALID_CREDENTIALS", "E-mail ou senha inválidos.");
  }

  if (!user.emailVerifiedAt) {
    throw new AppError(
      "EMAIL_NOT_VERIFIED",
      "Confirme seu e-mail antes de entrar. Use o link enviado no cadastro.",
    );
  }

  const token = generateToken();
  const sessionId = newId();
  const expiresAt = sessionExpiry();

  await db.insert(sessions).values({
    id: sessionId,
    userId: user.id,
    tokenHash: hashToken(token),
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
    expiresAt,
    lastUsedAt: new Date(),
  });

  await db.update(users).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));

  return { user: toPublicUser(user), token, sessionId, expiresAt };
}

export async function getSessionContext(db: Database, token: string | null): Promise<SessionContext | null> {
  if (!token) return null;

  const rows = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, hashToken(token)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const { session, user } = row;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (user.deletedAt) return null;
  if (!user.emailVerifiedAt) return null;

  // Atualiza "último uso" no máximo a cada 5 minutos para não escrever em toda requisição.
  if (Date.now() - session.lastUsedAt.getTime() > 5 * 60_000) {
    await db.update(sessions).set({ lastUsedAt: new Date() }).where(eq(sessions.id, session.id));
  }

  const membershipRows = await withContext(db, { userId: user.id }, async (tx) =>
    tx
      .select({ membership: memberships, organization: organizations })
      .from(memberships)
      .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
      .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")))
      .orderBy(desc(memberships.joinedAt))
      .limit(1),
  );

  const membershipRow = membershipRows[0];
  if (!membershipRow) {
    logger.error("auth.membership_missing", { userId: user.id, sessionId: session.id });
    return null;
  }

  const { membership, organization } = membershipRow;
  const roleKey: RoleKey = isRoleKey(membership.roleKey) ? membership.roleKey : "viewer";

  return {
    user: toPublicUser(user),
    organization: toPublicOrganization(organization),
    roleKey,
    permissions: permissionsForRole(roleKey),
    sessionId: session.id,
    sessionExpiresAt: session.expiresAt,
  };
}

export async function revokeSessionByToken(db: Database, token: string): Promise<boolean> {
  const result = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id });

  return result.length > 0;
}

export async function revokeSessionById(
  db: Database,
  userId: string,
  sessionId: string,
): Promise<boolean> {
  const result = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id });

  return result.length > 0;
}

export async function revokeAllSessions(
  db: Database,
  userId: string,
  exceptSessionId?: string,
): Promise<number> {
  const result = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        exceptSessionId ? ne(sessions.id, exceptSessionId) : undefined,
      ),
    )
    .returning({ id: sessions.id });

  return result.length;
}

export interface SessionSummary {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  current: boolean;
}

export async function listSessions(
  db: Database,
  userId: string,
  currentSessionId: string,
): Promise<SessionSummary[]> {
  const rows = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .orderBy(desc(sessions.createdAt))
    .limit(50);

  return rows
    .filter((row) => row.expiresAt.getTime() > Date.now())
    .map((row) => ({
      id: row.id,
      ip: row.ip,
      userAgent: row.userAgent,
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
      expiresAt: row.expiresAt,
      current: row.id === currentSessionId,
    }));
}

export async function createEmailVerification(
  db: Database,
  userId: string,
  organizationId: string | null,
  ip: string | null,
): Promise<string> {
  const token = generateToken();

  await withContext(db, { organizationId, userId }, async (tx) => {
    await tx
      .update(emailVerifications)
      .set({ usedAt: new Date() })
      .where(and(eq(emailVerifications.userId, userId), isNull(emailVerifications.usedAt)));

    await tx.insert(emailVerifications).values({
      id: newId(),
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
    });

    await insertAuditLog(tx, {
      organizationId,
      actorUserId: userId,
      action: AUDIT_ACTIONS.verificationResent,
      ip,
    });
  });

  return token;
}

export async function findUserForVerificationResend(
  db: Database,
  emailRaw: string,
): Promise<{ userId: string | null; organizationId: string | null; alreadyVerified: boolean; name: string | null }> {
  const email = normalizeEmail(emailRaw);
  const rows = await db.select().from(users).where(eq(users.emailNormalized, email)).limit(1);
  const user = rows[0];

  if (!user || user.deletedAt) {
    return { userId: null, organizationId: null, alreadyVerified: false, name: null };
  }
  if (user.emailVerifiedAt) {
    return { userId: user.id, organizationId: null, alreadyVerified: true, name: user.name };
  }

  const membershipRows = await withContext(db, { userId: user.id }, async (tx) =>
    tx
      .select({ organizationId: memberships.organizationId })
      .from(memberships)
      .where(eq(memberships.userId, user.id))
      .limit(1),
  );

  return {
    userId: user.id,
    organizationId: membershipRows[0]?.organizationId ?? null,
    alreadyVerified: false,
    name: user.name,
  };
}

export async function verifyEmail(db: Database, token: string): Promise<PublicUser> {
  const rows = await db
    .select()
    .from(emailVerifications)
    .where(eq(emailVerifications.tokenHash, hashToken(token)))
    .limit(1);

  const record = rows[0];
  if (!record || record.usedAt) {
    throw new AppError("INVALID_TOKEN", "Este link de confirmação não é válido. Peça um novo.");
  }
  if (record.expiresAt.getTime() <= Date.now()) {
    throw new AppError("EXPIRED_TOKEN", "Este link expirou. Peça um novo link de confirmação.");
  }

  const updated = await withContext(db, { userId: record.userId }, async (tx) => {
    const now = new Date();
    const userRows = await tx
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(eq(users.id, record.userId))
      .returning();

    await tx.update(emailVerifications).set({ usedAt: now }).where(eq(emailVerifications.id, record.id));

    const user = userRows[0];
    if (user) {
      const membershipRows = await tx
        .select({ organizationId: memberships.organizationId })
        .from(memberships)
        .where(eq(memberships.userId, user.id))
        .limit(1);

      await insertAuditLog(tx, {
        organizationId: membershipRows[0]?.organizationId ?? null,
        actorUserId: user.id,
        action: AUDIT_ACTIONS.userEmailVerified,
      });
    }

    return user;
  });

  if (!updated) {
    throw new AppError("INTERNAL", "Não foi possível confirmar o e-mail.");
  }

  return toPublicUser(updated);
}

export async function requestPasswordReset(
  db: Database,
  emailRaw: string,
  ip: string | null,
): Promise<{ token: string; user: PublicUser } | null> {
  const email = normalizeEmail(emailRaw);
  const rows = await db.select().from(users).where(eq(users.emailNormalized, email)).limit(1);
  const user = rows[0];

  if (!user || user.deletedAt) return null;

  const token = generateToken();

  await withContext(db, { userId: user.id }, async (tx) => {
    await tx
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));

    await tx.insert(passwordResets).values({
      id: newId(),
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });

    const orgRows = await tx
      .select({ organizationId: memberships.organizationId })
      .from(memberships)
      .where(eq(memberships.userId, user.id))
      .limit(1);

    await insertAuditLog(tx, {
      organizationId: orgRows[0]?.organizationId ?? null,
      actorUserId: user.id,
      action: AUDIT_ACTIONS.userPasswordResetRequested,
      ip,
    });
  });

  return { token, user: toPublicUser(user) };
}

export async function resetPassword(
  db: Database,
  token: string,
  newPassword: string,
  ip: string | null,
): Promise<PublicUser> {
  const rows = await db
    .select()
    .from(passwordResets)
    .where(eq(passwordResets.tokenHash, hashToken(token)))
    .limit(1);

  const record = rows[0];
  if (!record || record.usedAt) {
    throw new AppError("INVALID_TOKEN", "Este link de redefinição não é válido. Peça um novo.");
  }
  if (record.expiresAt.getTime() <= Date.now()) {
    throw new AppError("EXPIRED_TOKEN", "Este link expirou. Peça um novo link de redefinição.");
  }

  const passwordHash = await hashPassword(newPassword);

  const currentRows = await db.select().from(users).where(eq(users.id, record.userId)).limit(1);
  const currentUser = currentRows[0];
  if (!currentUser) {
    throw new AppError("NOT_FOUND", "Usuário não encontrado.");
  }

  const updated = await withContext(db, { userId: record.userId }, async (tx) => {
    const now = new Date();
    const userRows = await tx
      .update(users)
      .set({
        passwordHash,
        updatedAt: now,
        // Redefinir a senha por link de e-mail também comprova a posse do e-mail.
        emailVerifiedAt: currentUser.emailVerifiedAt ?? now,
      })
      .where(eq(users.id, record.userId))
      .returning();

    await tx.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.id, record.id));

    return userRows[0];
  });

  if (!updated) {
    throw new AppError("INTERNAL", "Não foi possível redefinir a senha.");
  }

  // Troca de senha invalida todas as sessões ativas.
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, updated.id), isNull(sessions.revokedAt)));

  await logger.info("auth.password_reset", { userId: updated.id, ip });

  return toPublicUser(updated);
}

export async function changePassword(
  db: Database,
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepSessionId: string | null,
): Promise<void> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user || user.deletedAt) {
    throw new AppError("UNAUTHENTICATED", "Sessão inválida.");
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError("INVALID_CREDENTIALS", "A senha atual não confere.");
  }

  const passwordHash = await hashPassword(newPassword);
  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await revokeAllSessions(db, user.id, keepSessionId ?? undefined);

  await logger.info("auth.password_changed", { userId: user.id });
}

export async function updateProfile(
  db: Database,
  input: { userId: string; organizationId: string; name: string },
): Promise<PublicUser> {
  const updated = await withContext(db, { organizationId: input.organizationId, userId: input.userId }, async (tx) => {
    const rows = await tx
      .update(users)
      .set({ name: input.name.trim(), updatedAt: new Date() })
      .where(eq(users.id, input.userId))
      .returning();

    await insertAuditLog(tx, {
      organizationId: input.organizationId,
      actorUserId: input.userId,
      action: AUDIT_ACTIONS.userProfileUpdated,
      entityType: "user",
      entityId: input.userId,
      metadata: { field: "name" },
    });

    return rows[0];
  });

  if (!updated) throw new AppError("NOT_FOUND", "Usuário não encontrado.");
  return toPublicUser(updated);
}
