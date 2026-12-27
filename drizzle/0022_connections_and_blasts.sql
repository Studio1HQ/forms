CREATE TABLE "blast_people" (
	"blast_id" uuid NOT NULL,
	"email" text NOT NULL,
	"state" text DEFAULT 'waiting' NOT NULL,
	CONSTRAINT "blast_people_blast_id_email_pk" PRIMARY KEY("blast_id","email")
);
--> statement-breakpoint
CREATE TABLE "blast_readers" (
	"owner_id" uuid NOT NULL,
	"hash" text NOT NULL,
	"token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"stopped_at" timestamp with time zone,
	CONSTRAINT "blast_readers_owner_id_hash_pk" PRIMARY KEY("owner_id","hash"),
	CONSTRAINT "blast_readers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "blasts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"form_id" uuid NOT NULL,
	"by_user_id" uuid,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"audience" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "connections" (
	"form_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"target" text NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"tab" integer,
	"columns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"problem" text DEFAULT '' NOT NULL,
	"locked_until" timestamp with time zone,
	"last_at" timestamp with time zone,
	"by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_form_id_kind_pk" PRIMARY KEY("form_id","kind")
);
--> statement-breakpoint
CREATE TABLE "sheet_queue" (
	"submission_id" uuid PRIMARY KEY NOT NULL,
	"form_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "uploads" ALTER COLUMN "expires_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "uploads" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "uploads" ADD COLUMN "mime" text;--> statement-breakpoint
ALTER TABLE "blast_people" ADD CONSTRAINT "blast_people_blast_id_blasts_id_fk" FOREIGN KEY ("blast_id") REFERENCES "public"."blasts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blast_readers" ADD CONSTRAINT "blast_readers_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blasts" ADD CONSTRAINT "blasts_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blasts" ADD CONSTRAINT "blasts_by_user_id_users_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_by_user_id_users_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sheet_queue" ADD CONSTRAINT "sheet_queue_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sheet_queue" ADD CONSTRAINT "sheet_queue_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blast_people_state_idx" ON "blast_people" USING btree ("blast_id","state");--> statement-breakpoint
CREATE INDEX "blasts_form_idx" ON "blasts" USING btree ("form_id","created_at");--> statement-breakpoint
CREATE INDEX "connections_target_idx" ON "connections" USING btree ("target");--> statement-breakpoint
CREATE INDEX "sheet_queue_form_idx" ON "sheet_queue" USING btree ("form_id");