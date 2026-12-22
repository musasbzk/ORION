import { and, asc, eq } from "drizzle-orm";
import type { Database } from "@/db/connection";
import { withContext } from "@/db/context";
import { memberships, users } from "@/db/schema";
import { AppError } from "@/lib/errors";
import type { SessionContext } from "@/modules/auth/service";
import type { PermissionKey } from "./permissions";

/**
 * Contexto de tenant. O `organization_id` vem SEMPRE da sessão —
 * nunca do corpo ou da query string enviada pelo cliente.
 */
export function requireTenant(context: SessionContext): SessionContext {
  if (!context.organization.id) {
    throw new AppError("FORBIDDEN", "Nenhuma organização vinculada a esta sessão.");
  }
  return context;
}

export function requirePermission(context: SessionContext, permission: PermissionKey): void {
  if (!context.permissions.includes(permission)) {
    throw new AppError("FORBIDDEN", "Você não tem permissão para esta ação.");
  }
}

export interface OrgMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  roleKey: string;
  status: string;
  joinedAt: Date;
}

export async function listOrgMembers(db: Database, organizationId: string): Promise<OrgMember[]> {
  const rows = await withContext(db, { organizationId }, async (tx) =>
    tx
      .select({
        id: memberships.id,
        userId: memberships.userId,
        name: users.name,
        email: users.email,
        roleKey: memberships.roleKey,
        status: memberships.status,
        joinedAt: memberships.joinedAt,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.status, "active")))
      .orderBy(asc(memberships.joinedAt)),
  );

  return rows;
}
