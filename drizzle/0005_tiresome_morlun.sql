CREATE TYPE "public"."character_status" AS ENUM('draft', 'active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."character_type" AS ENUM('person', 'creature', 'object', 'style');--> statement-breakpoint
CREATE TYPE "public"."reference_type" AS ENUM('primary', 'secondary', 'style', 'outfit');--> statement-breakpoint
CREATE TABLE "character_references" (
	"id" uuid PRIMARY KEY NOT NULL,
	"character_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"type" "reference_type" DEFAULT 'primary' NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "character_variations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"character_id" uuid NOT NULL,
	"base_asset_id" uuid NOT NULL,
	"variation_asset_id" uuid NOT NULL,
	"variation_type" text NOT NULL,
	"prompt" text NOT NULL,
	"negative_prompt" text,
	"parameters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"model_id" text NOT NULL,
	"provider" text NOT NULL,
	"consistency_score" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" character_type DEFAULT 'person' NOT NULL,
	"description" text,
	"status" character_status DEFAULT 'draft' NOT NULL,
	"attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"consistency_recipes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"embedding" jsonb,
	"usage_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "consistency_scores" (
	"id" uuid PRIMARY KEY NOT NULL,
	"character_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"reference_asset_id" uuid,
	"overall_score" integer NOT NULL,
	"face_score" integer,
	"pose_score" integer,
	"clothing_score" integer,
	"style_score" integer,
	"method" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "character_references" ADD CONSTRAINT "character_references_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_references" ADD CONSTRAINT "character_references_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_variations" ADD CONSTRAINT "character_variations_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_variations" ADD CONSTRAINT "character_variations_base_asset_id_assets_id_fk" FOREIGN KEY ("base_asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_variations" ADD CONSTRAINT "character_variations_variation_asset_id_assets_id_fk" FOREIGN KEY ("variation_asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consistency_scores" ADD CONSTRAINT "consistency_scores_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consistency_scores" ADD CONSTRAINT "consistency_scores_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consistency_scores" ADD CONSTRAINT "consistency_scores_reference_asset_id_assets_id_fk" FOREIGN KEY ("reference_asset_id") REFERENCES "public"."assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "character_references_character_idx" ON "character_references" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "character_references_asset_idx" ON "character_references" USING btree ("asset_id");--> statement-breakpoint
CREATE INDEX "character_references_primary_idx" ON "character_references" USING btree ("character_id","is_primary");--> statement-breakpoint
CREATE INDEX "character_variations_character_idx" ON "character_variations" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "character_variations_base_asset_idx" ON "character_variations" USING btree ("base_asset_id");--> statement-breakpoint
CREATE INDEX "characters_org_status_idx" ON "characters" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "characters_user_created_idx" ON "characters" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "characters_type_idx" ON "characters" USING btree ("type");--> statement-breakpoint
CREATE INDEX "consistency_scores_character_idx" ON "consistency_scores" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "consistency_scores_asset_idx" ON "consistency_scores" USING btree ("asset_id");