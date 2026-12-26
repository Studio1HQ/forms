import { MOST_UPLOADS, UPLOAD_BYTES } from "@/lib/form";
import { getFormBySlug } from "@/lib/forms";
import { allow, clientIp, fail } from "@/lib/http";
import { addUpload } from "@/lib/uploads";

/**
 * Stores a picture for an upload question, before the response is sent. The page has already sized it and turned
 * it into a JPEG. The answer to the question is the id this returns.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  if (!form || form.status === "draft") return fail(404, "This form doesn't exist.");
  if (form.status === "closed") return fail(410, "This form has closed and no longer takes responses.");
  const fieldId = new URL(request.url).searchParams.get("field") ?? "";
  if (!form.doc.fields.some((f) => f.id === fieldId && f.type === "upload")) return fail(404, "This question doesn't take a picture.");

  if (Number(request.headers.get("content-length")) > UPLOAD_BYTES) return fail(413, "This picture is too large.");
  if (!(await allow("upload", `${form.id}|${clientIp(request)}`, MOST_UPLOADS.person, 3600))) {
    return fail(429, "Too many pictures from this network. Try again in an hour.");
  }
  // A form can't be used to fill the storage.
  if (!(await allow("upload-form", form.id, MOST_UPLOADS.form, 86_400))) {
    return fail(429, "This form has taken too many pictures today. Try again tomorrow.");
  }

  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > UPLOAD_BYTES) return fail(413, "This picture is too large.");
  if (bytes.subarray(0, 3).toString("hex") !== "ffd8ff") return fail(400, "Choose a JPG, PNG or WebP picture.");
  const id = await addUpload(form.id, fieldId, bytes);
  return id ? Response.json({ id }) : fail(503, "Pictures can't be added right now. Try again later.");
}
