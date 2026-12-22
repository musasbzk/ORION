import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { AUDIT_ACTIONS, recordAudit } from "@/modules/audit/service";
import { requireAuth } from "@/modules/auth/guard";
import { revokeSessionById } from "@/modules/auth/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);

    if (id === session.sessionId) {
      throw new AppError(
        "CONFLICT",
        "Esta é a sessão atual. Use “Sair” para encerrar o acesso neste dispositivo.",
      );
    }

    const revoked = await revokeSessionById(db, session.user.id, id);
    if (!revoked) {
      throw new AppError("NOT_FOUND", "Sessão não encontrada ou já encerrada.");
    }

    await recordAudit(db, {
      organizationId: session.organization.id,
      actorUserId: session.user.id,
      action: AUDIT_ACTIONS.sessionRevoked,
      metadata: { scope: "single", sessionId: id },
    });

    return jsonOk({ ok: true });
  });
}
