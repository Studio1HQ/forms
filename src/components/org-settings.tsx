"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type ChangeEvent, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import { orgLabel } from "@/lib/org-label";
import { sendIcon, toIcon } from "@/lib/picture";
import { can, grantable, LINK_ROLES, ROLE_ABOUT, ROLE_NAMES, ROLES, type LinkRole, type Role } from "@/lib/roles";
import { under } from "@/lib/under";
import { useSubmitType } from "@/lib/use-ready";
import { ConfirmDialog } from "./confirm-dialog";
import { CopyButton } from "./copy-button";
import { Going } from "./going";
import tool from "./icon-button.module.css";
import menuStyles from "./menu.module.css";
import { firstLetter, OrgMark, toneOf, type Org } from "./org-mark";
import styles from "./org-settings.module.css";
import { Phosphor, type PhosphorName } from "./phosphor";

type Person = { id: string; name: string; email: string; role: Role };
type Invite = { email: string; role: Role };
type MyForm = { id: string; title: string; status: "draft" | "live" | "closed"; responses: number };
type OrgForm = MyForm & { ownerId: string; owner: string };

/** What people change here. */
type State = { name: string; people: Person[]; invites: Invite[]; linkRole: LinkRole; forms: OrgForm[]; mine: MyForm[] };
/** What a change leads to, from how things are. */
type Guess = (now: State) => Partial<State>;
type Show = (guess: Guess) => void;

const number = new Intl.NumberFormat("en");
const STATUS = { draft: "Draft", live: "Published", closed: "Closed" };
const PICTURES = "image/png,image/jpeg,image/webp,image/svg+xml";

/**
 * Sends changes one after another, and then loads the page again. With a guess, the page shows a change
 * the moment it is made. If the server says no, the page goes back to how it was.
 */
function useSend(show?: Show) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const last = useRef<Promise<unknown>>(Promise.resolve());

  function send<T>(url: string, method: string, body?: unknown, guess?: Guess) {
    setError("");
    return new Promise<T | null>((done) =>
      start(async () => {
        if (guess) show?.(guess);
        const turn = last.current.then(() => api<T>(url, method, body));
        last.current = turn;
        const res = await turn;
        if (res.ok) router.refresh();
        else setError(res.error);
        done(res.ok ? res.data : null);
      }),
    );
  }
  /** Shows a change that the server already made, until the page has it. */
  function made(guess: Guess) {
    start(() => {
      show?.(guess);
      router.refresh();
    });
  }
  return { busy, error, send, made };
}

const Problem = ({ children }: { children: string }) => (
  <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
    {children}
  </p>
);

function Card({ icon, title, children }: { icon: PhosphorName; title: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <h2>
        <Phosphor name={icon} size={20} /> {title}
      </h2>
      {children}
    </section>
  );
}

/** An icon at the end of a row. Its name shows when pointed at. */
function RowButton({ icon, name, label, danger, disabled, onClick }: { icon: PhosphorName; name: string; label: string; danger?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`${tool.tool} ${styles.rowButton}`} data-danger={danger} data-side="left" data-name={name} aria-label={label} disabled={disabled} onClick={onClick}>
      <Phosphor name={icon} />
    </button>
  );
}

const Avatar = ({ name, email }: { name: string; email: string }) => (
  <span className={styles.avatar} style={{ "--tone": toneOf(email) } as CSSProperties} aria-hidden="true">
    {firstLetter(name) || firstLetter(email)}
  </span>
);

/** The organization's icon as a button that opens the computer's pictures. */
function IconPicker({ org, picture, disabled, onPick }: { org: Org; picture: string; disabled: boolean; onPick: () => void }) {
  return (
    <button type="button" className={styles.picker} aria-label={org.icon || picture ? "Change icon" : "Add icon"} title={org.icon || picture ? "Change icon" : "Add icon"} disabled={disabled} onClick={onPick}>
      <OrgMark org={org} picture={picture} size={60} />
      <span>
        <Phosphor name="camera" size={16} />
      </span>
    </button>
  );
}

