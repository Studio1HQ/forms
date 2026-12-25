import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardFrame } from "@/components/dashboard-frame";
import { FormBar } from "@/components/form-bar";
import { ShareForm } from "@/components/share-form";
import { requireUser } from "@/lib/auth";
import { getOwnedForm, listReferrals } from "@/lib/forms";
import { siteOrigin } from "@/lib/origin";

export const metadata: Metadata = { title: "Share" };

export default async function Share({ params }: PageProps<"/forms/[id]/share">) {
  const user = await requireUser();
  const form = await getOwnedForm((await params).id, user.id);
  if (!form) notFound();
  const referrals = await listReferrals(form.id);
  return (
    <DashboardFrame user={user} flush>
      <FormBar id={form.id} title={form.doc.title} status={form.status} tab="share" />
      <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <h1 className="display text-3xl">Share</h1>
        <ShareForm
          origin={await siteOrigin()}
          slug={form.slug}
          label={form.doc.submitLabel}
          live={form.status === "live"}
          codes={referrals.filter((r) => r.active).map(({ name, code }) => ({ name, code }))}
        />
      </div>
    </DashboardFrame>
  );
}
