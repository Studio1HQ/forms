import type { Metadata } from "next";
import Link from "next/link";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { CreateOrg, OrgSettings } from "@/components/org-settings";
import { requireUser } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { findOrg, formsToAdd, listInvites, listMembers, listOrgForms, listOrgs } from "@/lib/orgs";
import { siteOrigin } from "@/lib/origin";
import { can } from "@/lib/roles";

export const metadata: Metadata = { title: "Organization", referrer: "same-origin" };

async function Details({ id, me }: { id: string; me: string }) {
  const [org, people, invites, forms, mine, origin] = await Promise.all([findOrg(id, me), listMembers(id), listInvites(id), listOrgForms(id), formsToAdd(id, me), siteOrigin()]);
  if (!org) return null;
  const { inviteToken, inviteRole, ...shown } = org;
  return (
    <OrgSettings
      key={id}
      org={shown}
      me={me}
      people={people}
      invites={invites}
      forms={forms}
      // A viewer can't put forms in, and only those who manage people get the link.
      mine={can(org.role, "editForms") ? mine : []}
      link={can(org.role, "managePeople") ? `${origin}/join/${inviteToken}` : undefined}
      linkRole={inviteRole}
      mailer={emailReady()}
    />
  );
}

export default async function Organization({ searchParams }: PageProps<"/settings/organization">) {
  const user = await requireUser();
  const [orgs, { org: wanted }] = await Promise.all([listOrgs(user.id), searchParams]);
  const open = wanted === "new" ? undefined : (orgs.find((org) => org.id === wanted) ?? orgs[0]);
  const tabs = [...orgs, { id: "new", name: "New organization" }];
  return (
    <DashboardFrame user={user} flush>
      <div className={styles.settings}>
        <h1>{open?.name ?? "Organization"}</h1>
        {orgs.length > 0 && (
          <nav aria-label="Organizations" className="mt-4 flex flex-wrap gap-2">
            {tabs.map(({ id, name }) => {
              const current = id === (open?.id ?? "new");
              return (
                <Link key={id} href={`/settings/organization?org=${id}`} aria-current={current ? "page" : undefined} className={`pill max-w-full ${current ? "pill-solid" : ""}`}>
                  <span className="truncate">{name}</span>
                </Link>
              );
            })}
          </nav>
        )}
        {open ? <Details id={open.id} me={user.id} /> : <CreateOrg />}
      </div>
    </DashboardFrame>
  );
}
