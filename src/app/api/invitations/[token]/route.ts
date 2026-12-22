import { getSystemDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { acceptInvitation, getInvitationByToken } from "@/modules/org/invitations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  return handleRoute(async () => {
    const { token } = await context.params;
    const db = await getSystemDb();

    const invitation = await getInvitationByToken(db, token);
    if (!invitation) {
      throw new Error("Convite inválido ou expirado");
    }

    return jsonOk({
      invitation: {
        organization: invitation.organization,
        roleKey: invitation.invitation.roleKey,
        inviter: invitation.inviter,
        expiresAt: invitation.invitation.expiresAt,
      },
    });
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  return handleRoute(async () => {
    const { token } = await context.params;
    const db = await getSystemDb();

    // O usuário deve estar autenticado para aceitar o convite
    // Como é uma rota pública, verificamos se há sessão
    const { readSessionToken } = await import("@/modules/auth/cookie");
    const { getSessionContext } = await import("@/modules/auth/service");

    const sessionToken = await readSessionToken();
    const sessionContext = await getSessionContext(db, sessionToken);

    if (!sessionContext) {
      throw new Error("Faça login para aceitar o convite");
    }

    const membership = await acceptInvitation(db, token, sessionContext.user.id);
    return jsonOk({ membership });
  });
}