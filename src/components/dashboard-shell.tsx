"use client";

import { Archive, ArchiveRestore, Building2, Check, ChevronLeft, CircleUserRound, CreditCard, Folder as FolderIcon, FolderOpen, FolderPlus, Funnel, KeyRound, LayoutList, LogOut, MessageSquareText, PanelLeft, Plus, Search, Settings, SquarePen } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, use, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { authClient, settle } from "@/lib/auth-client";
import { api } from "@/lib/client";
import { orgLabel } from "@/lib/org-label";
import type { Folder, Group, ListedForm, Sidebar, SidebarForm } from "@/lib/sidebar";
import { under } from "@/lib/under";
import { useCopyForm } from "@/lib/use-copy-form";
import { NewMark } from "./new-mark";
import styles from "./dashboard.module.css";
import { ConfirmDialog } from "./confirm-dialog";
import { DeleteDialog } from "./delete-dialog";
import { FolderDialog } from "./folder-dialog";
import { Going } from "./going";
import { HelpMenu } from "./help-menu";
import { MenuItem } from "./menu-item";
import menuStyles from "./menu.module.css";
import { OrgMark } from "./org-mark";
import { Phosphor } from "./phosphor";
import { PlanBadge } from "./plan-badge";
import { Wordmark } from "./wordmark";

const ICONS = {
  new: SquarePen,
  overview: LayoutList,
  back: ChevronLeft,
  settings: Settings,
  profile: CircleUserRound,
  org: Building2,
  add: Plus,
  password: KeyRound,
  plans: CreditCard,
  ask: MessageSquareText,
  search: Search,
  filter: Funnel,
  folder: FolderIcon,
  folderOpen: FolderOpen,
  newFolder: FolderPlus,
  archive: Archive,
  unarchive: ArchiveRestore,
  check: Check,
  sidebar: PanelLeft,
  logout: LogOut,
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  const Glyph = ICONS[name];
  return <Glyph size={18} strokeWidth={2} aria-hidden="true" />;
}

/** In a menu, between the Phosphor icons: with the same pale filling. */
function Toned({ name }: { name: keyof typeof ICONS }) {
  const Glyph = ICONS[name];
  return <Glyph size={18} strokeWidth={2} fill="currentColor" fillOpacity={0.2} aria-hidden="true" />;
}

/** The official MCP logo. */
function McpLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d="M15.688 2.343a2.588 2.588 0 00-3.61 0l-9.626 9.44a.863.863 0 01-1.203 0 .823.823 0 010-1.18l9.626-9.44a4.313 4.313 0 016.016 0 4.116 4.116 0 011.204 3.54 4.3 4.3 0 013.609 1.18l.05.05a4.115 4.115 0 010 5.9l-8.706 8.537a.274.274 0 000 .393l1.788 1.754a.823.823 0 010 1.18.863.863 0 01-1.203 0l-1.788-1.753a1.92 1.92 0 010-2.754l8.706-8.538a2.47 2.47 0 000-3.54l-.05-.049a2.588 2.588 0 00-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 01-1.204 0 .823.823 0 010-1.18l7.273-7.133a2.47 2.47 0 00-.003-3.537z" />
      <path d="M14.485 4.703a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a4.115 4.115 0 000 5.9 4.314 4.314 0 006.016 0l7.12-6.982a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a2.588 2.588 0 01-3.61 0 2.47 2.47 0 010-3.54l7.12-6.982z" />
    </svg>
  );
}

