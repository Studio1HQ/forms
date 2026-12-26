import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema } from "@/db";
import { PLANS, planDates, settled, type Period } from "./plans";

const t = schema.users;
const { planChanges } = schema;

export type PlanChange = {
  userId: string;
  /** An id from lib/plans.ts. "free" ends a paid plan at once. */
  plan: string;
  period?: Period;
  /** Paid until then, when the payment provider says so. Otherwise a month or a year from now. */
  until?: Date;
  /** "team" for a Studio1 member, or the name of the payment provider. */
  source: string;
  byUserId?: string;
  /** The provider's id for the event. A second change with the same one does nothing. */
  ref?: string;
  note?: string;
};

/**
 * The one way an account gets a plan: a Studio1 member does it, or a payment provider's webhook will.
 * A paid plan starts with its full credits, which replace what was left. Paying again for the plan someone has
 * adds the time to what they already paid for, and the new credits come when that time starts.
 * Returns a problem, or whether it was applied.
 */
export async function setPlan(change: PlanChange, now = new Date()): Promise<{ problem: string } | { applied: boolean }> {
  const plan = PLANS.find((p) => p.id === change.plan);
  if (!plan) return { problem: "This plan doesn't exist." };
  const db = await getDb();
  const [user] = await db.select({ plan: t.plan, planUntil: t.planUntil }).from(t).where(eq(t.id, change.userId));
  if (!user) return { problem: "This account doesn't exist." };

  const paid = plan.id !== "free";
  const period = paid ? (change.period ?? "monthly") : null;
  // Paying again before the time is up: the new time starts where the old ends, and so do its credits.
  const renews = paid && user.plan === plan.id && user.planUntil !== null && user.planUntil > now;
  const from = renews ? user.planUntil! : now;
  const dates = period ? planDates(period, from) : { planUntil: null, creditsResetAt: null };
  const planUntil = period ? (change.until ?? dates.planUntil) : null;
  const firstReset = renews ? from : dates.creditsResetAt;
  const creditsResetAt = planUntil && firstReset && firstReset < planUntil ? firstReset : null;
  const credits = renews ? sql`credits` : sql`${paid ? plan.credits : 0}`;
  const at = (date: Date | null) => sql`${date ? date.toISOString() : null}::timestamptz`;

  // One statement, so the change and its record happen together or not at all, and a repeated event changes nothing.
  const result: unknown = await db.execute(sql`
    with recorded as (
      insert into plan_changes (user_id, plan, period, until, source, by_user_id, ref, note)
      values (${change.userId}::uuid, ${plan.id}, ${period}, ${at(planUntil)}, ${change.source}, ${change.byUserId ?? null}::uuid, ${change.ref ?? null}, ${change.note ?? ""})
      on conflict (ref) do nothing
      returning id
    )
    update users
    set plan = ${plan.id}, plan_period = ${period}, plan_until = ${at(planUntil)}, credits_reset_at = ${at(creditsResetAt)}, credits = ${credits}, updated_at = now()
    where id = ${change.userId}::uuid and exists (select 1 from recorded)
    returning id`);
  const rows = Array.isArray(result) ? result : (result as { rows: unknown[] }).rows;
  return { applied: rows.length > 0 };
}

/**
 * Brings an account up to date: a plan that ran out goes back to Free, and a new month of a longer plan gets new credits.
 * Returns the new plan and credits, or null if nothing was due. Runs when someone opens a page, so nothing has to run on a timer.
 */
export async function settleAccount(userId: string, now = new Date()) {
  const db = await getDb();
  const [user] = await db.select({ plan: t.plan, planUntil: t.planUntil, creditsResetAt: t.creditsResetAt }).from(t).where(eq(t.id, userId));
  const due = user && settled(user, now);
  if (!due) return null;
  // Only if nothing changed in between, so two pages opened at once can't make the credits new twice.
  const same = and(eq(t.id, userId), eq(t.plan, user.plan), eq(t.planUntil, user.planUntil!), user.creditsResetAt ? eq(t.creditsResetAt, user.creditsResetAt) : isNull(t.creditsResetAt));
  const [changed] = await db.update(t).set({ ...due, updatedAt: now }).where(same).returning({ plan: t.plan, credits: t.credits, planUntil: t.planUntil, creditsResetAt: t.creditsResetAt });
  if (!changed) return null;
  if (due.plan === "free") await db.insert(planChanges).values({ userId, plan: "free", source: "ended", note: `${user.plan} ran out` });
  return changed;
}

/** For the team: an account by its email, with what it has now. */
export async function findAccount(email: string) {
  const [user] = await (await getDb())
    .select({ id: t.id, name: t.name, email: t.email, plan: t.plan, planPeriod: t.planPeriod, planUntil: t.planUntil, creditsResetAt: t.creditsResetAt, credits: t.credits })
    .from(t)
    .where(eq(t.email, email));
  return user ?? null;
}

/** For the team: the newest changes of plan, with who they were for and who made them. */
export async function listPlanChanges(limit = 100) {
  const by = alias(t, "by");
  return (await getDb())
    .select({ id: planChanges.id, email: t.email, plan: planChanges.plan, period: planChanges.period, until: planChanges.until, source: planChanges.source, by: by.name, note: planChanges.note, createdAt: planChanges.createdAt })
    .from(planChanges)
    .innerJoin(t, eq(t.id, planChanges.userId))
    .leftJoin(by, eq(by.id, planChanges.byUserId))
    .orderBy(desc(planChanges.createdAt))
    .limit(limit);
}
