import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const t = schema.users;

export const NO_CREDITS = "You've used all your credits. Get more, or start from the hackathon form or a blank one.";

/**
 * Runs one AI request for one credit. It is taken once the request has worked, so nobody pays for one that failed, or
 * that ended because they closed the page while it ran. Null means they have none left.
 */
export async function withCredit<T>(userId: string, work: () => Promise<T>): Promise<T | null> {
  const db = await getDb();
  const [user] = await db.select({ credits: t.credits }).from(t).where(eq(t.id, userId));
  if (!user || user.credits < 1) return null;
  const made = await work();
  // Checked and taken in one statement, so parallel requests can't spend the same credit.
  const taken = await db
    .update(t)
    .set({ credits: sql`${t.credits} - 1` })
    .where(and(eq(t.id, userId), gt(t.credits, 0)))
    .returning({ id: t.id });
  return taken.length ? made : null;
}

