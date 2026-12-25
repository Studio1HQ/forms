import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { fail, readJson } from "@/lib/http";
import { orgName } from "@/lib/org-name";
import { enterOrg, type OrgContext } from "@/lib/org-request";

export async function PATCH(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "manageOrg");
  if (stop) return stop;
  const parsed = orgName.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  await (await getDb()).update(schema.orgs).set(parsed.data).where(eq(schema.orgs.id, org.id));
  return Response.json({ ok: true });
}

/** Its forms go back to the people who made them. */
export async function DELETE(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "manageOrg");
  if (stop) return stop;
  await (await getDb()).delete(schema.orgs).where(eq(schema.orgs.id, org.id));
  return Response.json({ ok: true });
}
