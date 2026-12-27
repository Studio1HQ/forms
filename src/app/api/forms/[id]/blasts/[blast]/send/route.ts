import { blastAccess } from "@/lib/blast-access";
import { sendSome } from "@/lib/blasts";
import { isUuid } from "@/lib/forms";
import { allow, fail } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";

/** Emails the next few hundred people of a blast. Answers with how far it is, and a problem if something stopped it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; blast: string }> }) {
  const { id, blast } = await params;
  const found = await blastAccess(request, id);
  if (found instanceof Response) return found;
  if (!(await allow("blast-send", found.user.id, 1000, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const result = isUuid(blast) ? await sendSome(found.form, blast, found.user, await siteOrigin()) : null;
  return result ? Response.json(result) : fail(404, "This message doesn't exist.");
}
