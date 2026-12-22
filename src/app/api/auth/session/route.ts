import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { readSessionToken } from "@/modules/auth/cookie";
import { getSessionContext } from "@/modules/auth/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleRoute(async () => {
    const db = await getDb();
    const token = await readSessionToken();
    const context = await getSessionContext(db, token);

    if (!context) {
      return jsonOk({ authenticated: false });
    }

    return jsonOk({
      authenticated: true,
      user: context.user,
      organization: context.organization,
      roleKey: context.roleKey,
      permissions: context.permissions,
      session: { expiresAt: context.sessionExpiresAt },
    });
  });
}
