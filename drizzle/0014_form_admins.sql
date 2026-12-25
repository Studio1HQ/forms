CREATE TABLE "form_admins" (
	"form_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "form_admins_form_id_user_id_pk" PRIMARY KEY("form_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "forms" ADD COLUMN "admin_token" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "form_admins" ADD CONSTRAINT "form_admins_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_admins" ADD CONSTRAINT "form_admins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "form_admins_user_idx" ON "form_admins" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "forms" ADD CONSTRAINT "forms_admin_token_unique" UNIQUE("admin_token");