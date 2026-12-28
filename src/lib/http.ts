import "server-only";
import { createHash } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { getDb, onWorkers, schema } from "@/db";

export const fail = (status: number, error: string, extra: object = {}) =>
  Response.json({ error, ...extra }, { status });

/** Blocks cross-site requests to cookie-authenticated endpoints. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function readJson(request: Request, maxBytes = 200_000): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * The body of a request or an answer as bytes, or nothing when it is larger than "most". Reading stops at that point,
 * so a body that says nothing about its size, or lies about it, is never held whole.
 */
export async function readBytes(from: Request | Response, most: number): Promise<Buffer | null> {
  if (Number(from.headers.get("content-length")) > most) return null;
  const reader = from.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks);
    size += value.byteLength;
    if (size > most) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
}

// On Cloudflare the visitor can put anything at the start of x-forwarded-for, but not in cf-connecting-ip.
export const clientIp = (request: Request) =>
  (onWorkers && request.headers.get("cf-connecting-ip")) ||
  request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
  request.headers.get("x-real-ip") ||
  "local";

/** Counters that have run out say nothing any more, so they don't stay in the database. */
export const clearCounters = async () => (await getDb()).delete(schema.rateLimits).where(lt(schema.rateLimits.resetAt, sql`now()`));

/** Holds no address or id as it is, only a coded version. */
const counter = (name: string, subject: string) => `${name}:${createHash("sha256").update(subject).digest("hex").slice(0, 32)}`;

/** Fixed-window limiter kept in Postgres, so it holds across server instances. */
export async function allow(name: string, subject: string, limit: number, windowSeconds: number): Promise<boolean> {
  const db = await getDb();
  const key = counter(name, subject);
  const t = schema.rateLimits;
  const [row] = await db
    .insert(t)
    .values({ key, count: 1, resetAt: sql`now() + make_interval(secs => ${windowSeconds}::int)` })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        count: sql`case when ${t.resetAt} < now() then 1 else ${t.count} + 1 end`,
        resetAt: sql`case when ${t.resetAt} < now() then excluded.reset_at else ${t.resetAt} end`,
      },
    })
    .returning({ count: t.count });
  return row.count <= limit;
}

/** Counts several at once towards a limit, or none of them when they don't all fit. */
export async function take(name: string, subject: string, amount: number, limit: number, windowSeconds: number): Promise<boolean> {
  if (amount > limit) return false;
  const t = schema.rateLimits;
  const rows = await (await getDb())
    .insert(t)
    .values({ key: counter(name, subject), count: amount, resetAt: sql`now() + make_interval(secs => ${windowSeconds}::int)` })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        count: sql`case when ${t.resetAt} < now() then excluded.count else ${t.count} + excluded.count end`,
        resetAt: sql`case when ${t.resetAt} < now() then excluded.reset_at else ${t.resetAt} end`,
      },
      setWhere: sql`${t.resetAt} < now() or ${t.count} + excluded.count <= ${limit}::int`,
    })
    .returning({ count: t.count });
  return rows.length > 0;
}

/** For what was counted but didn't happen. */
export async function giveBack(name: string, subject: string, amount: number) {
  const t = schema.rateLimits;
  await (await getDb()).update(t).set({ count: sql`greatest(0, ${t.count} - ${amount}::int)` }).where(eq(t.key, counter(name, subject)));
}

/** How much of a limit is used, and when it starts again. */
export async function taken(name: string, subject: string): Promise<{ count: number; resetAt: Date | null }> {
  const t = schema.rateLimits;
  const [row] = await (await getDb()).select({ count: t.count, resetAt: t.resetAt }).from(t).where(and(eq(t.key, counter(name, subject)), gt(t.resetAt, sql`now()`), gt(t.count, 0)));
  return row ?? { count: 0, resetAt: null };
}
