import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requireTenant } from "@/modules/org/context";
import { withTenant } from "@/db/context";
import { lgpdRequests } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);

    return withTenant(db, session, async (tx) => {
      const requests = await tx
        .select()
        .from(lgpdRequests)
        .where(eq(lgpdRequests.userId, session.user.id))
        .orderBy(desc(lgpdRequests.requestedAt));

      return jsonOk({ requests });
    });
  });
}