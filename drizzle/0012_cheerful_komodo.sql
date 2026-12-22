CREATE TYPE "public"."studio_template_mode" AS ENUM('image', 'video');--> statement-breakpoint
CREATE TABLE "studio_templates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"mode" "studio_template_mode" NOT NULL,
	"provider" text NOT NULL,
	"model_id" text NOT NULL,
	"blocks" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"params" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"prompt_preview" text DEFAULT '' NOT NULL,
	"usage_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "studio_templates" ADD CONSTRAINT "studio_templates_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "studio_templates" ADD CONSTRAINT "studio_templates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "studio_templates_org_updated_idx" ON "studio_templates" USING btree ("organization_id","updated_at");--> statement-breakpoint
CREATE INDEX "studio_templates_user_created_idx" ON "studio_templates" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "studio_templates_model_idx" ON "studio_templates" USING btree ("provider","model_id");