import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_DEFINITIONS,
  ROLE_KEYS,
  can,
  isRoleKey,
  permissionsForRole,
} from "@/modules/org/permissions";

describe("RBAC — catálogo de papéis", () => {
  it("owner possui todas as permissões do catálogo", () => {
    expect(permissionsForRole("owner").sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it("viewer só tem permissões de leitura", () => {
    const permissions = permissionsForRole("viewer");
    for (const permission of permissions) {
      expect(permission.endsWith(":read")).toBe(true);
    }
    expect(permissions).toContain(PERMISSIONS.orgRead);
    expect(permissions).not.toContain(PERMISSIONS.taskCreate);
    expect(permissions).not.toContain(PERMISSIONS.memberInvite);
  });

  it("member cria conteúdo mas não gerencia cobrança nem membros", () => {
    expect(can("member", PERMISSIONS.taskCreate)).toBe(true);
    expect(can("member", PERMISSIONS.workflowExecute)).toBe(true);
    expect(can("member", PERMISSIONS.billingManage)).toBe(false);
    expect(can("member", PERMISSIONS.memberInvite)).toBe(false);
    expect(can("member", PERMISSIONS.projectDelete)).toBe(false);
  });

  it("admin gerencia a organização mas não a exclui", () => {
    expect(can("admin", PERMISSIONS.orgUpdate)).toBe(true);
    expect(can("admin", PERMISSIONS.billingManage)).toBe(true);
    expect(can("admin", PERMISSIONS.memberRole)).toBe(false);
    expect(can("admin", PERMISSIONS.orgDelete)).toBe(false);
  });

  it("apenas owner acessa o painel administrativo global", () => {
    expect(can("owner", PERMISSIONS.adminAccess)).toBe(true);
    expect(can("admin", PERMISSIONS.adminAccess)).toBe(false);
    expect(can("member", PERMISSIONS.adminAccess)).toBe(false);
    expect(can("viewer", PERMISSIONS.adminAccess)).toBe(false);
  });

  it("papel desconhecido não recebe permissões", () => {
    expect(permissionsForRole("superuser")).toEqual([]);
    expect(can("superuser", PERMISSIONS.orgRead)).toBe(false);
    expect(isRoleKey("owner")).toBe(true);
    expect(isRoleKey("root")).toBe(false);
  });

  it("todo papel declarado tem definição e nome", () => {
    for (const role of ROLE_KEYS) {
      expect(ROLE_DEFINITIONS[role].name.length).toBeGreaterThan(2);
      expect(ROLE_DEFINITIONS[role].permissions.length).toBeGreaterThan(0);
    }
  });

  it("não há permissões duplicadas em um papel", () => {
    for (const role of ROLE_KEYS) {
      const permissions = ROLE_DEFINITIONS[role].permissions;
      expect(new Set(permissions).size).toBe(permissions.length);
    }
  });
});
