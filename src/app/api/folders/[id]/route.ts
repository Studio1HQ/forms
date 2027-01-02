import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { findFolder, folderName } from "@/lib/folders";
import { fail, isSameOrigin, readJson } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };
const body = z.object({ name: folderName });
const { folders } = schema;

async function find(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  return (await findFolder((await params).id, user.id)) ?? fail(404, "This folder doesn't exist.");
}

export async function PATCH(request: Request, context: Context) {
  const folder = await find(request, context);
  if (folder instanceof Response) return folder;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  await (await getDb()).update(folders).set(parsed.data).where(eq(folders.id, folder.id));
  return Response.json({ ok: true });
}

/** Its forms stay, and are in no folder afterwards. */
export async function DELETE(request: Request, context: Context) {
  const folder = await find(request, context);
  if (folder instanceof Response) return folder;
  await (await getDb()).delete(folders).where(eq(folders.id, folder.id));
  return Response.json({ ok: true });
}
