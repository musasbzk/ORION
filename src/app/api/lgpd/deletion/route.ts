import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requireTenant } from "@/modules/org/context";
import { withTenant } from "@/db/context";
import {
  createLgpdRequest,
  processLgpdDeletion,
  deleteUserData,
} from "@/modules/lgpd/service";
import { lgpdRequests } from "@/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);

    return withTenant(db, session, async (tx) => {
      const requestRecord = await createLgpdRequest(tx, session.organization.id, {
        userId: session.user.id,
        actorUserId: session.user.id,
        ip: null,
      }, { userId: session.user.id, type: "deletion" });

      // Persist request
      await tx.insert(lgpdRequests).values({
        id: requestRecord.id,
        organizationId: session.organization.id,
        userId: session.user.id,
        type: "deletion",
        status: "pending",
        requestedAt: requestRecord.requestedAt,
      });

      // Process deletion
      await tx
        .update(lgpdRequests)
        .set({ status: "processing", processedAt: new Date() })
        .where(eq(lgpdRequests.id, requestRecord.id));

      await deleteUserData(tx, session.organization.id, session.user.id, {
        actorUserId: session.user.id,
        ip: null,
      });

      await tx
        .update(lgpdRequests)
        .set({ status: "completed", completedAt: new Date() })
        .where(eq(lgpdRequests.id, requestRecord.id));

      // Delete the session itself
      await tx
        .update(lgpdRequests)
        .set({ status: "completed", completedAt: new Date() })
        .where(eq(lgpdRequests.id, requestRecord.id));

      return jsonOk({ message: "Seus dados foram eliminados conforme LGPD Art. 18, VI." }, 200);
    });
  });
}