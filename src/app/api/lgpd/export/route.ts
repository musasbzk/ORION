import { getDb } from "@/db/client";
import { handleRoute } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requireTenant } from "@/modules/org/context";
import { withTenant } from "@/db/context";
import {
  createLgpdRequest,
  collectUserDataForExport,
  generateLgpdExportJson,
} from "@/modules/lgpd/service";
import { lgpdRequests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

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
      }, { userId: session.user.id, type: "export" });

      // Persist request
      await tx.insert(lgpdRequests).values({
        id: requestRecord.id,
        organizationId: session.organization.id,
        userId: session.user.id,
        type: "export",
        status: "pending",
        requestedAt: requestRecord.requestedAt,
      });

      // Process export synchronously (for now; could be async job)
      const data = await collectUserDataForExport(tx, session.organization.id, session.user.id);
      const json = generateLgpdExportJson(data);

      // In production, upload to S3 and return signed URL
      // For now, return the JSON directly as a download
      await tx
        .update(lgpdRequests)
        .set({
          status: "completed",
          processedAt: new Date(),
          completedAt: new Date(),
          downloadUrl: "inline",
        })
        .where(eq(lgpdRequests.id, requestRecord.id));

      return new NextResponse(json, {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="lgpd-export-${session.user.id}-${Date.now()}.json"`,
          "Cache-Control": "no-store",
        },
      });
    });
  });
}