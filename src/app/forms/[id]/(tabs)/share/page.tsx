import type { Metadata } from "next";
import { AdminList } from "@/components/admin-list";
import { FormBar } from "@/components/form-bar";
import { InvitePeople } from "@/components/invite-people";
import { OrgPicker } from "@/components/org-picker";
import { ShareForm } from "@/components/share-form";
import { ShareTabs } from "@/components/share-tabs";
import { listAdmins } from "@/lib/admins";
import { offersEmail } from "@/lib/email";
import { statusNow } from "@/lib/form";
import { listInvites } from "@/lib/form-invites";
import { listReferrals } from "@/lib/forms";
import { openEditableForm } from "@/lib/open-form";
import { listOrgs } from "@/lib/orgs";
import { can } from "@/lib/roles";
import { siteOrigin } from "@/lib/origin";

export const metadata: Metadata = { title: "Share" };

export default async function Share({ params, searchParams }: PageProps<"/forms/[id]/share">) {
  const { user, form, own } = await openEditableForm((await params).id);
  const live = statusNow(form) === "live";
  const [referrals, admins, origin, orgs, invites] = await Promise.all([listReferrals(form.id), listAdmins(form.id), siteOrigin(), own ? listOrgs(user.id) : [], offersEmail() ? listInvites(form.id, user.id) : null]);
  return (
    <>
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={statusNow(form)} tab="share" />
      <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <ShareTabs id={form.id} page="share" />
        <h1 className="display text-3xl">Share</h1>
        <ShareForm
          formId={form.id}
          adding={(await searchParams).new === "code"}
          origin={origin}
          slug={form.slug}
          title={form.doc.title}
          label={form.doc.submitLabel}
          live={live}
          codes={referrals.filter((r) => r.active).map(({ name, code }) => ({ name, code }))}
        >
          {invites && <InvitePeople formId={form.id} live={live} initial={invites} />}
          {/* A viewer can't put forms in an organization, but can still take their own out of it. */}
          {own && <OrgPicker formId={form.id} current={form.orgId} orgs={orgs.filter((org) => can(org.role, "editForms") || org.id === form.orgId)} />}
          <AdminList formId={form.id} origin={origin} initialToken={form.adminToken} initial={admins} />
        </ShareForm>
      </div>
    </>
  );
}
