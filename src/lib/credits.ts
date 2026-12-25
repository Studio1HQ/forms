import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const t = schema.users;

export const NO_CREDITS = "You've used all your credits. Get more, or start from the hackathon form or a blank one.";

/** Runs one AI request for one credit. The credit is returned if the request fails. Null means none are left. */
export async function withCredit<T>(userId: string, work: () => Promise<T>): Promise<T | null> {
  const db = await getDb();
  // Checked and taken in one statement, so parallel requests can't spend the same credit.
  const taken = await db
    .update(t)
    .set({ credits: sql`${t.credits} - 1` })
    .where(and(eq(t.id, userId), gt(t.credits, 0)))
    .returning({ id: t.id });
  if (!taken.length) return null;
  try {
    return await work();
  } catch (error) {
    await db.update(t).set({ credits: sql`${t.credits} + 1` }).where(eq(t.id, userId));
    throw error;
  }
}

