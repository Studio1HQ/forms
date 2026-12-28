CREATE TABLE "org_icons" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"jpeg" text NOT NULL,
	CONSTRAINT "org_icons_id_unique" UNIQUE("id")
);
--> statement-breakpoint
ALTER TABLE "org_icons" ADD CONSTRAINT "org_icons_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE cascade ON UPDATE no action;