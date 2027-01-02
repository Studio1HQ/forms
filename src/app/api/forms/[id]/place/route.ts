import { z } from "zod";
import { getUser } from "@/lib/auth";
import { placeForm } from "@/lib/folders";
import { getReadableForm } from "@/lib/forms";
import { fail, isSameOrigin, readJson } from "@/lib/http";

const body = z
  .object({ archived: z.boolean().optional(), /** Null takes it out of its folder. */ folderId: z.uuid().nullable().optional() })
  .refine(({ archived, folderId }) => archived !== undefined || folderId !== undefined);

/** Where a form is listed: in the archive or not, and in which folder. For everyone who sees the same list. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const found = await getReadableForm((await params).id, user.id);
  if (!found?.canEdit) return fail(404, "This form doesn't exist.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose a folder.");
  return (await placeForm(found.form, parsed.data)) ? Response.json({ ok: true }) : fail(404, "This folder doesn't exist any more.");
}
