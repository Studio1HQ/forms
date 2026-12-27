import { cleanFileName, kindOf, mimeOf, NOT_A_FILE } from "@/lib/file-kind";
import { FILE_BYTES, MOST_FILE_BYTES, MOST_UPLOADS, statusNow, UPLOAD_BYTES } from "@/lib/form";
import { getFormBySlug } from "@/lib/forms";
import { allow, clientIp, fail, readBytes, take } from "@/lib/http";
import { addUpload } from "@/lib/uploads";

/** The name the page sent with a file. It is in a header, because addresses end up in logs. */
function sentName(request: Request): string {
  try {
    return decodeURIComponent(request.headers.get("x-file-name") ?? "");
  } catch {
    return "";
  }
}

/**
 * Stores a picture for an upload question, before the response is sent. The page has already sized it and turned
 * it into a JPEG. A question that keeps the original gets the file as it is. The answer to the question is the id this returns.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  if (!form || form.status === "draft") return fail(404, "This form doesn't exist.");
  if (statusNow(form) === "closed") return fail(410, "This form has closed and no longer takes responses.");
  const fieldId = new URL(request.url).searchParams.get("field") ?? "";
  const field = form.doc.fields.find((f) => f.id === fieldId && f.type === "upload");
  if (!field) return fail(404, "This question doesn't take a picture.");

  const most = field.original ? FILE_BYTES : UPLOAD_BYTES;
  const tooLarge = () => fail(413, field.original ? `This file is larger than ${FILE_BYTES / 1_000_000} MB.` : "This picture is too large.");
  if (Number(request.headers.get("content-length")) > most) return tooLarge();
  const ip = clientIp(request);
  // One network gets so many on one form, and so many on all forms together.
  if (!(await allow("upload", `${form.id}|${ip}`, MOST_UPLOADS.person, 3600)) || !(await allow("upload-network", ip, MOST_UPLOADS.network, 3600))) {
    return fail(429, `Too many ${field.original ? "files" : "pictures"} from this network. Try again in an hour.`);
  }
  // A form can't be used to fill the storage.
  if (!(await allow("upload-form", form.id, MOST_UPLOADS.form, 86_400))) {
    return fail(429, `This form has taken too many ${field.original ? "files" : "pictures"} today. Try again tomorrow.`);
  }

  const bytes = await readBytes(request, most);
  if (!bytes) return tooLarge();
  if (field.original) {
    const kind = kindOf(bytes);
    if (!kind) return fail(400, NOT_A_FILE);
    if (!(await take("upload-bytes", `${form.id}|${ip}`, bytes.length, MOST_FILE_BYTES.person, 3600)) || !(await take("upload-bytes-network", ip, bytes.length, MOST_FILE_BYTES.network, 3600))) {
      return fail(429, "Too many large files from this network. Try again in an hour.");
    }
    const name = cleanFileName(sentName(request), kind);
    const id = await addUpload(form, fieldId, bytes, { name, mime: mimeOf(kind) });
    return id ? Response.json({ id }) : fail(503, "Files can't be added right now. Try again later.");
  }
  if (bytes.subarray(0, 3).toString("hex") !== "ffd8ff") return fail(400, "Choose a JPG, PNG or WebP picture.");
  const id = await addUpload(form, fieldId, bytes);
  return id ? Response.json({ id }) : fail(503, "Pictures can't be added right now. Try again later.");
}
