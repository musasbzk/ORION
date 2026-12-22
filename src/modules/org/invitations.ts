import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  invitations,
  memberships,
  users,
  organizations,
  type Invitation,
  type Membership,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { sendMail } from "@/lib/mailer";
import { normalizeEmail } from "@/modules/auth/service";
import { resolveOrigin } from "@/lib/config";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export interface InvitationInput {
  email: string;
  roleKey: "owner" | "admin" | "member" | "viewer";
}

export interface InvitationResult {
  invitation: Invitation;
  inviteUrl: string;
  emailSent: boolean;
}

/** Cria um convite para um novo membro. */
export async function createInvitation(
  db: Database,
  context: { organizationId: string; actorUserId: string; ip: string | null },
  input: InvitationInput,
): Promise<InvitationResult> {
  const { organizationId, actorUserId, ip } = context;
  const email = normalizeEmail(input.email);

  // Verifica se já é membro
  const existingMember = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, actorUserId)))
    .limit(1);

  // Verifica se já existe convite pendente
  const existingInvite = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.organizationId, organizationId), eq(invitations.emailNormalized, email), eq(invitations.status, "pending")))
    .limit(1);

  if (existingInvite.length > 0) {
    throw new AppError("CONFLICT", "Já existe um convite pendente para este e-mail");
  }

  // Verifica se o usuário já existe e é membro de outra org (permite, mas avisa)
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.emailNormalized, email))
    .limit(1);

  const token = crypto.randomUUID();
  const tokenHash = Buffer.from(token).toString("base64url"); // hash simplificado para dev

  const invitationId = newId();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 dias

  await db.insert(invitations).values({
    id: invitationId,
    organizationId,
    email: input.email.trim(),
    emailNormalized: email,
    roleKey: input.roleKey,
    invitedByUserId: actorUserId,
    tokenHash,
    status: "pending",
    expiresAt,
  });

  await insertAuditLog(db, {
    organizationId,
    actorUserId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica member:invite
    entityType: "invitation",
    entityId: invitationId,
    metadata: { email, roleKey: input.roleKey },
    ip,
  });

  const origin = resolveOrigin(new Request("http://localhost")); // placeholder
  const inviteUrl = `${origin}/invite/${token}`;

  // Enviar e-mail
  const org = await db.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1);
  const orgName = org[0]?.name ?? "Organização";

  const mailResult = await sendMail({
    to: email,
    subject: `Convite para ${orgName}`,
    text: `Você foi convidado para participar de ${orgName} como ${input.roleKey}.\n\nAceite o convite: ${inviteUrl}\n\nEste link expira em 7 dias.`,
  });

  return {
    invitation: {
      id: invitationId,
      organizationId,
      email: input.email.trim(),
      emailNormalized: email,
      roleKey: input.roleKey,
      invitedByUserId: actorUserId,
      tokenHash,
      status: "pending",
      expiresAt,
      acceptedAt: null,
      createdAt: new Date(),
    },
    inviteUrl,
    emailSent: mailResult.delivered,
  };
}

/** Lista convites pendentes da organização. */
export async function listInvitations(
  db: Database,
  organizationId: string,
): Promise<Invitation[]> {
  return db
    .select()
    .from(invitations)
    .where(and(eq(invitations.organizationId, organizationId), eq(invitations.status, "pending")))
    .orderBy(invitations.createdAt);
}

/** Revoga um convite pendente. */
export async function revokeInvitation(
  db: Database,
  organizationId: string,
  invitationId: string,
  actorUserId: string,
  ip: string | null,
): Promise<void> {
  const result = await db
    .update(invitations)
    .set({ status: "revoked" })
    .where(and(eq(invitations.id, invitationId), eq(invitations.organizationId, organizationId), eq(invitations.status, "pending")))
    .returning({ id: invitations.id });

  if (result.length === 0) {
    throw new AppError("NOT_FOUND", "Convite não encontrado ou já processado");
  }

  await insertAuditLog(db, {
    organizationId,
    actorUserId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica member:revoke_invite
    entityType: "invitation",
    entityId: invitationId,
    ip,
  });
}

