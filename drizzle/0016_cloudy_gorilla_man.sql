CREATE TYPE "public"."ad_template_category" AS ENUM('tiktok_shop', 'reels', 'shorts', 'facebook_ads', 'google_ads', 'generic');--> statement-breakpoint
CREATE TYPE "public"."campaign_status" AS ENUM('draft', 'active', 'paused', 'completed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."mining_source" AS ENUM('tiktok', 'instagram', 'youtube', 'amazon', 'aliexpress', 'manual');--> statement-breakpoint
CREATE TYPE "public"."product_status" AS ENUM('draft', 'active', 'archived');--> statement-breakpoint
CREATE TABLE "ad_templates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" "ad_template_category" NOT NULL,
	"structure" jsonb NOT NULL,
	"example_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"usage_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"status" "campaign_status" DEFAULT 'draft' NOT NULL,
	"product_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"workflow_id" uuid,
	"budget_cents" integer,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"targets" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"results" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "commercial_assets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"product_id" uuid,
	"campaign_id" uuid,
	"ad_template_id" uuid,
	"usage_type" text NOT NULL,
	"platform" text NOT NULL,
	"performance" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"approved" boolean DEFAULT false NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "mined_products" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"raw_name" text NOT NULL,
	"normalized_name" text,
	"source" "mining_source" NOT NULL,
	"source_url" text NOT NULL,
	"source_metrics" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"collected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"promoted_to_product_id" uuid,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"review_status" text DEFAULT 'pending' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"sku" text,
	"price_cents" integer,
	"currency" text DEFAULT 'BRL' NOT NULL,
	"status" "product_status" DEFAULT 'draft' NOT NULL,
	"character_id" uuid,
	"image_asset_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"video_asset_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"external_url" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ad_templates" ADD CONSTRAINT "ad_templates_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_templates" ADD CONSTRAINT "ad_templates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_workflow_id_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "public"."workflows"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_ad_template_id_ad_templates_id_fk" FOREIGN KEY ("ad_template_id") REFERENCES "public"."ad_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_assets" ADD CONSTRAINT "commercial_assets_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mined_products" ADD CONSTRAINT "mined_products_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mined_products" ADD CONSTRAINT "mined_products_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mined_products" ADD CONSTRAINT "mined_products_promoted_to_product_id_products_id_fk" FOREIGN KEY ("promoted_to_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ad_templates_org_updated_idx" ON "ad_templates" USING btree ("organization_id","updated_at");--> statement-breakpoint
CREATE INDEX "ad_templates_category_idx" ON "ad_templates" USING btree ("category");--> statement-breakpoint
CREATE INDEX "ad_templates_public_idx" ON "ad_templates" USING btree ("is_public");--> statement-breakpoint
CREATE INDEX "campaigns_org_updated_idx" ON "campaigns" USING btree ("organization_id","updated_at");--> statement-breakpoint
CREATE INDEX "campaigns_status_idx" ON "campaigns" USING btree ("status");--> statement-breakpoint
CREATE INDEX "campaigns_workflow_idx" ON "campaigns" USING btree ("workflow_id");--> statement-breakpoint
CREATE INDEX "commercial_assets_org_created_idx" ON "commercial_assets" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "commercial_assets_product_idx" ON "commercial_assets" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "commercial_assets_campaign_idx" ON "commercial_assets" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "commercial_assets_approved_idx" ON "commercial_assets" USING btree ("approved");--> statement-breakpoint
CREATE INDEX "mined_products_org_collected_idx" ON "mined_products" USING btree ("organization_id","collected_at");--> statement-breakpoint
CREATE INDEX "mined_products_source_idx" ON "mined_products" USING btree ("source");--> statement-breakpoint
CREATE INDEX "mined_products_review_idx" ON "mined_products" USING btree ("review_status");--> statement-breakpoint
CREATE UNIQUE INDEX "mined_products_source_url_uq" ON "mined_products" USING btree ("source_url");--> statement-breakpoint
CREATE INDEX "products_org_updated_idx" ON "products" USING btree ("organization_id","updated_at");--> statement-breakpoint
CREATE INDEX "products_character_idx" ON "products" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "products_status_idx" ON "products" USING btree ("status");