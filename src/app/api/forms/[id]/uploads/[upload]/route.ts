import { getUser } from "@/lib/auth";
import { isImageId } from "@/lib/design";
import { savedAs } from "@/lib/file-kind";
import { getReadableForm } from "@/lib/forms";
import { fail } from "@/lib/http";
import { readUpload } from "@/lib/uploads";

/** A picture or file someone sent with their response. Only for the people who can read the form's responses. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; upload: string }> }) {
  const { id, upload } = await params;
  const user = await getUser();
  if (!user) return fail(401, "Log in to see this file.");
  const found = await getReadableForm(id, user.id);
  if (!found) return fail(404, "This form doesn't exist.");
  const sent = isImageId(upload) ? await readUpload(found.form.id, upload) : null;
  if (!sent) return fail(404, "This file has been deleted.");
  return new Response(new Uint8Array(sent.bytes), {
    headers: {
      "content-type": sent.mime,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      // A file is exactly what a stranger sent, so it is saved and not opened. If it were, next.config.ts keeps its scripts from running.
      ...(sent.name && { "content-disposition": savedAs(sent.name) }),
    },
  });
}
