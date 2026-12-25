"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type FormEvent } from "react";
import { api } from "@/lib/client";
import { can, grantable, LINK_ROLES, ROLE_ABOUT, ROLE_NAMES, ROLES, type LinkRole, type Role } from "@/lib/roles";
import { useSubmitType } from "@/lib/use-ready";
import { ConfirmDialog } from "./confirm-dialog";
import { CopyButton } from "./copy-button";
import styles from "./dashboard.module.css";
import { SilverIcon, type IconName } from "./silver";

type Person = { id: string; name: string; email: string; role: Role };
type Invite = { email: string; role: Role };
type OrgForm = { id: string; title: string; status: "draft" | "live" | "closed"; ownerId: string; owner: string };

const STATUS = { draft: "Draft", live: "Published", closed: "Closed" };

/** Sends a change and shows the page again with the result. */
function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send<T>(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    const res = await api<T>(url, method, body);
    setBusy(false);
    if (!res.ok) setError(res.error);
    else router.refresh();
    return res.ok ? res.data : null;
  }
  return { busy, error, send };
}

const Problem = ({ children }: { children: string }) => (
  <p role="alert" className="mt-2 text-sm text-bad empty:hidden">
    {children}
  </p>
);

const Heading = ({ icon, tone, children }: { icon: IconName; tone: string; children: string }) => (
  <h2 className={styles.heading}>
    <span style={{ "--tone": tone } as CSSProperties}>
      <SilverIcon name={icon} size={18} tone={tone} />
    </span>
    {children}
  </h2>
);

const AVATAR_TONES = ["#6741d9", "#1c7ed6", "#099268", "#e8590c", "#ae3ec9", "#0c8599"];

/** The first letter of a name, in a colour that stays the same for each email. */
function Avatar({ name, email }: { name: string; email: string }) {
  const sum = [...email].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return (
    <span className={styles.avatar} style={{ "--tone": AVATAR_TONES[sum % AVATAR_TONES.length] } as CSSProperties} aria-hidden="true">
      {([...name.trim()][0] ?? email[0]).toUpperCase()}
    </span>
  );
}

export function CreateOrg() {
  const router = useRouter();
  const submitType = useSubmitType();
  const { busy, error, send } = useSend();
  const [name, setName] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    const org = await send<{ id: string }>("/api/orgs", "POST", { name });
    if (org) router.push(`/settings/organization?org=${org.id}`);
  }

  return (
    <div className={styles.panel}>
      <form onSubmit={create} className={styles.fields}>
        <label>
          <span>Name</span>
          <input className="control" autoComplete="organization" maxLength={80} placeholder="Acme" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <p role="alert">{error}</p>
        <button type={submitType} className="pill pill-solid" disabled={busy || !name.trim()}>
          Create organization
        </button>
      </form>
    </div>
  );
}

function Rename({ url, initial }: { url: string; initial: string }) {
  const submitType = useSubmitType();
  const { busy, error, send } = useSend();
  const [name, setName] = useState(initial);
  return (
    <div className={styles.panel}>
      <form
        className={styles.fields}
        onSubmit={(e) => {
          e.preventDefault();
          send(url, "PATCH", { name });
        }}
      >
        <label>
          <span>Name</span>
          <input className="control" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <p role="alert">{error}</p>
        <button type={submitType} className="pill pill-solid" disabled={busy || !name.trim() || name.trim() === initial}>
          Save name
        </button>
      </form>
    </div>
  );
}

type PeopleProps = { url: string; org: string; me: string; role: Role; people: Person[]; invites: Invite[]; link?: string; linkRole: LinkRole; /** Whether the site can send email. */ mailer: boolean };

const RoleOptions = ({ roles }: { roles: readonly Role[] }) => roles.map((role) => <option key={role} value={role}>{ROLE_NAMES[role]}</option>);

