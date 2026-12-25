import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { JoinButton } from "@/components/join-button";
import { formByAdminToken } from "@/lib/admins";
import { getUser } from "@/lib/auth";
import { getReadableForm, isUuid } from "@/lib/forms";

export const metadata: Metadata = { title: "Join a form", robots: { index: false }, referrer: "no-referrer" };

/** Where a form's admin link leads. */
export default async function Join({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  if (!isUuid(token)) notFound();
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`join/${token.toLowerCase()}`)}`);
  const form = await formByAdminToken(token);
  if (!form) notFound();
  if (await getReadableForm(form.id, user.id)) redirect(`/forms/${form.id}/responses`);
  return (
    <DashboardFrame user={user}>
      <h1>{form.doc.title}</h1>
      <p className={styles.joinNote}>{form.owner} invited you to see this form&apos;s responses.</p>
      <JoinButton token={token} />
    </DashboardFrame>
  );
}
