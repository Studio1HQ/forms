import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, count, eq, isNull } from "drizzle-orm";
import { DashboardFrame } from "@/components/dashboard-frame";
import { FormBar } from "@/components/form-bar";
import { ReferralManager } from "@/components/referral-manager";
import { ShareTabs } from "@/components/share-tabs";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getOwnedForm, listReferrals } from "@/lib/forms";

export const metadata: Metadata = { title: "Referrals" };

export default async function Referrals({ params }: PageProps<"/forms/[id]/referrals">) {
  const user = await requireUser();
  const form = await getOwnedForm((await params).id, user.id);
  if (!form) notFound();
  const db = await getDb();
  const s = schema.submissions;
  const [referrals, [{ direct }]] = await Promise.all([
    listReferrals(form.id),
    db.select({ direct: count() }).from(s).where(and(eq(s.formId, form.id), isNull(s.referralId))),
  ]);

  return (
    <DashboardFrame user={user} flush>
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={form.status} tab="share" />
      <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <ShareTabs id={form.id} page="referrals" />
        <h1 className="display text-3xl">Referrals</h1>
        <p className="mt-4 mb-8 max-w-xl text-dim">
          Give each community its own code. Registrations count towards it when people open its link or type the code.
        </p>
        <ReferralManager formId={form.id} slug={form.slug} initial={referrals} direct={direct} />
      </div>
    </DashboardFrame>
  );
}
