import { getUser } from "@/lib/auth";
import { isImageId } from "@/lib/design";
import { getReadableForm } from "@/lib/forms";
import { fail } from "@/lib/http";
import { readUpload } from "@/lib/uploads";

/** A picture someone sent with their response. Only for the people who can read the form's responses. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; upload: string }> }) {
  const { id, upload } = await params;
  const user = await getUser();
  if (!user) return fail(401, "Log in to see this picture.");
  const found = await getReadableForm(id, user.id);
  if (!found) return fail(404, "This form doesn't exist.");
  const jpeg = isImageId(upload) ? await readUpload(found.form.id, upload) : null;
  if (!jpeg) return fail(404, "This picture has been deleted.");
  return new Response(new Uint8Array(jpeg), {
    headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
