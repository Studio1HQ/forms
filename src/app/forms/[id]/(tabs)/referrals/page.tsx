import type { Metadata } from "next";
import { and, count, eq, isNull } from "drizzle-orm";
import { FormBar } from "@/components/form-bar";
import { ReferralManager } from "@/components/referral-manager";
import { ShareTabs } from "@/components/share-tabs";
import { getDb, schema } from "@/db";
import { hasCodeQuestion, statusNow } from "@/lib/form";
import { listReferrals } from "@/lib/forms";
import { openEditableForm } from "@/lib/open-form";

export const metadata: Metadata = { title: "Referrals" };

export default async function Referrals({ params }: PageProps<"/forms/[id]/referrals">) {
  const { form } = await openEditableForm((await params).id);
  const db = await getDb();
  const s = schema.submissions;
  const [referrals, [direct]] = await Promise.all([
    listReferrals(form.id),
    db.select({ registrations: count(), stars: count(s.dedupeKey) }).from(s).where(and(eq(s.formId, form.id), isNull(s.referralId))),
  ]);

  return (
    <>
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={statusNow(form)} tab="share" />
      <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <ShareTabs id={form.id} page="referrals" />
        <h1 className="display text-3xl">Referrals</h1>
        <p className="mt-4 mb-8 max-w-xl text-dim">
          Give each person or community their own code. Registrations count towards it when people open its link. A link is remembered for 30 days, so people who come back later still count.
        </p>
        <ReferralManager formId={form.id} slug={form.slug} initial={referrals} direct={direct} starred={form.doc.fields.some((field) => field.type === "github_star")} question={hasCodeQuestion(form.doc)} />
      </div>
    </>
  );
}
