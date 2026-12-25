import { and, desc, eq, notInArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/forms";
import { allow, fail, isSameOrigin } from "@/lib/http";

const MAX_BYTES = 500_000;
const KEPT = 5;

/** Stores a banner. The editor has already cropped it and turned it into a JPEG. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getOwnedForm((await params).id, user.id);
  if (!form) return fail(404, "This form doesn't exist.");
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return fail(413, "This picture is too large.");
  if (!(await allow("banner", user.id, 60, 3600))) return fail(429, "Too many uploads. Try again later.");

  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return fail(413, "This picture is too large.");
  if (bytes.subarray(0, 3).toString("hex") !== "ffd8ff") return fail(400, "Choose a JPG, PNG or WebP picture.");

  const db = await getDb();
  const t = schema.banners;
  const [{ id }] = await db.insert(t).values({ formId: form.id, jpeg: bytes.toString("base64") }).returning({ id: t.id });
  // Keep a few earlier ones: the live form shows the old banner until this change is saved.
  const latest = db.select({ id: t.id }).from(t).where(eq(t.formId, form.id)).orderBy(desc(t.createdAt)).limit(KEPT);
  await db.delete(t).where(and(eq(t.formId, form.id), notInArray(t.id, latest)));
  return Response.json({ id });
}
