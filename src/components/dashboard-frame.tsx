import "server-only";
import type { ReactNode } from "react";
import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { sharedForms } from "@/lib/admins";
import { getCurrency } from "@/lib/currency";
import { PLANS, money } from "@/lib/plans";
import { DashboardShell } from "./dashboard-shell";

/** The sidebar with this person's forms, around a page. */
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
  const own = db
    .select({ id: forms.id, doc: forms.doc, status: forms.status, responses: count(submissions.id) })
    .from(forms)
    .leftJoin(submissions, eq(submissions.formId, forms.id))
    .where(eq(forms.ownerId, user.id))
    .groupBy(forms.id)
    .orderBy(desc(forms.updatedAt));
  const [rows, shared, currency] = await Promise.all([own, sharedForms(user.id), getCurrency()]);
  const link = ({ id, doc, status, responses }: (typeof rows)[number]) => ({ id, title: doc.title, status, responses });
  return (
    <DashboardShell
      upgradePrice={money(PLANS[1].price[currency], currency)}
      flush={flush}
      user={{ name: user.name, email: user.email, credits: user.credits, plan: user.plan }}
      forms={rows.map(link)}
      shared={shared.map(link)}
    >
      {children}
    </DashboardShell>
  );
}
