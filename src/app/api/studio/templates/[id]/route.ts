import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import {
  deleteStudioTemplate,
  getStudioTemplate,
  updateStudioTemplate,
} from "@/modules/studio/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z
  .object({
    name: z.string().min(1).max(80).optional(),
    description: z.string().max(300).nullable().optional(),
    mode: z.enum(["image", "video"]).optional(),
    provider: z.string().min(1).max(40).optional(),
    modelId: z.string().min(1).max(120).optional(),
    blocks: z.record(z.unknown()).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.templateRead);

    return withTenant(db, session, async (tx) => {
      const template = await getStudioTemplate(tx, session.organization.id, id);
      return jsonOk({ template });
    });
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.templateUpdate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, updateSchema);
      const template = await updateStudioTemplate(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: clientIp(request),
        },
        id,
        input,
      );

      return jsonOk({ template });
    });
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.templateDelete);

    return withTenant(db, session, async (tx) => {
      await deleteStudioTemplate(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: clientIp(request),
        },
        id,
      );

      return jsonOk({ deleted: true });
    });
  });
}