/** "icons" is false while the database has nowhere to keep them. */
export function CreateOrg({ icons }: { icons: boolean }) {
  const router = useRouter();
  const submitType = useSubmitType();
  const { busy, error, send } = useSend();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<{ blob: Blob; shown: string } | null>(null);
  const [problem, setProblem] = useState("");
  const files = useRef<HTMLInputElement>(null);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const made = await toIcon(file);
    setProblem(made.error ?? "");
    if (made.error === undefined) setIcon(made);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const org = await send<{ id: string }>("/api/orgs", "POST", { name });
    if (!org) return;
    // The organization is there either way, and its icon can be added again on its page.
    if (icon) await sendIcon(org.id, icon.blob);
    router.push(`/settings/organization?org=${org.id}`);
    // The list on the left stays where it is between pages, so it is told about the icon.
    if (icon) router.refresh();
  }

  return (
    <>
      <h1>New organization</h1>
      <form onSubmit={create} className={`${styles.card} ${styles.create}`}>
        {icons && (
          <>
            <IconPicker org={{ id: "new", name: name || "A", icon: null }} picture={icon?.shown ?? ""} disabled={busy} onPick={() => files.current?.click()} />
            <input ref={files} type="file" accept={PICTURES} aria-label="Icon" hidden onChange={pick} />
          </>
        )}
        <label>
          <span>Name</span>
          <input className="control" autoComplete="organization" maxLength={80} placeholder="Acme" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type={submitType} className="pill pill-solid" disabled={busy || !name.trim()}>
          Create organization
        </button>
        <Problem>{problem || error}</Problem>
      </form>
    </>
  );
}

function NameDialog({ url, name: before, show, onClose }: { url: string; name: string; show: Show; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { busy, error, send } = useSend(show);
  const [name, setName] = useState(before);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} data-theme="light" aria-labelledby="name-title" onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line p-6 text-sm backdrop:bg-black/60">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send(url, "PATCH", { name }, () => ({ name: name.trim() }))) dialog.current?.close();
        }}
      >
        <h2 id="name-title" className="font-medium tracking-tight">
          Change name
        </h2>
        <input className="control mt-4" aria-label="Name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <Problem>{error}</Problem>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="pill" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="pill pill-solid" disabled={busy || !name.trim() || name.trim() === before}>
            Save name
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** A line of a menu, which closes it. */
function MenuItem({ icon, label, danger, onPick }: { icon: PhosphorName; label: string; danger?: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-danger={danger}
      onClick={(e) => {
        e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
        onPick();
      }}
    >
      <Phosphor name={icon} /> {label}
    </button>
  );
}

/** The icon, the name, and a menu with what can be done to the organization itself. */
function Header({ org, icons, me, url, facts, manage, canLeave, show }: { org: Org; icons: boolean; me: string; url: string; facts: string; /** Owners change and delete it. */ manage: boolean; canLeave: boolean; show: Show }) {
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState<"name" | "leave" | "delete" | null>(null);
  const { busy, error, send } = useSend();
  // A new icon shows at once, and stays until the page has it.
  const [picture, setPicture] = useState({ shown: "", before: org.icon });
  const [problem, setProblem] = useState("");
  const shown = picture.before === org.icon ? picture.shown : "";

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const made = await toIcon(file);
    if (made.error !== undefined) return setProblem(made.error);
    setPicture({ shown: made.shown, before: org.icon });
    const failed = await sendIcon(org.id, made.blob);
    setProblem(failed ?? "");
    if (failed) setPicture({ shown: "", before: org.icon });
    else router.refresh();
  }

  return (
    <>
      <header className={styles.head}>
        {manage && icons ? <IconPicker org={org} picture={shown} disabled={busy} onPick={() => files.current?.click()} /> : <OrgMark org={org} size={60} />}
        <div>
          <h1>{orgLabel(org.name)}</h1>
          <p>{facts}</p>
        </div>
        <Link href="/settings/organization?org=new" className="pill" title="New organization">
          <Phosphor name="plus" size={16} /> <span>New organization</span>
          <Going />
        </Link>
        {(manage || canLeave) && (
          <button type="button" className={styles.more} aria-label={`Manage ${orgLabel(org.name)}`} title="More" popoverTarget="org-menu" onClick={(e) => under(e.currentTarget, menu.current!)}>
            <Phosphor name="dots-three" size={22} />
          </button>
        )}
        <div ref={menu} id="org-menu" popover="auto" className={menuStyles.menu}>
          {manage && (
            <>
              <MenuItem icon="pencil-simple" label="Change name" onPick={() => setAsking("name")} />
              {icons && <MenuItem icon="image-square" label={org.icon ? "Change icon" : "Add icon"} onPick={() => files.current?.click()} />}
              {org.icon && <MenuItem icon="minus-circle" label="Remove icon" onPick={() => send(`${url}/icon`, "DELETE")} />}
              <hr />
            </>
          )}
          {canLeave && <MenuItem icon="sign-out" label="Leave organization" onPick={() => setAsking("leave")} />}
          {manage && <MenuItem icon="trash" label="Delete organization" danger onPick={() => setAsking("delete")} />}
        </div>
      </header>
      {manage && icons && <input ref={files} type="file" accept={PICTURES} aria-label="Icon" hidden onChange={pick} />}
      <Problem>{problem || error}</Problem>
      {asking === "name" && <NameDialog url={url} name={org.name} show={show} onClose={() => setAsking(null)} />}
      {(asking === "leave" || asking === "delete") && (
        <ConfirmDialog
          title={`${asking === "leave" ? "Leave" : "Delete"} ${orgLabel(org.name)}?`}
          text={
            asking === "leave"
              ? "You lose access to its forms. Forms you made leave with you."
              : "Everyone loses access to its forms. Each form goes back to the person who made it, with its responses."
          }
          action={asking === "leave" ? "Leave" : "Delete organization"}
          onClose={() => setAsking(null)}
          onDone={() => {
            router.replace("/settings/organization");
            router.refresh();
          }}
          onConfirm={async () => {
            const res = await (asking === "leave" ? api(`${url}/members`, "DELETE", { userId: me }) : api(url, "DELETE"));
            return res.ok ? undefined : res.error;
          }}
        />
      )}
    </>
  );
}

