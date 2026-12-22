import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { updateProfile } from "@/modules/auth/service";
import { updateProfileSchema } from "@/modules/auth/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    const input = await parseJson(request, updateProfileSchema);

    const user = await updateProfile(db, {
      userId: context.user.id,
      organizationId: context.organization.id,
      name: input.name,
    });

    return jsonOk({ user });
  });
}
