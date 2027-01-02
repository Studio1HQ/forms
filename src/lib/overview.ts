import "server-only";
import { and, count, desc, eq, inArray, isNotNull, max, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { editableBy, listedStatus, visibleTo } from "./forms";
import { groupReferrers } from "./referrers";

const { folders, forms, formAdmins, orgs, submissions: s, views: v, referrals: r } = schema;
const recent = (column: typeof s.createdAt | typeof v.createdAt) => sql<number>`(count(*) filter (where ${column} > now() - interval '30 days'))::int`;

export type OverviewForm = {
  id: string;
  title: string;
  status: "draft" | "live" | "closed";
  org: string | null;
  /** Null for people it is only shared with, who don't see the folders. */
  folder: string | null;
  archived: boolean;
  responses: number;
  /** Null for people who can't see the form's Insights. */
  views: number | null;
  lastResponse: string | null;
  createdAt: string;
  canEdit: boolean;
};

/** Every form this person can open, with its numbers and its referral codes. Views follow the rule of the Insights page: only for people who can change the form. */
export async function loadOverview(userId: string) {
  const db = await getDb();
  const shared = db.select({ id: formAdmins.formId }).from(formAdmins).where(eq(formAdmins.userId, userId));
  const rows = await db
    .select({
      id: forms.id,
      title: sql<string>`forms.doc->>'title'`,
      status: listedStatus,
      org: orgs.name,
      folder: sql<string | null>`case when ${visibleTo(userId)} then ${folders.name} end`,
      archived: sql<boolean>`(forms.archived_at is not null and ${visibleTo(userId)} is true)`,
      responses: forms.responses,
      createdAt: forms.createdAt,
      canEdit: sql<boolean>`(${editableBy(userId)} is true)`,
    })
    .from(forms)
    .leftJoin(orgs, eq(orgs.id, forms.orgId))
    .leftJoin(folders, eq(folders.id, forms.folderId))
    .where(or(visibleTo(userId), inArray(forms.id, shared)))
    .orderBy(desc(forms.createdAt));

  const ids = rows.map((row) => row.id);
  const editable = rows.filter((row) => row.canEdit).map((row) => row.id);
  const [answered, opened, codes, registered, followed] = await Promise.all([
    db.select({ formId: s.formId, last: max(s.createdAt), recent: recent(s.createdAt), stars: count(s.dedupeKey) }).from(s).where(inArray(s.formId, ids)).groupBy(s.formId),
    db.select({ formId: v.formId, all: count(), recent: recent(v.createdAt) }).from(v).where(inArray(v.formId, editable)).groupBy(v.formId),
    db.select({ id: r.id, formId: r.formId, name: r.name, code: r.code, active: r.active }).from(r).where(inArray(r.formId, ids)),
    db.select({ id: s.referralId, count: count(), stars: count(s.dedupeKey) }).from(s).where(and(inArray(s.formId, ids), isNotNull(s.referralId))).groupBy(s.referralId),
    db.select({ id: v.referralId, count: count() }).from(v).where(and(inArray(v.formId, editable), isNotNull(v.referralId))).groupBy(v.referralId),
  ]);

  const answeredBy = new Map(answered.map((row) => [row.formId, row]));
  const openedBy = new Map(opened.map((row) => [row.formId, row]));
  const registrations = new Map(registered.map((row) => [row.id, row]));
  const opens = new Map(followed.map((row) => [row.id, row.count]));
  const formOf = new Map(rows.map((row) => [row.id, row]));
  const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);
  const having = (status: OverviewForm["status"]) => rows.filter((row) => !row.archived && row.status === status).length;

  return {
    totals: {
      forms: rows.length,
      live: having("live"),
      drafts: having("draft"),
      closed: having("closed"),
      archived: rows.filter((row) => row.archived).length,
      responses: sum(rows.map((row) => row.responses)),
      recentResponses: sum(answered.map((row) => row.recent)),
      views: sum(opened.map((row) => row.all)),
      recentViews: sum(opened.map((row) => row.recent)),
      referred: sum(registered.map((row) => row.count)),
      /** Responses with a confirmed GitHub star: only those have a dedupeKey. */
      stars: sum(answered.map((row) => row.stars)),
    },
    forms: rows.map(
      (row): OverviewForm => ({
        ...row,
        views: row.canEdit ? (openedBy.get(row.id)?.all ?? 0) : null,
        lastResponse: answeredBy.get(row.id)?.last?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      }),
    ),
    referrers: groupReferrers(
      codes.map((code) => {
        const form = formOf.get(code.formId)!;
        return { ...code, form: form.title, registrations: registrations.get(code.id)?.count ?? 0, stars: registrations.get(code.id)?.stars ?? 0, opens: form.canEdit ? (opens.get(code.id) ?? 0) : null };
      }),
    ),
  };
}
