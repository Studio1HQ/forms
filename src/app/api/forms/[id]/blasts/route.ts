import { z } from "zod";
import { blastAccess } from "@/lib/blast-access";
import { audienceSchema, BLAST_TEXT, wordsSchema } from "@/lib/blast-people";
import { createBlast } from "@/lib/blasts";
import { allow, fail, readJson } from "@/lib/http";

const body = wordsSchema.extend({ id: z.uuid(), people: z.number().int().min(1), audience: audienceSchema });

/** Makes a blast and stores who it goes to. The page then asks "send" until everyone has it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const found = await blastAccess(request, (await params).id);
  if (found instanceof Response) return found;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, `Write a subject of up to ${BLAST_TEXT.subject} characters and a message of up to ${BLAST_TEXT.message.toLocaleString("en")}.`);
  if (!(await allow("blast-tries", found.user.id, 30, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const result = await createBlast(found.form, found.user, parsed.data);
  if ("blast" in result) return Response.json(result);
  const { problem, ...now } = result;
  return fail(422, problem, now);
}