function People({ url, org, me, role, people, invites, link = "", linkRole, mailer }: PeopleProps) {
  const manage = can(role, "managePeople");
  // The roles this person can give. Only an owner can give, or change, the owner role.
  const give = grantable(role);
  const [as, setAs] = useState<Role>("viewer");
  const submitType = useSubmitType();
  const { busy, error, send } = useSend();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [removing, setRemoving] = useState<Person | null>(null);
  const members = `${url}/members`;

  async function add(event: FormEvent) {
    event.preventDefault();
    setNote("");
    const done = await send<{ added: boolean; emailed: boolean }>(members, "POST", { email, role: as });
    if (!done) return;
    const what = ROLE_NAMES[as].toLowerCase();
    const told = done.emailed ? "We emailed them." : done.added ? "" : "Send them the invite.";
    setNote(`${done.added ? `${email.trim()} was added as ${what}.` : `${email.trim()} joins as ${what} with their first login.`} ${told}`.trim());
    setEmail("");
  }

  const mail = (to: string) =>
    `mailto:${to}?subject=${encodeURIComponent(`Join ${org} on One Forms`)}&body=${encodeURIComponent(`Open this link to join ${org} on One Forms:\n\n${link}`)}`;

  return (
    <>
      {manage && (
        <form onSubmit={add} noValidate className="mt-3 flex flex-wrap gap-2">
          <input
            className="control min-w-0 flex-1 basis-56"
            type="email"
            aria-label="Email"
            placeholder="Add someone by email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <select className="control w-auto" aria-label="Role" value={as} onChange={(e) => setAs(e.target.value as Role)}>
            <RoleOptions roles={give} />
          </select>
          <button type={submitType} className="pill pill-solid min-h-10" disabled={busy || !email.trim()}>
            Add
          </button>
        </form>
      )}
      <Problem>{error}</Problem>
      <p role="status" className="mt-2 text-sm text-dim empty:hidden">
        {note}
      </p>
      <ul className={styles.entries}>
        {people.map((person) => (
          <li key={person.id}>
            <Avatar name={person.name} email={person.email} />
            <p>
              <b>
                {person.name}
                {person.id === me && " (you)"}
              </b>
              <span>{person.email}</span>
            </p>
            {give.includes(person.role) ? (
              <div>
                <select className="control" aria-label={`Role of ${person.name}`} disabled={busy} value={person.role} onChange={(e) => send(members, "PATCH", { userId: person.id, role: e.target.value })}>
                  <RoleOptions roles={give} />
                </select>
                {person.id !== me && (
                  <button type="button" className="pill" aria-label={`Remove ${person.name}`} disabled={busy} onClick={() => setRemoving(person)}>
                    Remove
                  </button>
                )}
              </div>
            ) : (
              <span>{ROLE_NAMES[person.role]}</span>
            )}
          </li>
        ))}
        {invites.map(({ email: to, role: invited }) => (
          <li key={to}>
            <Avatar name={to} email={to} />
            <p>
              <b>{to}</b>
              <span>Invited as {ROLE_NAMES[invited].toLowerCase()}</span>
            </p>
            {manage && (
              <div>
                {mailer ? (
                  <button
                    type="button"
                    className="pill"
                    aria-label={`Send the invite to ${to} again`}
                    disabled={busy}
                    onClick={async () => {
                      setNote("");
                      if (await send(members, "PUT", { email: to })) setNote(`We emailed ${to} again.`);
                    }}
                  >
                    Send again
                  </button>
                ) : (
                  <a className="pill" href={mail(to)}>
                    Email invite
                  </a>
                )}
                {give.includes(invited) && (
                  <button type="button" className="pill" aria-label={`Remove ${to}`} disabled={busy} onClick={() => send(members, "DELETE", { email: to })}>
                    Remove
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-dim">What each role can do</summary>
        <dl className="mt-2 grid gap-2">
          {ROLES.map((each) => (
            <div key={each}>
              <dt className="font-medium">{ROLE_NAMES[each]}</dt>
              <dd className="text-dim">{ROLE_ABOUT[each]}</dd>
            </div>
          ))}
        </dl>
      </details>
      {manage && (
        <>
          <Heading icon="link" tone="#1c7ed6">
            Invite link
          </Heading>
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3 pl-4">
            <p className="min-w-0 flex-1 basis-48 truncate" title={link}>
              {link.replace(/^https?:\/\//, "")}
            </p>
            <button
              type="button"
              className="pill"
              disabled={busy}
              onClick={async () => {
                if (await send(`${url}/link`, "PUT")) setNote("The old invite link no longer works.");
              }}
            >
              New link
            </button>
            <CopyButton text={link} label="Copy invite link" />
          </div>
          <label className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            People who join with the link become
            <select className="control w-auto" disabled={busy} value={linkRole} onChange={(e) => send(`${url}/link`, "PATCH", { role: e.target.value })}>
              <RoleOptions roles={LINK_ROLES} />
            </select>
          </label>
        </>
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          text={`They lose access to the forms in ${org}. Forms they made leave with them. The invite link changes too.`}
          action="Remove"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const res = await api(members, "DELETE", { userId: removing.id });
            return res.ok ? undefined : res.error;
          }}
        />
      )}
    </>
  );
}

function OrgForms({ url, me, manage, forms, mine }: { url: string; me: string; manage: boolean; forms: OrgForm[]; mine: { id: string; title: string }[] }) {
  const submitType = useSubmitType();
  const { busy, error, send } = useSend();
  const [picked, setPicked] = useState("");
  const chosen = mine.some((form) => form.id === picked) ? picked : (mine[0]?.id ?? "");
  return (
    <>
      <Heading icon="questions" tone="#e8590c">
        Forms
      </Heading>
      {mine.length > 0 && (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(`${url}/forms`, "POST", { formId: chosen });
          }}
        >
          <select className="control min-w-0 flex-1 basis-56" aria-label="Your form" value={chosen} onChange={(e) => setPicked(e.target.value)}>
            {mine.map((form) => (
              <option key={form.id} value={form.id}>
                {form.title}
              </option>
            ))}
          </select>
          <button type={submitType} className="pill pill-solid min-h-10" disabled={busy}>
            Add form
          </button>
        </form>
      )}
      <Problem>{error}</Problem>
      {forms.length > 0 && (
        <ul className={styles.entries}>
          {forms.map((form) => (
            <li key={form.id}>
              <p>
                <Link href={`/forms/${form.id}`}>{form.title}</Link>
                <span>
                  {form.ownerId === me ? "You" : form.owner} · {STATUS[form.status]}
                </span>
              </p>
              {(manage || form.ownerId === me) && (
                <button type="button" className="pill" aria-label={`Take out ${form.title}`} disabled={busy} onClick={() => send(`${url}/forms`, "DELETE", { formId: form.id })}>
                  Take out
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

type Props = Omit<PeopleProps, "url" | "org" | "role"> & { org: { id: string; name: string; role: Role }; forms: OrgForm[]; mine: { id: string; title: string }[] };

export function OrgSettings({ org, me, people, invites, link, linkRole, mailer, forms, mine }: Props) {
  const router = useRouter();
  const [asking, setAsking] = useState<"leave" | "delete" | null>(null);
  const url = `/api/orgs/${org.id}`;
  // Renaming and deleting the organization.
  const manage = can(org.role, "manageOrg");
  const done = () => {
    router.replace("/settings/organization");
    router.refresh();
  };
  return (
    <>
      {manage && <Rename key={org.name} url={url} initial={org.name} />}
      <Heading icon="people" tone="#6741d9">
        People
      </Heading>
      <People url={url} org={org.name} me={me} role={org.role} people={people} invites={invites} link={link} linkRole={linkRole} mailer={mailer} />
      <OrgForms url={url} me={me} manage={can(org.role, "manageForms")} forms={forms} mine={mine} />
      <div className="mt-10 flex flex-wrap gap-2 border-t border-hair pt-5">
        {(people.length > 1 || !manage) && (
          <button type="button" className="pill" onClick={() => setAsking("leave")}>
            Leave organization
          </button>
        )}
        {manage && (
          <button type="button" className="pill text-bad" onClick={() => setAsking("delete")}>
            Delete organization
          </button>
        )}
      </div>
      {asking && (
        <ConfirmDialog
          title={asking === "leave" ? `Leave ${org.name}?` : `Delete ${org.name}?`}
          text={
            asking === "leave"
              ? "You lose access to its forms. Forms you made leave with you."
              : "Everyone loses access to its forms. Each form goes back to the person who made it, with its responses."
          }
          action={asking === "leave" ? "Leave" : "Delete organization"}
          onClose={() => setAsking(null)}
          onDone={done}
          onConfirm={async () => {
            const res = await (asking === "leave" ? api(`${url}/members`, "DELETE", { userId: me }) : api(url, "DELETE"));
            return res.ok ? undefined : res.error;
          }}
        />
      )}
    </>
  );
}
