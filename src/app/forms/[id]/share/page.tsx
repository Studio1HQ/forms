import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminList } from "@/components/admin-list";
import { DashboardFrame } from "@/components/dashboard-frame";
import { FormBar } from "@/components/form-bar";
import { ShareForm } from "@/components/share-form";
import { ShareTabs } from "@/components/share-tabs";
import { listAdmins } from "@/lib/admins";
import { requireUser } from "@/lib/auth";
import { getOwnedForm, listReferrals } from "@/lib/forms";
import { siteOrigin } from "@/lib/origin";

export const metadata: Metadata = { title: "Share" };

export default async function Share({ params }: PageProps<"/forms/[id]/share">) {
  const user = await requireUser();
  const form = await getOwnedForm((await params).id, user.id);
  if (!form) notFound();
  const [referrals, admins, origin] = await Promise.all([listReferrals(form.id), listAdmins(form.id), siteOrigin()]);
  return (
    <DashboardFrame user={user} flush>
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={form.status} tab="share" />
      <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <ShareTabs id={form.id} page="share" />
        <h1 className="display text-3xl">Share</h1>
        <ShareForm
          origin={origin}
          slug={form.slug}
          label={form.doc.submitLabel}
          live={form.status === "live"}
          codes={referrals.filter((r) => r.active).map(({ name, code }) => ({ name, code }))}
        >
          <AdminList formId={form.id} origin={origin} initialToken={form.adminToken} initial={admins} />
        </ShareForm>
      </div>
    </DashboardFrame>
  );
}
