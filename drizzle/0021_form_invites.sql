CREATE TABLE "form_invites" (
	"form_id" uuid NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "form_invites_form_id_email_pk" PRIMARY KEY("form_id","email")
);
--> statement-breakpoint
CREATE TABLE "invitees" (
	"hash" text PRIMARY KEY NOT NULL,
	"token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"stopped_at" timestamp with time zone,
	CONSTRAINT "invitees_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "form_invites" ADD CONSTRAINT "form_invites_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "form_invites_email_idx" ON "form_invites" USING btree ("email","created_at");