const RoleOptions = ({ roles }: { roles: readonly Role[] }) => roles.map((role) => <option key={role} value={role}>{ROLE_NAMES[role]}</option>);

type PeopleProps = { url: string; org: string; me: string; role: Role; people: Person[]; invites: Invite[]; link?: string; linkRole: LinkRole; /** Whether the site can send email. */ mailer: boolean; show: Show };

function People({ url, org, me, role, people, invites, link = "", linkRole, mailer, show }: PeopleProps) {
  const manage = can(role, "managePeople");
  // The roles this person can give. Only an owner can give, or change, the owner role.
  const give = grantable(role);
  const [as, setAs] = useState<Role>("viewer");
  const submitType = useSubmitType();
  const { busy, error, send, made } = useSend(show);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [renewed, setRenewed] = useState(false);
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
      <Card icon="users-three" title="People">
        {manage && (
          <form onSubmit={add} noValidate className={styles.add}>
            <input className="control" type="email" aria-label="Email" placeholder="Add someone by email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
            <select className="control" aria-label="Role" value={as} onChange={(e) => setAs(e.target.value as Role)}>
              <RoleOptions roles={give} />
            </select>
            <button type={submitType} className="pill pill-solid" disabled={busy || !email.trim()}>
              <Phosphor name="user-plus" /> Add
            </button>
          </form>
        )}
        <Problem>{error}</Problem>
        <p role="status" className="mt-3 text-sm text-dim empty:hidden">
          {note}
        </p>
        <ul className={styles.rows}>
          {people.map((person) => (
            <li key={person.id}>
              <Avatar name={person.name} email={person.email} />
              <p>
                <b>
                  {person.name}
                  {person.id === me && " (you)"}
                </b>
                <span title={person.email}>{person.email}</span>
              </p>
              {give.includes(person.role) ? (
                <select
                  className="control"
                  aria-label={`Role of ${person.name}`}
                  value={person.role}
                  onChange={(e) => {
                    const to = e.target.value as Role;
                    send(members, "PATCH", { userId: person.id, role: to }, (now) => ({ people: now.people.map((each) => (each.id === person.id ? { ...each, role: to } : each)) }));
                  }}
                >
                  <RoleOptions roles={give} />
                </select>
              ) : (
                <span className={styles.role}>{ROLE_NAMES[person.role]}</span>
              )}
              {give.includes(person.role) && person.id !== me && <RowButton icon="user-minus" name="Remove" label={`Remove ${person.name}`} danger onClick={() => setRemoving(person)} />}
            </li>
          ))}
          {invites.map(({ email: to, role: invited }) => (
            <li key={to}>
              <Avatar name={to} email={to} />
              <p>
                <b title={to}>{to}</b>
                <span>Invited as {ROLE_NAMES[invited].toLowerCase()}</span>
              </p>
              {manage &&
                (mailer ? (
                  <button
                    type="button"
                    className="pill"
                    aria-label={`Send again to ${to}`}
                    disabled={busy}
                    onClick={async () => {
                      setNote("");
                      if (await send(members, "PUT", { email: to })) setNote(`We emailed ${to} again.`);
                    }}
                  >
                    <Phosphor name="paper-plane-tilt" /> Send again
                  </button>
                ) : (
                  <a className="pill" href={mail(to)}>
                    <Phosphor name="envelope-simple" /> Email invite
                  </a>
                ))}
              {manage && give.includes(invited) && <RowButton icon="user-minus" name="Remove" label={`Remove ${to}`} danger onClick={() => send(members, "DELETE", { email: to }, (now) => ({ invites: now.invites.filter((each) => each.email !== to) }))} />}
            </li>
          ))}
        </ul>
        <details className={styles.about}>
          <summary>
            What each role can do
            <Phosphor name="caret-down" size={14} />
          </summary>
          <dl>
            {ROLES.map((each) => (
              <div key={each}>
                <dt>{ROLE_NAMES[each]}</dt>
                <dd>{ROLE_ABOUT[each]}</dd>
              </div>
            ))}
          </dl>
        </details>
      </Card>
      {manage && (
        <Card icon="link-simple" title="Invite link">
          <div className={styles.link}>
            <p title={link}>{link.replace(/^https?:\/\//, "")}</p>
            <RowButton
              icon="arrows-clockwise"
              name="New link"
              label="New link"
              disabled={busy}
              onClick={async () => {
                if (await send(`${url}/link`, "PUT")) setRenewed(true);
              }}
            />
            <CopyButton text={link} label="Copy invite link" icon="copy-simple" />
          </div>
          <p role="status" className="mt-3 text-sm text-dim empty:hidden">
            {renewed && "The old invite link no longer works."}
          </p>
          <label className={styles.joining}>
            People who join with the link become
            <select
              className="control"
              value={linkRole}
              onChange={(e) => {
                const to = e.target.value as LinkRole;
                send(`${url}/link`, "PATCH", { role: to }, () => ({ linkRole: to }));
              }}
            >
              <RoleOptions roles={LINK_ROLES} />
            </select>
          </label>
        </Card>
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          text={`They lose access to the forms in ${orgLabel(org)}. Forms they made leave with them. The invite link changes too.`}
          action="Remove"
          onClose={() => setRemoving(null)}
          onDone={() => made((now) => ({ people: now.people.filter((each) => each.id !== removing.id), forms: now.forms.filter((form) => form.ownerId !== removing.id) }))}
          onConfirm={async () => {
            const res = await api(members, "DELETE", { userId: removing.id });
            return res.ok ? undefined : res.error;
          }}
        />
      )}
    </>
  );
}

type FormsProps = { url: string; org: string; me: string; /** Removes forms that others made, too. */ manage: boolean; forms: OrgForm[]; mine: MyForm[]; show: Show };

function OrgForms({ url, org, me, manage, forms, mine, show }: FormsProps) {
  const submitType = useSubmitType();
  const { error, send, made } = useSend(show);
  const menu = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState("");
  /** The form whose menu is open, or was last. */
  const [chosen, setChosen] = useState<OrgForm | null>(null);
  const [removing, setRemoving] = useState(false);
  const adding = mine.find((form) => form.id === picked) ?? mine[0];
  if (!mine.length && !forms.length) return null;

  function add(event: FormEvent) {
    event.preventDefault();
    send(`${url}/forms`, "POST", { formId: adding.id }, (now) => ({ forms: [{ ...adding, ownerId: me, owner: "" }, ...now.forms], mine: now.mine.filter((form) => form !== adding) }));
  }

  return (
    <Card icon="files" title="Forms">
      {mine.length > 0 && (
        <form className={styles.add} onSubmit={add}>
          <select className="control" aria-label="Your form" value={adding.id} onChange={(e) => setPicked(e.target.value)}>
            {mine.map((form) => (
              <option key={form.id} value={form.id}>
                {form.title}
              </option>
            ))}
          </select>
          <button type={submitType} className="pill pill-solid">
            <Phosphor name="plus" size={16} /> Add form
          </button>
        </form>
      )}
      <Problem>{error}</Problem>
      {forms.length > 0 && (
        <ul className={styles.rows}>
          {forms.map((form) => (
            <li key={form.id}>
              <span className={styles.tile}>
                <Phosphor name="file-text" size={20} />
              </span>
              <p>
                <Link href={`/forms/${form.id}`} title={form.title}>
                  {form.title}
                  <Going />
                </Link>
                <span>
                  {form.ownerId === me ? "You" : form.owner}
                  {form.responses > 0 && ` · ${number.format(form.responses)} ${form.responses === 1 ? "response" : "responses"}`}
                </span>
              </p>
              <span className={styles.status} data-status={form.status}>
                {STATUS[form.status]}
              </span>
              {(manage || form.ownerId === me) && (
                <button
                  type="button"
                  className={styles.more}
                  aria-label={`More for ${form.title}`}
                  title="More"
                  popoverTarget="org-form-menu"
                  onClick={(e) => {
                    // Open for another form, it stays open and moves here.
                    if (chosen !== form && menu.current!.matches(":popover-open")) e.preventDefault();
                    setChosen(form);
                    under(e.currentTarget, menu.current!);
                  }}
                >
                  <Phosphor name="dots-three" size={22} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div ref={menu} id="org-form-menu" popover="auto" className={menuStyles.menu} onClick={(e) => (e.target as HTMLElement).closest("a") && menu.current?.hidePopover()}>
        <Link href={`/forms/${chosen?.id}`}>
          <Phosphor name="arrow-square-out" /> Open form
          <Going />
        </Link>
        <Link href={`/forms/${chosen?.id}/responses`}>
          <Phosphor name="tray" /> See responses
          <Going />
        </Link>
        <hr />
        <MenuItem icon="minus-circle" label="Remove from organization" onPick={() => setRemoving(true)} />
      </div>
      {removing && chosen && (
        <ConfirmDialog
          title={`Remove “${chosen.title}”?`}
          text={`It goes back to ${chosen.ownerId === me ? "your own forms" : chosen.owner}, with its responses. Others in ${orgLabel(org)} can't open it any more.`}
          action="Remove"
          onClose={() => setRemoving(false)}
          onDone={() => made((now) => ({ forms: now.forms.filter((form) => form.id !== chosen.id), mine: chosen.ownerId === me ? [chosen, ...now.mine] : now.mine }))}
          onConfirm={async () => {
            const res = await api(`${url}/forms`, "DELETE", { formId: chosen.id });
            return res.ok ? undefined : res.error;
          }}
        />
      )}
    </Card>
  );
}

type Props = Omit<PeopleProps, "url" | "org" | "role" | "show"> & { org: Org & { role: Role }; icons: boolean; forms: OrgForm[]; mine: MyForm[] };

export function OrgSettings({ org, icons, me, link, mailer, ...state }: Props) {
  const url = `/api/orgs/${org.id}`;
  const manage = can(org.role, "manageOrg");
  // What someone changes shows at once, before the server has it.
  const [{ name, people, invites, linkRole, forms, mine }, show] = useOptimistic({ name: org.name, ...state }, (now: State, guess: Guess) => ({ ...now, ...guess(now) }));
  const facts = [`${people.length} ${people.length === 1 ? "person" : "people"}`, forms.length && `${forms.length} ${forms.length === 1 ? "form" : "forms"}`];
  return (
    <>
      <Header org={{ ...org, name }} icons={icons} me={me} url={url} facts={facts.filter(Boolean).join(" · ")} manage={manage} canLeave={people.length > 1 || !manage} show={show} />
      <People url={url} org={name} me={me} role={org.role} people={people} invites={invites} link={link} linkRole={linkRole} mailer={mailer} show={show} />
      <OrgForms url={url} org={name} me={me} manage={can(org.role, "manageForms")} forms={forms} mine={mine} show={show} />
    </>
  );
}
