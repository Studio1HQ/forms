import { blastAccess } from "@/lib/blast-access";
import { audienceSchema } from "@/lib/blast-people";
import { blastAllowance, reach } from "@/lib/blasts";
import { allow, fail, readJson } from "@/lib/http";

/** How many people a group has, before anything is sent. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await blastAccess(request, (await params).id);
  if (access instanceof Response) return access;
  const parsed = audienceSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose who gets it.");
  if (!(await allow("blast-reach", access.user.id, 300, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const [found, allowance] = await Promise.all([reach(access.form, parsed.data), blastAllowance(access.form.ownerId)]);
  if ("problem" in found) return fail(422, found.problem);
  return Response.json({ people: found.emails.length, stopped: found.stopped, allowance });
}
