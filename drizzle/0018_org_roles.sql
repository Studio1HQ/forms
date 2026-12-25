-- Organizations get four roles in place of two: owner, admin, editor and viewer (src/lib/roles.ts).
ALTER TABLE "org_members" ALTER COLUMN "role" SET DEFAULT 'viewer';--> statement-breakpoint
ALTER TABLE "org_invites" ADD COLUMN "role" text DEFAULT 'viewer' NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ADD COLUMN "invite_role" text DEFAULT 'viewer' NOT NULL;--> statement-breakpoint
-- A member could change and publish forms, which is what an editor does. Nobody loses anything.
UPDATE "org_members" SET "role" = 'editor' WHERE "role" = 'member';--> statement-breakpoint
-- Invites that were already sent, and links that are already out, keep giving what they gave.
UPDATE "org_invites" SET "role" = 'editor';--> statement-breakpoint
UPDATE "orgs" SET "invite_role" = 'editor';
