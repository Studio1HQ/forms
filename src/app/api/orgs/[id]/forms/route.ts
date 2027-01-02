import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { fail, readJson } from "@/lib/http";
import { enterOrg, type OrgContext } from "@/lib/org-request";
import { can } from "@/lib/roles";

const t = schema.forms;
const body = z.object({ formId: z.uuid() });
const MISSING = "This form doesn't exist.";

/** Puts a form in the organization. Only the person who made it can, and not as a viewer. */
export async function POST(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "editForms");
  if (stop) return stop;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose a form.");
  const moved = await (await getDb()).update(t).set({ orgId: org.id, folderId: null }).where(and(eq(t.id, parsed.data.formId), eq(t.ownerId, user.id))).returning({ id: t.id });
  return moved.length ? Response.json({ ok: true }) : fail(404, MISSING);
}

/** Takes a form out. It goes back to the person who made it. */
export async function DELETE(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context);
  if (stop) return stop;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose a form.");
  const moved = await (await getDb())
    .update(t)
    .set({ orgId: null, folderId: null })
    .where(and(eq(t.id, parsed.data.formId), eq(t.orgId, org.id), can(org.role, "manageForms") ? sql`true` : eq(t.ownerId, user.id)))
    .returning({ id: t.id });
  return moved.length ? Response.json({ ok: true }) : fail(404, MISSING);
}