const ORGS = "/settings/organization";
const SETTINGS: { href: string; label: string; icon: keyof typeof ICONS }[] = [
  { href: "/settings", label: "Profile", icon: "profile" },
  { href: ORGS, label: "Organizations", icon: "org" },
  { href: "/settings/password", label: "Password", icon: "password" },
  { href: "/settings/plans", label: "Plans", icon: "plans" },
  { href: "/settings/requests", label: "Requests", icon: "ask" },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** An archived form that still takes responses says so. */
const detail = (form: SidebarForm & { archived?: boolean }) => (form.status === "draft" ? "Draft" : form.status === "closed" ? "Closed" : form.responses && !form.archived ? plural(form.responses, "response") : "Live");

/**
 * The forms as they last arrived, and whose they are. Every page draws a sidebar of its own, so this is what
 * the next page shows until its own list arrives. Only the browser fills it in.
 */
let lastForms: { email: string; sidebar: Sidebar } | null = null;
/** Which part of that list was last chosen, for the next page as well. Only the browser changes it. */
let lastFilter = "all";
/** The folders that were opened or closed, by id. Only the browser changes it. */
let lastOpened: Record<string, boolean> = {};

/** Whether one of these forms has ever been published. Until then, plans and what is new can wait. */
const hasPublished = ({ groups }: Sidebar) => groups.some((group) => group.forms.some((form) => form.status !== "draft"));

/** Shows "after" to people who have published a form, and "before" to everyone else and until the forms arrive. */
function OncePublished({ forms, email, before = null, after }: { forms: Promise<Sidebar>; email: string; before?: ReactNode; after: ReactNode }) {
  return (
    <Suspense fallback={lastForms?.email === email && hasPublished(lastForms.sidebar) ? after : before}>
      <Arrived forms={forms} before={before} after={after} />
    </Suspense>
  );
}
const Arrived = ({ forms, before, after }: { forms: Promise<Sidebar>; before: ReactNode; after: ReactNode }) => (hasPublished(use(forms)) ? after : before);

/** This person's organizations, in the settings menu. The first one is open until another is picked. */
function Orgs({ forms }: { forms: Promise<Sidebar> }) {
  const orgs = use(forms).groups.filter((group) => group.id);
  const [path, wanted] = [usePathname(), useSearchParams().get("org")];
  const open = wanted === "new" ? undefined : (orgs.find((org) => org.id === wanted) ?? orgs[0]);
  return orgs.map((org) => (
    <Link key={org.id} href={`${ORGS}?org=${org.id}`} className={`${styles.row} ${styles.org}`} title={orgLabel(org.name)} aria-current={path === ORGS && org === open ? "page" : undefined}>
      <OrgMark org={org} />
      <span className={styles.name}>{orgLabel(org.name)}</span>
      <Going />
    </Link>
  ));
}

/** A part of the list: "all", "" for their own forms, the id of an organization, or "shared". */
type Choice = { id: string; label: string; mark: ReactNode };

/** What this person can choose from: their own forms, and every organization they made or joined. */
const choicesIn = ({ groups, shared }: Sidebar): Choice[] => [
  { id: "all", label: "All forms", mark: <Phosphor name="files" /> },
  ...groups.map((group) =>
    group.id
      ? { id: group.id, label: orgLabel(group.name), mark: <OrgMark org={group} size={18} /> }
      : { id: "", label: "Personal", mark: <Phosphor name="file-text" /> },
  ),
  ...(shared.length > 0 ? [{ id: "shared", label: "Shared with you", mark: <Phosphor name="users-three" /> }] : []),
];

type ListProps = {
  query: string;
  path: string;
  filter: string;
  onFilter: (event: MouseEvent<HTMLButtonElement>, choices: Choice[]) => void;
  opened: Record<string, boolean>;
  onOpen: (key: string, open: boolean) => void;
  onMore: (event: MouseEvent<HTMLButtonElement>, form: ListedForm, group: Group) => void;
  onFolder: (event: MouseEvent<HTMLButtonElement>, folder: Folder) => void;
  onNewFolder: (groups: Group[], place: string) => void;
};

/** Which of them is chosen. Someone who has left the organization they chose sees everything again. */
const chosenFrom = (choices: Choice[], filter: string) => choices.find(({ id }) => id === filter) ?? choices[0];

/** Beside the title. There is nothing to sort before the first form. */
function NewFolder({ sidebar, filter, onNewFolder }: ListProps & { sidebar: Sidebar }) {
  const groups = sidebar.groups.filter((group) => group.canEdit);
  const place = groups.find(({ id }) => id === filter) ?? groups[0];
  return (
    groups.some(({ forms }) => forms.length > 0) && (
      <button type="button" className={styles.icon} aria-label="New folder" title="New folder" onClick={() => onNewFolder(groups, place.id)}>
        <Icon name="newFolder" />
      </button>
    )
  );
}

/** Beside the title. Someone with only their own forms has nothing to choose, so they don't see it. */
function Filter({ sidebar, filter, onFilter }: ListProps & { sidebar: Sidebar }) {
  const choices = choicesIn(sidebar);
  const chosen = chosenFrom(choices, filter);
  return (
    choices.length > 2 && (
      <button
        type="button"
        className={styles.icon}
        aria-label={`Filter forms: ${chosen.label}`}
        title={`Filter: ${chosen.label}`}
        data-on={chosen.id !== "all" || undefined}
        popoverTarget="form-filter"
        onClick={(e) => onFilter(e, choices)}
      >
        <Icon name="filter" />
      </button>
    )
  );
}

/** A row that opens and closes the forms under it. */
function Fold({ mark, name, count, open, onToggle }: { mark: ReactNode; name: string; count: number; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={styles.row} title={name} aria-expanded={open} onClick={onToggle}>
      {mark}
      <span className={styles.name}>{name}</span>
      <span className={styles.meta}>{count}</span>
    </button>
  );
}

function Forms({ sidebar, query, path, filter, opened, onOpen, onMore, onFolder }: ListProps & { sidebar: Sidebar }) {
  const chosen = chosenFrom(choicesIn(sidebar), filter).id;
  const wanted = query.trim().toLowerCase();
  const searching = wanted !== "";
  // A search looks through everything, so that a form is found whatever was chosen before.
  const shows = (id: string) => searching || chosen === "all" || chosen === id;
  const has = (text: string) => text.toLowerCase().includes(wanted);
  const matches = (form: SidebarForm) => has(form.title);
  const isOpen = (form: SidebarForm) => path.startsWith(`/forms/${form.id}`);
  const groups = sidebar.groups
    .filter(({ id }) => shows(id))
    .map((group) => {
      const active = group.forms.filter((form) => !form.archived);
      return {
        ...group,
        // A folder is found by its own name too, with everything in it.
        folders: group.folders
          .map((folder) => ({ ...folder, forms: active.filter((form) => form.folderId === folder.id && (has(folder.name) || matches(form))) }))
          .filter(({ name, forms }) => forms.length > 0 || has(name)),
        loose: active.filter((form) => !group.folders.some(({ id }) => id === form.folderId) && matches(form)),
        archived: group.forms.filter((form) => form.archived && matches(form)),
      };
    })
    // An organization is named before it has a form. Their own forms come right under the title.
    .filter(({ id, folders, loose, archived }) => folders.length + loose.length + archived.length > 0 || (id !== "" && !searching));
  const shared = shows("shared") ? sidebar.shared.filter(matches) : [];
  const none = shared.length === 0 && groups.every(({ folders, loose, archived }) => folders.length + loose.length + archived.length === 0);
  const anywhere = sidebar.shared.length > 0 || sidebar.groups.some(({ forms, folders }) => forms.length + folders.length > 0);
  // Until someone opens or closes it, a folder is open while it holds the form on the screen.
  const unfolded = (key: string, forms: SidebarForm[]) => searching || (opened[key] ?? forms.some(isOpen));

  const item = (form: ListedForm, group: Group) => (
    <li key={form.id} className={form.canEdit ? styles.item : undefined}>
      <Link href={`/forms/${form.id}`} className={styles.row} title={form.title} aria-current={isOpen(form) ? "page" : undefined}>
        <span className={styles.name}>{form.title}</span>
        <span className={styles.meta}>{detail(form)}</span>
        <Going />
      </Link>
      {form.canEdit && (
        <button type="button" className={styles.more} aria-label={`More for ${form.title}`} title="More" popoverTarget="form-menu" onClick={(e) => onMore(e, form, group)}>
          <Phosphor name="dots-three" />
        </button>
      )}
    </li>
  );

  return (
    <>
      {groups.map((group) => {
        const archive = `archive ${group.id}`;
        const archiveOpen = unfolded(archive, group.archived);
        return (
          <div key={group.id}>
            {group.id !== "" && (
              <h2>
                <Link href={`${ORGS}?org=${group.id}`}>
                  <OrgMark org={group} size={16} />
                  <span className={styles.name}>{orgLabel(group.name)}</span>
                </Link>
              </h2>
            )}
            <ul>
              {group.folders.map(({ id, name, forms }) => {
                const open = unfolded(id, forms);
                return (
                  <li key={id}>
                    <div className={group.canEdit ? styles.item : undefined}>
                      <Fold mark={<Icon name={open ? "folderOpen" : "folder"} />} name={name} count={forms.length} open={open} onToggle={() => onOpen(id, !open)} />
                      {group.canEdit && (
                        <button type="button" className={styles.more} aria-label={`More for the folder ${name}`} title="More" popoverTarget="folder-menu" onClick={(e) => onFolder(e, { id, name })}>
                          <Phosphor name="dots-three" />
                        </button>
                      )}
                    </div>
                    {open && (forms.length > 0 ? <ul className={styles.nested}>{forms.map((form) => item(form, group))}</ul> : <p className={styles.empty}>No forms in this folder.</p>)}
                  </li>
                );
              })}
              {group.loose.map((form) => item(form, group))}
              {group.archived.length > 0 && (
                <li>
                  <Fold mark={<Icon name="archive" />} name="Archived" count={group.archived.length} open={archiveOpen} onToggle={() => onOpen(archive, !archiveOpen)} />
                  {archiveOpen && <ul className={styles.nested}>{group.archived.map((form) => item(form, group))}</ul>}
                </li>
              )}
            </ul>
          </div>
        );
      })}
      {shared.length > 0 && (
        <div>
          <h2>Shared with you</h2>
          <ul>
            {shared.map((form) => (
              <li key={form.id}>
                <Link href={`/forms/${form.id}/responses`} className={styles.row} title={form.title} aria-current={isOpen(form) ? "page" : undefined}>
                  <span className={styles.name}>{form.title}</span>
                  <span className={styles.meta}>{detail(form)}</span>
                  <Going />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {none && (searching ? anywhere && <p>No forms match your search.</p> : chosen !== "all" && <p>No forms yet.</p>)}
    </>
  );
}

const Tools = (props: ListProps & { sidebar: Sidebar }) => (
  <div className="flex">
    <NewFolder {...props} />
    <Filter {...props} />
  </div>
);
const FreshTools = ({ arriving, ...list }: ListProps & { arriving: Promise<Sidebar> }) => <Tools sidebar={use(arriving)} {...list} />;

/** Waits for this page's list, and keeps it for the next page. */
function FreshForms({ arriving, email, ...list }: ListProps & { arriving: Promise<Sidebar>; email: string }) {
  const sidebar = use(arriving);
  useEffect(() => {
    lastForms = { email, sidebar };
  }, [email, sidebar]);
  return <Forms sidebar={sidebar} {...list} />;
}

/** Only on the first page after opening the site: later pages show the list they already have. */
function FormsLoading() {
  return (
    <div role="status" aria-label="Loading your forms" className="animate-pulse space-y-4 px-2.5 py-2">
      {["w-2/3", "w-1/2", "w-3/4", "w-2/5", "w-3/5"].map((width) => (
        <div key={width} className={`h-3 rounded bg-white/10 ${width}`} />
      ))}
    </div>
  );
}

export function DashboardShell({
  user,
  forms,
  upgradePrice,
  news,
  flush = false,
  children,
}: {
  user: { name: string; email: string; credits: number; plan: string };
  /** The forms to list. They arrive after the page itself, so the page never waits for them. */
  forms: Promise<Sidebar>;
  /** The cheapest paid plan, such as "₹1,599". */
  upgradePrice: string;
  /** What is new, for the help menu. */
  news: { id: string; title: string }[];
  flush?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const path = usePathname();
  // "auto" is open on wide screens and closed on phones.
  const [sidebar, setSidebar] = useState<"auto" | "open" | "closed">("auto");
  // Changing tabs keeps the sidebar, so on phones it has to close itself.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    if (sidebar === "open") setSidebar("auto");
  }
  /** Nor does the path change for a link to this same page, such as another organization. */
  function onFollow({ target }: { target: EventTarget }) {
    const link = (target as Element).closest("a");
    if (link && new URL(link.href).pathname === path) setSidebar("auto");
  }
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(lastFilter);
  /** What the filter offered when it was last opened. */
  const [choices, setChoices] = useState<Choice[]>([]);
  const picked = choices.some(({ id }) => id === filter) ? filter : "all";
  /** The form whose menu is open, or was last. */
  const [chosen, setChosen] = useState<ListedForm | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Where that form is listed, and whether its menu shows the folders there. */
  const [group, setGroup] = useState<Group | null>(null);
  const [moving, setMoving] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placeProblem, setPlaceProblem] = useState("");
  const [opened, setOpened] = useState(lastOpened);
  /** The folder whose menu is open, or was last. */
  const [folder, setFolder] = useState<Folder | null>(null);
  /** What is asked about folders. A new one can be for the chosen form. */
  const [asking, setAsking] = useState<{ what: "new"; groups: Group[]; place: string; form?: ListedForm } | { what: "rename" | "delete"; folder: Folder } | null>(null);
  /** The button that opened the form's menu. */
  const opener = useRef<HTMLButtonElement>(null);
  const folderMenu = useRef<HTMLDivElement>(null);
  const { copy, copying, problem, forget } = useCopyForm();
  const menu = useRef<HTMLDivElement>(null);
  const filterMenu = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  /** What the last page listed, until this page's own list arrives. */
  const kept = lastForms?.email === user.email ? lastForms.sidebar : null;
  const unfold = (key: string, open: boolean) => setOpened((now) => ({ ...now, [key]: open }));
  useEffect(() => {
    lastOpened = opened;
  }, [opened]);
  /** Shows the folders in the form's menu, which then has another size. */
  function chooseFolder() {
    flushSync(() => setMoving(true));
    under(opener.current!, menu.current!, 0);
    menu.current!.querySelector("button")?.focus();
  }
  /** Archives the chosen form or takes it back, or moves it. */
  async function place(change: { archived?: boolean; folderId?: string | null }) {
    setPlacing(true);
    setPlaceProblem("");
    const res = await api(`/api/forms/${chosen!.id}/place`, "PATCH", change);
    setPlacing(false);
    if (!res.ok) return setPlaceProblem(res.error);
    menu.current?.hidePopover();
    if (change.folderId) unfold(change.folderId, true);
    router.refresh();
  }
  async function makeFolder(name: string, orgId: string, form?: ListedForm) {
    const made = await api<{ id: string }>("/api/folders", "POST", { name, orgId: orgId || null });
    if (!made.ok) return made.error;
    router.refresh();
    unfold(made.data.id, true);
    if (!form) return;
    const moved = await api(`/api/forms/${form.id}/place`, "PATCH", { folderId: made.data.id });
    router.refresh();
    // The folder is there, so trying again here would make a second one.
    if (!moved.ok) return `The folder was made, but the form couldn't be moved to it. ${moved.error}`;
  }
  const list: ListProps = {
    query,
    path,
    filter,
    onFilter(event, offered) {
      // Drawn first, because its size decides where it goes.
      flushSync(() => setChoices(offered));
      under(event.currentTarget, filterMenu.current!, 0);
    },
    opened,
    onOpen: unfold,
    onFolder(event, next) {
      if (folder?.id !== next.id && folderMenu.current!.matches(":popover-open")) event.preventDefault();
      flushSync(() => setFolder(next));
      under(event.currentTarget, folderMenu.current!, 0);
    },
    onNewFolder: (groups, place) => setAsking({ what: "new", groups, place }),
    onMore(event, form, where) {
      // Open for another form, it stays open and moves here.
      if (chosen?.id !== form.id && menu.current!.matches(":popover-open")) event.preventDefault();
      flushSync(() => {
        setChosen(form);
        setGroup(where);
        setMoving(false);
        setPlaceProblem("");
        forget();
      });
      opener.current = event.currentTarget;
      under(event.currentTarget, menu.current!, 0);
    },
  };
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0].toUpperCase()).join("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setSidebar("open");
      requestAnimationFrame(() => search.current?.focus());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Stays open while a form is copied, until the copy is there.
  useEffect(() => {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
  }, [path]);

  async function logout() {
    await settle(authClient.signOut());
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a new page load leaves nothing of this account in the tab, also not behind the Back button
    window.location.assign("/");
  }

  return (
    <div className={styles.shell} data-sidebar={sidebar}>
      {path.startsWith("/settings") ? (
        <aside className={`${styles.sidebar} ${styles.split}`} onClick={onFollow}>
          <nav className={styles.rail} aria-label="One Forms">
            <Link href="/dashboard" className={styles.icon} aria-label="One Forms" title="One Forms">
              <svg width="26" height="15" viewBox="0 0 124 70" fill="#f4f1ea" aria-hidden="true">
                <path fillRule="evenodd" d="M62 0C97 0 124 14 124 35S97 70 62 70 0 56 0 35 27 0 62 0ZM62 13C35 13 18 21 18 35S35 57 62 57 106 49 106 35 89 13 62 13Z" />
              </svg>
            </Link>
            <Link href="/dashboard" className={styles.icon} aria-label="New form" title="New form">
              <Icon name="new" />
            </Link>
            <Link href="/overview" className={styles.icon} aria-label="Overview" title="Overview">
              <Icon name="overview" />
            </Link>
            <Link href="/mcp" className={styles.icon} aria-label="MCP" title="MCP">
              <McpLogo />
            </Link>
            <Link href="/settings" className={styles.icon} aria-label="Settings" title="Settings" aria-current="true">
              <Icon name="settings" />
            </Link>
            <HelpMenu className={styles.icon} news={news} />
          </nav>
          <div className={styles.sub}>
            <div className={styles.subTop}>
              <Link href="/dashboard" className={styles.back}>
                <Icon name="back" /> Settings
              </Link>
              <button type="button" className={styles.icon} aria-label="Close sidebar" onClick={() => setSidebar("closed")}>
                <Icon name="sidebar" />
              </button>
            </div>
            <nav className={styles.nav} aria-label="Settings">
              {SETTINGS.map(({ href, label, icon }) =>
                href === ORGS ? (
                  <Fragment key={href}>
                    <div className={styles.adding}>
                      <Link href={href} className={styles.row}>
                        <Icon name={icon} /> {label}
                        <Going />
                      </Link>
                      <Link href={`${ORGS}?org=new`} className={styles.icon} aria-label="New organization" title="New organization">
                        <Icon name="add" />
                      </Link>
                    </div>
                    <Suspense>
                      <Orgs forms={forms} />
                    </Suspense>
                  </Fragment>
                ) : (
                  <Link key={href} href={href} className={styles.row} aria-current={path === href ? "page" : undefined}>
                    <Icon name={icon} /> {label}
                    <Going />
                  </Link>
                ),
              )}
            </nav>
            <div className={styles.account}>
              <div className={styles.person}>
                <span className={styles.avatar} aria-hidden="true">
                  {initials}
                </span>
                <span className={styles.who}>
                  {user.name}
                  <small>{user.email}</small>
                </span>
                <button type="button" className={styles.icon} aria-label="Log out" title="Log out" onClick={logout}>
                  <Icon name="logout" />
                </button>
              </div>
            </div>
          </div>
        </aside>
      ) : (
        <aside className={styles.sidebar} onClick={onFollow}>
          <div className={styles.top}>
            <Link href="/dashboard">
              <Wordmark className="text-[#f4f1ea]" />
            </Link>
            <button type="button" className={styles.icon} aria-label="Close sidebar" onClick={() => setSidebar("closed")}>
              <Icon name="sidebar" />
            </button>
          </div>
          <label className={styles.search}>
            <Icon name="search" />
            <input
              ref={search}
              type="search"
              aria-label="Search forms"
              placeholder="Search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            />
            <kbd>Ctrl K</kbd>
          </label>
          <nav className={styles.nav} aria-label="Main">
            <Link href="/dashboard" className={styles.row} aria-current={path === "/dashboard" ? "page" : undefined}>
              <Icon name="new" /> New form
              <Going />
            </Link>
            <Link href="/overview" className={styles.row} aria-current={path === "/overview" ? "page" : undefined}>
              <Icon name="overview" /> Overview
              <Going />
            </Link>
            <Link href="/mcp" className={styles.row} aria-current={path === "/mcp" ? "page" : undefined}>
              <McpLogo /> MCP <OncePublished forms={forms} email={user.email} after={<NewMark />} />
              <Going />
            </Link>
          </nav>
          <section className={styles.list} aria-label="Forms">
            <div className={styles.listTop}>
              <h2>Your forms</h2>
              <Suspense fallback={kept && <Tools sidebar={kept} {...list} />}>
                <FreshTools arriving={forms} {...list} />
              </Suspense>
            </div>
            {/* This is what scrolls, so it stays while the forms in it are replaced by newer ones. */}
            <div ref={rows} className={styles.rows}>
              <Suspense fallback={kept ? <Forms sidebar={kept} {...list} /> : <FormsLoading />}>
                <FreshForms arriving={forms} email={user.email} {...list} />
              </Suspense>
            </div>
          </section>
          <div className={styles.account}>
            <div className={styles.person}>
              <Link href="/settings" className={styles.profile} title="Profile and settings">
                <span className={styles.avatar} aria-hidden="true">
                  {initials}
                </span>
                <span className={styles.who}>{user.name}</span>
              </Link>
              <HelpMenu className={styles.icon} news={news} />
              <Link href="/settings" className={styles.icon} aria-label="Settings" title="Settings">
                <Icon name="settings" />
              </Link>
            </div>
            <p title="Each time AI writes or changes a form, it uses one credit.">{plural(user.credits, "credit")} left</p>
            {/* Someone without credits needs it, published or not. */}
            {user.plan !== "free" || user.credits === 0 ? (
              <Link href="/settings/plans">{user.plan === "free" ? `Upgrade for ${upgradePrice}/mo` : "Change plan"}</Link>
            ) : (
              <OncePublished
                forms={forms}
                email={user.email}
                before={
                  <Link href="/settings/plans" data-quiet>
                    See plans
                  </Link>
                }
                after={<Link href="/settings/plans">Upgrade for {upgradePrice}/mo</Link>}
              />
            )}
          </div>
        </aside>
      )}
      <div ref={menu} id="form-menu" popover="auto" data-theme="light" className={`${menuStyles.menu} ${styles.choices}`}>
        {moving && group && chosen ? (
          <>
            {[{ id: null, name: "No folder" }, ...group.folders].map(({ id, name }) => {
              const here = id === (group.folders.some((one) => one.id === chosen.folderId) ? chosen.folderId : null);
              return (
                <button key={id} type="button" aria-pressed={here} disabled={placing} onClick={() => (here ? menu.current!.hidePopover() : place({ folderId: id }))}>
                  {id ? <Toned name="folder" /> : <Phosphor name="minus-circle" />}
                  <span className={styles.name}>{name}</span>
                  {here && <Icon name="check" />}
                </button>
              );
            })}
            <MenuItem icon={<Toned name="newFolder" />} label="New folder" onPick={() => setAsking({ what: "new", groups: [group], place: group.id, form: chosen })} />
          </>
        ) : (
          <>
            <button type="button" disabled={copying} onClick={() => copy(chosen!.id)}>
              <Phosphor name="copy-simple" /> {copying ? "Copying…" : "Make a copy"}
            </button>
            {/* In the archive, folders aren't shown. Taken out of it, a form is in its folder again. */}
            {!chosen?.archived && (
              <button type="button" onClick={chooseFolder}>
                <Toned name="folder" /> Move to folder
              </button>
            )}
            <button type="button" disabled={placing} onClick={() => place({ archived: !chosen!.archived })}>
              <Toned name={chosen?.archived ? "unarchive" : "archive"} /> {chosen?.archived ? "Take out of archive" : "Archive"}
            </button>
            {chosen?.canDelete && <MenuItem icon="trash" label="Delete" danger onPick={() => setDeleting(true)} />}
          </>
        )}
        {(problem || placeProblem) && (
          <p role="alert" className="max-w-56 text-bad">
            {problem || placeProblem}
          </p>
        )}
      </div>
      <div ref={folderMenu} id="folder-menu" popover="auto" data-theme="light" className={menuStyles.menu}>
        <MenuItem icon="pencil-simple" label="Rename" onPick={() => setAsking({ what: "rename", folder: folder! })} />
        <MenuItem icon="trash" label="Delete folder" danger onPick={() => setAsking({ what: "delete", folder: folder! })} />
      </div>
      {asking?.what === "new" && (
        <FolderDialog
          title="New folder"
          action="Create folder"
          places={asking.groups.map(({ id, name }) => ({ id, label: id ? orgLabel(name) : "Personal" }))}
          place={asking.place}
          onSave={(name, orgId) => makeFolder(name, orgId, asking.form)}
          onClose={() => setAsking(null)}
        />
      )}
      {asking?.what === "rename" && (
        <FolderDialog
          title="Rename folder"
          action="Rename"
          initial={asking.folder.name}
          onSave={async (name) => {
            const res = await api(`/api/folders/${asking.folder.id}`, "PATCH", { name });
            if (!res.ok) return res.error;
            router.refresh();
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {asking?.what === "delete" && (
        <ConfirmDialog
          title={`Delete “${asking.folder.name}”?`}
          text="The forms in it are kept, and go back to the list without a folder."
          action="Delete folder"
          onConfirm={async () => {
            const res = await api(`/api/folders/${asking.folder.id}`, "DELETE");
            return res.ok ? undefined : res.error;
          }}
          onClose={() => setAsking(null)}
        />
      )}
      <div ref={filterMenu} id="form-filter" popover="auto" data-theme="light" className={`${menuStyles.menu} ${styles.choices}`}>
        {choices.map(({ id, label, mark }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === picked}
            onClick={() => {
              filterMenu.current!.hidePopover();
              rows.current!.scrollTop = 0;
              lastFilter = id;
              setFilter(id);
            }}
          >
            {mark}
            <span className={styles.name}>{label}</span>
            {id === picked && <Icon name="check" />}
          </button>
        ))}
      </div>
      {deleting && chosen && (
        <DeleteDialog
          form={chosen}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            // The next page shows the kept list first, and the deleted form must not come back in it.
            if (lastForms) {
              const { groups, shared } = lastForms.sidebar;
              const kept = <T extends SidebarForm>(forms: T[]) => forms.filter((form) => form.id !== chosen.id);
              lastForms = { ...lastForms, sidebar: { groups: groups.map((group) => ({ ...group, forms: kept(group.forms) })), shared: kept(shared) } };
            }
            setDeleting(false);
            if (path.startsWith(`/forms/${chosen.id}`)) router.push("/dashboard");
            router.refresh();
          }}
        />
      )}
      <div className={styles.shade} onClick={() => setSidebar("closed")} />
      <main data-theme="light" className={`${styles.main} ${flush ? styles.flush : ""}`}>
        <button type="button" className={`${styles.icon} ${styles.open}`} aria-label="Open sidebar" onClick={() => setSidebar("open")}>
          <Icon name="sidebar" />
        </button>
        {path === "/dashboard" && <PlanBadge plan={user.plan} credits={user.credits} upgradePrice={upgradePrice} />}
        {children}
      </main>
    </div>
  );
}
