import "server-only";
import type { ReactNode } from "react";
import { count, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { sharedForms } from "@/lib/admins";
import { getCurrency } from "@/lib/currency";
import { editableBy } from "@/lib/forms";
import { listOrgs } from "@/lib/orgs";
import { PLANS, money } from "@/lib/plans";
import { DashboardShell } from "./dashboard-shell";

/** The sidebar with this person's forms and those of their organizations, around a page. */
export async function DashboardFrame({
  user,
  flush,
  children,
}: {
  user: { id: string; name: string; email: string; credits: number; plan: string };
  /** The page brings its own bar and spacing, instead of being centred. */
  flush?: boolean;
  children: ReactNode;
}) {
  const db = await getDb();
  const { forms, submissions } = schema;
  const editable = db
    .select({ id: forms.id, title: sql<string>`forms.doc->>'title'`, status: forms.status, ownerId: forms.ownerId, orgId: forms.orgId, responses: count(submissions.id) })
    .from(forms)
    .leftJoin(submissions, eq(submissions.formId, forms.id))
    .where(editableBy(user.id))
    .groupBy(forms.id)
    .orderBy(desc(forms.updatedAt));
  const [rows, orgs, shared, currency] = await Promise.all([editable, listOrgs(user.id), sharedForms(user.id), getCurrency()]);
  const list = (orgId: string | null, role?: string) =>
    rows.filter((row) => row.orgId === orgId).map(({ id, title, status, responses, ownerId }) => ({ id, title, status, responses, canDelete: ownerId === user.id || role === "owner" }));
  return (
    <DashboardShell
      upgradePrice={money(PLANS[1].price[currency], currency)}
      flush={flush}
      user={{ name: user.name, email: user.email, credits: user.credits, plan: user.plan }}
      groups={[{ id: "", name: "Your forms", forms: list(null) }, ...orgs.map(({ id, name, role }) => ({ id, name, forms: list(id, role) }))]}
      shared={shared}
    >
      {children}
    </DashboardShell>
  );
}
