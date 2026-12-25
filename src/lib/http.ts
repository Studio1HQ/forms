import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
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

// On Cloudflare the visitor can put anything at the start of x-forwarded-for, but not in cf-connecting-ip.
export const clientIp = (request: Request) =>
  (onWorkers && request.headers.get("cf-connecting-ip")) ||
  request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
  request.headers.get("x-real-ip") ||
  "local";

/** Counters that have run out say nothing any more, so they don't stay in the database. */
export const clearCounters = async () => (await getDb()).delete(schema.rateLimits).where(lt(schema.rateLimits.resetAt, sql`now()`));

/** Fixed-window limiter kept in Postgres, so it holds across server instances. */
export async function allow(name: string, subject: string, limit: number, windowSeconds: number): Promise<boolean> {
  const db = await getDb();
  const key = `${name}:${createHash("sha256").update(subject).digest("hex").slice(0, 32)}`;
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
