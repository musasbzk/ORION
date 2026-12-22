-- LGPD requests table
-- Fase 9: LGPD Compliance

CREATE TYPE "public"."lgpd_request_type" AS ENUM('export', 'deletion');--> statement-breakpoint
CREATE TYPE "public"."lgpd_request_status" AS ENUM('pending', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "lgpd_requests" (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type "public"."lgpd_request_type" NOT NULL,
  status "public"."lgpd_request_status" NOT NULL DEFAULT 'pending',
  requested_at timestamptz NOT NULL DEFAULT NOW(),
  processed_at timestamptz,
  completed_at timestamptz,
  download_url text,
  error text
);--> statement-breakpoint
CREATE INDEX lgpd_requests_org_user_idx ON lgpd_requests (organization_id, user_id);--> statement-breakpoint
CREATE INDEX lgpd_requests_status_idx ON lgpd_requests (status);--> statement-breakpoint
-- RLS
ALTER TABLE "lgpd_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lgpd_requests" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY lgpd_requests_tenant_select ON "lgpd_requests" FOR SELECT USING (
  organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY lgpd_requests_tenant_insert ON "lgpd_requests" FOR INSERT WITH CHECK (
  organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY lgpd_requests_tenant_update ON "lgpd_requests" FOR UPDATE USING (
  organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
) WITH CHECK (
  organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY lgpd_requests_tenant_delete ON "lgpd_requests" FOR DELETE USING (
  organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);