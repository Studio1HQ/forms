import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

const t = schema.apiKeys;
const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Returns the full key once. It can't be read again. */
export async function createApiKey(userId: string) {
  const db = await getDb();
  const [{ total }] = await db.select({ total: count() }).from(t).where(eq(t.userId, userId));
  if (total >= 20) return null;
  const key = `onef_${randomBytes(32).toString("base64url")}`;
  const [row] = await db
    .insert(t)
    .values({ userId, hash: hashKey(key), hint: key.slice(-4) })
    .returning({ id: t.id, hint: t.hint });
  return { ...row, key };
}

export async function listApiKeys(userId: string) {
  const db = await getDb();
  return db
    .select({ id: t.id, hint: t.hint, lastUsedAt: t.lastUsedAt })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(desc(t.createdAt));
}

export async function deleteApiKey(userId: string, id: string) {
  await (await getDb()).delete(t).where(and(eq(t.id, id), eq(t.userId, userId)));
}

/** The user id behind an "Authorization: Bearer" header, or null. */
export async function userFromApiKey(request: Request): Promise<string | null> {
  const key = /^Bearer (onef_[\w-]{43})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!key) return null;
  const db = await getDb();
  const [row] = await db.update(t).set({ lastUsedAt: new Date() }).where(eq(t.hash, hashKey(key))).returning({ userId: t.userId });
  return row?.userId ?? null;
}
