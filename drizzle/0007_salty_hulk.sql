CREATE TYPE "public"."editor_session_status" AS ENUM('editing', 'saved', 'archived');--> statement-breakpoint
CREATE TABLE "editor_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text DEFAULT 'Edição sem título' NOT NULL,
	"source_asset_id" uuid NOT NULL,
	"current_asset_id" uuid,
	"status" "editor_session_status" DEFAULT 'editing' NOT NULL,
	"operations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ai_models" ADD COLUMN "verification_note" text;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "origin" text DEFAULT 'generated' NOT NULL;--> statement-breakpoint
ALTER TABLE "editor_sessions" ADD CONSTRAINT "editor_sessions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editor_sessions" ADD CONSTRAINT "editor_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editor_sessions" ADD CONSTRAINT "editor_sessions_source_asset_id_assets_id_fk" FOREIGN KEY ("source_asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editor_sessions" ADD CONSTRAINT "editor_sessions_current_asset_id_assets_id_fk" FOREIGN KEY ("current_asset_id") REFERENCES "public"."assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "editor_sessions_org_updated_idx" ON "editor_sessions" USING btree ("organization_id","updated_at");--> statement-breakpoint
CREATE INDEX "editor_sessions_user_created_idx" ON "editor_sessions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "editor_sessions_source_asset_idx" ON "editor_sessions" USING btree ("source_asset_id");