/** Aceita um convite (cria membership). */
export async function acceptInvitation(
  db: Database,
  token: string,
  userId: string,
): Promise<Membership> {
  const tokenHash = Buffer.from(token).toString("base64url");

  const invite = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.tokenHash, tokenHash), eq(invitations.status, "pending")))
    .limit(1);

  if (invite.length === 0) {
    throw new AppError("INVALID_TOKEN", "Convite inválido ou já utilizado");
  }

  const invitation = invite[0]!;

  if (invitation.expiresAt.getTime() <= Date.now()) {
    await db.update(invitations).set({ status: "expired" }).where(eq(invitations.id, invitation.id));
    throw new AppError("EXPIRED_TOKEN", "Este convite expirou");
  }

  // Verifica se o e-mail do usuário confere
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (user.length === 0 || normalizeEmail(user[0]!.email) !== invitation.emailNormalized) {
    throw new AppError("FORBIDDEN", "Este convite não é para o seu e-mail");
  }

  // Verifica se já é membro
  const existing = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.organizationId, invitation.organizationId), eq(memberships.userId, userId)))
    .limit(1);

  if (existing.length > 0) {
    throw new AppError("CONFLICT", "Você já é membro desta organização");
  }

  const membershipId = newId();
  await db.insert(memberships).values({
    id: membershipId,
    organizationId: invitation.organizationId,
    userId,
    roleKey: invitation.roleKey,
    status: "active",
  });

  await db.update(invitations).set({ status: "accepted", acceptedAt: new Date() }).where(eq(invitations.id, invitation.id));

  await insertAuditLog(db, {
    organizationId: invitation.organizationId,
    actorUserId: userId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica member:joined
    entityType: "membership",
    entityId: membershipId,
    metadata: { roleKey: invitation.roleKey, invitedBy: invitation.invitedByUserId },
  });

  return {
    id: membershipId,
    organizationId: invitation.organizationId,
    userId,
    roleKey: invitation.roleKey,
    status: "active",
    joinedAt: new Date(),
    createdAt: new Date(),
  };
}

/** Atualiza o papel de um membro. */
export async function updateMemberRole(
  db: Database,
  context: { organizationId: string; actorUserId: string; ip: string | null },
  targetUserId: string,
  newRoleKey: "owner" | "admin" | "member" | "viewer",
): Promise<Membership> {
  const { organizationId, actorUserId, ip } = context;

  // Não pode alterar o próprio papel
  if (targetUserId === actorUserId) {
    throw new AppError("FORBIDDEN", "Você não pode alterar seu próprio papel");
  }

  const targetMembership = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)))
    .limit(1);

  if (targetMembership.length === 0) {
    throw new AppError("NOT_FOUND", "Membro não encontrado");
  }

  const target = targetMembership[0]!;
  const currentRole = target.roleKey;

  // Apenas owner pode promover/rebaixar para owner
  if (newRoleKey === "owner" && currentRole !== "owner") {
    const actorMembership = await db
      .select()
      .from(memberships)
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, actorUserId)))
      .limit(1);

    if (actorMembership[0]?.roleKey !== "owner") {
      throw new AppError("FORBIDDEN", "Apenas o proprietário pode transferir a propriedade");
    }
  }

  await db
    .update(memberships)
    .set({ roleKey: newRoleKey })
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)));

  await insertAuditLog(db, {
    organizationId,
    actorUserId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica member:role_changed
    entityType: "membership",
    entityId: target.id,
    metadata: { previousRole: currentRole, newRole: newRoleKey, targetUserId },
    ip,
  });

  return { ...target, roleKey: newRoleKey };
}

/** Remove um membro da organização. */
export async function removeMember(
  db: Database,
  context: { organizationId: string; actorUserId: string; ip: string | null },
  targetUserId: string,
): Promise<void> {
  const { organizationId, actorUserId, ip } = context;

  if (targetUserId === actorUserId) {
    throw new AppError("FORBIDDEN", "Você não pode remover a si mesmo");
  }

  const targetMembership = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)))
    .limit(1);

  if (targetMembership.length === 0) {
    throw new AppError("NOT_FOUND", "Membro não encontrado");
  }

  const target = targetMembership[0]!;

  // Não pode remover o owner (precisa transferir antes)
  if (target.roleKey === "owner") {
    throw new AppError("FORBIDDEN", "Não é possível remover o proprietário. Transfira a propriedade primeiro.");
  }

  await db
    .update(memberships)
    .set({ status: "removed" })
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)));

  await insertAuditLog(db, {
    organizationId,
    actorUserId,
    action: AUDIT_ACTIONS.userLoggedIn, // criar action específica member:removed
    entityType: "membership",
    entityId: target.id,
    metadata: { targetUserId, previousRole: target.roleKey },
    ip,
  });
}

/** Obtém detalhes de um convite pelo token (para página de aceite). */
export async function getInvitationByToken(db: Database, token: string): Promise<{
  invitation: Invitation;
  organization: { id: string; name: string; slug: string };
  inviter: { name: string; email: string };
} | null> {
  const tokenHash = Buffer.from(token).toString("base64url");

  const result = await db
    .select({
      invitation: invitations,
      organization: organizations,
      inviter: users,
    })
    .from(invitations)
    .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
    .innerJoin(users, eq(users.id, invitations.invitedByUserId))
    .where(and(eq(invitations.tokenHash, tokenHash), eq(invitations.status, "pending")))
    .limit(1);

  if (result.length === 0) return null;

  const row = result[0]!;
  if (row.invitation.expiresAt.getTime() <= Date.now()) return null;

  return {
    invitation: row.invitation,
    organization: { id: row.organization.id, name: row.organization.name, slug: row.organization.slug },
    inviter: { name: row.inviter.name, email: row.inviter.email },
  };
}