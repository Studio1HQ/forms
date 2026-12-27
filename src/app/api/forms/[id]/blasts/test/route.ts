import { blastAccess } from "@/lib/blast-access";
import { BLAST_TEXT, wordsSchema } from "@/lib/blast-people";
import { testBlast } from "@/lib/blasts";
import { fail, readJson } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";

/** Sends the message to the person writing it, to see how it arrives. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const found = await blastAccess(request, (await params).id);
  if (found instanceof Response) return found;
  const parsed = wordsSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, `Write a subject of up to ${BLAST_TEXT.subject} characters and a message of up to ${BLAST_TEXT.message.toLocaleString("en")}.`);
  const problem = await testBlast(found.form, found.user, parsed.data, await siteOrigin());
  return problem ? fail(422, problem) : Response.json({ to: found.user.email });
}
