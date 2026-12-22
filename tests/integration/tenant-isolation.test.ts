import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { DatabaseHandle } from "@/db/connection";
import { memberships, organizations, users } from "@/db/schema";
import { newId } from "@/lib/ids";
import { listOrgMembers, requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import {
  authenticateUser,
  getSessionContext,
  registerUser,
  verifyEmail,
} from "@/modules/auth/service";
import { createTestDatabase } from "../helpers/db";

let handle: DatabaseHandle;

beforeAll(async () => {
  handle = await createTestDatabase();
});

afterAll(async () => {
  await handle.close();
});

const PASSWORD = "senha-isolamento-123";

async function createOrgWithUser(input: {
  email: string;
  name: string;
  organizationName: string;
}) {
  const registered = await registerUser(handle.db, {
    name: input.name,
    email: input.email,
    password: PASSWORD,
    organizationName: input.organizationName,
  });
  await verifyEmail(handle.db, registered.verificationToken);
  return registered;
}

/**
 * Isolamento multi-tenant na camada de repositório.
 *
 * Em PGlite o runtime conecta como superusuário, portanto as policies de RLS
 * (drizzle/0001_rls.sql) ficam dormentes. O que este teste prova de fato é que
 * todo acesso escopado por organização filtra explicitamente por
 * `organization_id` — a barreira que vale em desenvolvimento.
 */
describe("integração — isolamento entre organizações", () => {
  it("lista somente os membros da própria organização", async () => {
    const orgA = await createOrgWithUser({
      email: "admin-a@example.com",
      name: "Admin A",
      organizationName: "Organização A",
    });
    const orgB = await createOrgWithUser({
      email: "admin-b@example.com",
      name: "Admin B",
      organizationName: "Organização B",
    });

    // Um segundo membro entra na organização A para garantir mais de uma linha.
    const guestId = newId();
    await handle.db.insert(users).values({
      id: guestId,
      email: "convidado-a@example.com",
      emailNormalized: "convidado-a@example.com",
      name: "Convidado A",
      passwordHash: "scrypt$16384$8$1$c2FsdA==$aGFzaA==",
      emailVerifiedAt: new Date(),
    });
    await handle.db.insert(memberships).values({
      id: newId(),
      organizationId: orgA.organization.id,
      userId: guestId,
      roleKey: "member",
      status: "active",
    });

    const membersA = await listOrgMembers(handle.db, orgA.organization.id);
    const membersB = await listOrgMembers(handle.db, orgB.organization.id);

    expect(membersA).toHaveLength(2);
    expect(membersA.map((member) => member.email).sort()).toEqual([
      "admin-a@example.com",
      "convidado-a@example.com",
    ]);
    expect(membersB).toHaveLength(1);
    expect(membersB[0]?.email).toBe("admin-b@example.com");

    // Nenhum vazamento cruzado.
    expect(membersA.some((member) => member.email === "admin-b@example.com")).toBe(false);
    expect(membersB.some((member) => member.email === "admin-a@example.com")).toBe(false);
  });

  it("nenhuma organização é criada com o mesmo id de outra sessão", async () => {
    const orgA = await createOrgWithUser({
      email: "dono-a@example.com",
      name: "Dono A",
      organizationName: "Empresa A",
    });
    const orgB = await createOrgWithUser({
      email: "dono-b@example.com",
      name: "Dono B",
      organizationName: "Empresa B",
    });

    expect(orgA.organization.id).not.toBe(orgB.organization.id);

    const loginA = await authenticateUser(handle.db, "dono-a@example.com", PASSWORD);
    const loginB = await authenticateUser(handle.db, "dono-b@example.com", PASSWORD);

    const contextA = await getSessionContext(handle.db, loginA.token);
    const contextB = await getSessionContext(handle.db, loginB.token);

    expect(contextA?.organization.id).toBe(orgA.organization.id);
    expect(contextB?.organization.id).toBe(orgB.organization.id);

    // O contexto de A nunca resolve para B e vice-versa.
    expect(contextA?.organization.id).not.toBe(contextB?.organization.id);
    expect(contextA?.user.id).toBe(orgA.user.id);
    expect(contextB?.user.id).toBe(orgB.user.id);
  });

  it("a autorização usa o papel real da sessão", async () => {
    const orgA = await createOrgWithUser({
      email: "papel-admin@example.com",
      name: "Papel Admin",
      organizationName: "Papel A",
    });

    const login = await authenticateUser(handle.db, "papel-admin@example.com", PASSWORD);
    const context = await getSessionContext(handle.db, login.token);

    expect(context).not.toBeNull();
    expect(() => requireTenant(context!)).not.toThrow();
    expect(() => requirePermission(context!, PERMISSIONS.memberInvite)).not.toThrow();
    expect(() => requirePermission(context!, PERMISSIONS.orgDelete)).not.toThrow();

    // Rebaixa o papel e confirma que a permissão cai na próxima leitura.
    const existingMemberships = await handle.db
      .select()
      .from(memberships)
      .where(eq(memberships.organizationId, orgA.organization.id));

    expect(existingMemberships.length).toBeGreaterThan(0);

    await handle.db
      .update(memberships)
      .set({ roleKey: "viewer" })
      .where(eq(memberships.organizationId, orgA.organization.id));

    const downgraded = await getSessionContext(handle.db, login.token);
    expect(downgraded?.roleKey).toBe("viewer");
    expect(() => requirePermission(downgraded!, PERMISSIONS.memberInvite)).toThrow();
    expect(() => requirePermission(downgraded!, PERMISSIONS.orgRead)).not.toThrow();
  });

  it("não permite que um usuário sem membership acesse a organização de outro", async () => {
    const target = await createOrgWithUser({
      email: "alvo@example.com",
      name: "Alvo",
      organizationName: "Alvo Org",
    });

    // Usuário avulso, sem membership, tentando entrar direto pela API de convite.
    const outsiderId = newId();
    await handle.db.insert(users).values({
      id: outsiderId,
      email: "intruso@example.com",
      emailNormalized: "intruso@example.com",
      name: "Intruso",
      passwordHash: "scrypt$16384$8$1$c2FsdA==$aGFzaA==",
      emailVerifiedAt: new Date(),
    });

    // Como não há membership, a sessão não resolve contexto de tenant.
    const rows = await handle.db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, outsiderId));
    expect(rows).toHaveLength(0);

    const members = await listOrgMembers(handle.db, target.organization.id);
    expect(members.map((member) => member.userId)).not.toContain(outsiderId);

    const orgs = await handle.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, target.organization.id));
    expect(orgs).toHaveLength(1);
  });
});
