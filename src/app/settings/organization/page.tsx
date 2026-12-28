import type { Metadata } from "next";
import styles from "@/components/dashboard.module.css";
import { CreateOrg, OrgSettings } from "@/components/org-settings";
import { requireUser } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { isUuid } from "@/lib/forms";
import { canKeepIcons, findOrg, formsToAdd, listInvites, listMembers, listOrgForms, listOrgs } from "@/lib/orgs";
import { siteOrigin } from "@/lib/origin";
import { can } from "@/lib/roles";

export const metadata: Metadata = { title: "Organization", referrer: "same-origin" };

/** All about one organization, or null for people who aren't in it. */
async function load(id: unknown, me: string) {
  if (typeof id !== "string" || !isUuid(id)) return null;
  const [org, people, invites, forms, mine, origin] = await Promise.all([findOrg(id, me), listMembers(id), listInvites(id), listOrgForms(id), formsToAdd(id, me), siteOrigin()]);
  return org && { org, people, invites, forms, mine, origin };
}

function Details({ org, people, invites, forms, mine, origin, icon, icons, me }: NonNullable<Awaited<ReturnType<typeof load>>> & { icon: string | null; icons: boolean; me: string }) {
  const { inviteToken, inviteRole, ...shown } = org;
  return (
    <OrgSettings
      key={org.id}
      org={{ ...shown, icon }}
      icons={icons}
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

/** One organization. The settings menu lists the others. */
export default async function Organization({ searchParams }: PageProps<"/settings/organization">) {
  const [user, { org: wanted }] = await Promise.all([requireUser(), searchParams]);
  // The one asked for loads together with the list.
  const [orgs, icons, asked] = await Promise.all([listOrgs(user.id), canKeepIcons(), load(wanted, user.id)]);
  const open = wanted === "new" ? null : (asked ?? (await load(orgs[0]?.id, user.id)));
  const icon = orgs.find((org) => org.id === open?.org.id)?.icon ?? null;
  return <div className={styles.settings}>{open ? <Details {...open} icon={icon} icons={icons} me={user.id} /> : <CreateOrg icons={icons} />}</div>;
}
