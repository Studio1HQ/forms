import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { JoinButton } from "@/components/join-button";
import { OrgMark } from "@/components/org-mark";
import { formByAdminToken } from "@/lib/admins";
import { getUser } from "@/lib/auth";
import { getReadableForm, isUuid } from "@/lib/forms";
import { orgLabel } from "@/lib/org-label";
import { findOrg, orgByToken } from "@/lib/orgs";

export const metadata: Metadata = { title: "Join", robots: { index: false }, referrer: "no-referrer" };

/** Where a form's admin link and an organization's invite link lead. */
export default async function Join({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  if (!isUuid(token)) notFound();
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`join/${token.toLowerCase()}`)}`);
  const [form, org] = await Promise.all([formByAdminToken(token), orgByToken(token)]);
  if (org) {
    if (await findOrg(org.id, user.id)) redirect(`/settings/organization?org=${org.id}`);
    return (
      <DashboardFrame user={user}>
        <div className={styles.joinMark}>
          <OrgMark org={org} size={64} />
        </div>
        <h1>Join {orgLabel(org.name)}</h1>
        <JoinButton token={token} label="Join organization" />
      </DashboardFrame>
    );
  }
  if (!form) notFound();
  if (await getReadableForm(form.id, user.id)) redirect(`/forms/${form.id}/responses`);
  return (
    <DashboardFrame user={user}>
      <h1>{form.doc.title}</h1>
      <p className={styles.joinNote}>{form.owner} invited you to see this form&apos;s responses.</p>
      <JoinButton token={token} label="See responses" />
    </DashboardFrame>
  );
}
