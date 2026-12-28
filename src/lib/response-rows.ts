import "server-only";
import { and, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isUuid } from "./forms";
import { personOf } from "./responses";

export const PAGE = 100;
const { submissions: t, referrals } = schema;

const columns = { id: t.id, answers: t.answers, createdAt: t.createdAt, community: referrals.name };
type Db = Awaited<ReturnType<typeof getDb>>;
const select = (db: Db, match: SQL | undefined) => db.select(columns).from(t).leftJoin(referrals, eq(referrals.id, t.referralId)).where(match);
const newest = [desc(t.createdAt), desc(t.id)];

/** Responses that answered a question. */
export const answering = (questionId: string) => sql`${t.answers} @> ${JSON.stringify([{ id: questionId }])}::jsonb`;

export async function countResponses(match: SQL | undefined) {
  const [{ total }] = await (await getDb()).select({ total: count() }).from(t).where(match);
  return total;
}

/** Newest first. Pages count from 1. */
export async function listResponses(match: SQL | undefined, page = 1) {
  return select(await getDb(), match).orderBy(...newest).limit(PAGE).offset((page - 1) * PAGE);
}

/** One response and its neighbours: the one asked for, or the newest. */
export async function openResponse(match: SQL | undefined, id: string) {
  const db = await getDb();
  if (isUuid(id)) {
    const at = sql`(select created_at, id from submissions where id = ${id})`;
    const newer = and(match, sql`(${t.createdAt}, ${t.id}) > ${at}`);
    const [[row], place, [before], [after]] = await Promise.all([
      select(db, and(match, eq(t.id, id))),
      countResponses(newer),
      db.select({ id: t.id }).from(t).where(newer).orderBy(t.createdAt, t.id).limit(1),
      db.select({ id: t.id }).from(t).where(and(match, sql`(${t.createdAt}, ${t.id}) < ${at}`)).orderBy(...newest).limit(1),
    ]);
    if (row) return { row, place: place + 1, newer: before?.id, older: after?.id };
  }
  const [row, next] = await select(db, match).orderBy(...newest).limit(2);
  return row ? { row, place: 1, newer: undefined, older: next?.id } : null;
}

/** How many responses each of these email addresses sent to the form, for the ones that sent more than one. */
export async function repeatSenders(formId: string, emails: string[]): Promise<Map<string, number>> {
  const asked = [...new Set(emails.filter(Boolean).map((email) => email.toLowerCase()))];
  if (!asked.length) return new Map();
  // The first one in a response, as in personOf. Another could be a teammate's.
  const email = sql<string>`lower(trim(jsonb_path_query_first(${t.answers}, '$[*] ? (@.type == "email" && @.value != "")')->>'value'))`;
  const rows = await (await getDb())
    .select({ email, sent: count() })
    .from(t)
    .where(and(eq(t.formId, formId), inArray(email, asked)))
    .groupBy(sql`1`)
    .having(sql`count(*) > 1`);
  return new Map(rows.map((row) => [row.email, row.sent]));
}

/** How many responses came in, lately and in all, and the newest few. */
export async function glance(formId: string) {
  const db = await getDb();
  const match = eq(t.formId, formId);
  const since = (span: string) => sql<number>`(count(*) filter (where ${t.createdAt} > now() - ${span}::interval))::int`;
  const [[counts], latest] = await Promise.all([
    db.select({ total: count(), day: since("24 hours"), week: since("7 days") }).from(t).where(match),
    db.select({ id: t.id, answers: t.answers, createdAt: t.createdAt }).from(t).where(match).orderBy(...newest).limit(5),
  ]);
  return { ...counts, latest: latest.map(({ id, answers, createdAt }) => ({ id, ...personOf(answers), at: createdAt.toISOString() })) };
}
export type Glance = Awaited<ReturnType<typeof glance>>;
