"use client";

import { Building2, ChevronLeft, CircleUserRound, CreditCard, KeyRound, LayoutList, LogOut, MessageSquareText, PanelLeft, Plus, Search, Settings, SquarePen } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, use, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { authClient, settle } from "@/lib/auth-client";
import { orgLabel } from "@/lib/org-label";
import type { ListedForm, Sidebar, SidebarForm } from "@/lib/sidebar";
import { under } from "@/lib/under";
import { useCopyForm } from "@/lib/use-copy-form";
import { NewMark } from "./new-mark";
import styles from "./dashboard.module.css";
import { DeleteDialog } from "./delete-dialog";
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
  sidebar: PanelLeft,
  logout: LogOut,
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  const Glyph = ICONS[name];
  return <Glyph size={18} strokeWidth={2} aria-hidden="true" />;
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
const detail = (form: SidebarForm) => (form.status === "draft" ? "Draft" : form.status === "closed" ? "Closed" : form.responses ? plural(form.responses, "response") : "Live");

/**
 * The forms as they last arrived, and whose they are. Every page draws a sidebar of its own, so this is what
 * the next page shows until its own list arrives. Only the browser fills it in.
 */
let lastForms: { email: string; sidebar: Sidebar } | null = null;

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

type ListProps = { query: string; path: string; onMore: (event: MouseEvent<HTMLButtonElement>, form: ListedForm) => void };

function Forms({ sidebar: { groups, shared }, query, path, onMore }: ListProps & { sidebar: Sidebar }) {
  const matches = (form: SidebarForm) => form.title.toLowerCase().includes(query.trim().toLowerCase());
  const total = shared.length + groups.reduce((sum, group) => sum + group.forms.length, 0);
  const shown = groups.map((group) => ({ ...group, forms: group.forms.filter(matches) })).filter((group) => group.forms.length > 0);
  const shownShared = shared.filter(matches);
  return (
    <>
      {total > 0 && shown.length + shownShared.length === 0 && <p>No forms match your search.</p>}
      {(query.trim() ? shown : groups).map((group) => (
        <div key={group.id} className={styles.group}>
          <h2>
            {group.id ? (
              <Link href={`${ORGS}?org=${group.id}`}>
                <OrgMark org={group} size={16} />
                <span className={styles.name}>{orgLabel(group.name)}</span>
              </Link>
            ) : (
              group.name
            )}
          </h2>
          <ul>
            {group.forms.map((form) => (
              <li key={form.id} className={form.canCopy ? styles.item : undefined}>
                <Link href={`/forms/${form.id}`} className={styles.row} title={form.title} aria-current={path.startsWith(`/forms/${form.id}`) ? "page" : undefined}>
                  <span className={styles.name}>{form.title}</span>
                  <span className={styles.meta}>{detail(form)}</span>
                  <Going />
                </Link>
                {form.canCopy && (
                  <button type="button" aria-label={`More for ${form.title}`} title="More" popoverTarget="form-menu" onClick={(e) => onMore(e, form)}>
                    <Phosphor name="dots-three" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {shownShared.length > 0 && (
        <div className={styles.group}>
          <h2>Shared with you</h2>
          <ul>
            {shownShared.map((form) => (
              <li key={form.id}>
                <Link href={`/forms/${form.id}/responses`} className={styles.row} title={form.title} aria-current={path.startsWith(`/forms/${form.id}`) ? "page" : undefined}>
                  <span className={styles.name}>{form.title}</span>
                  <span className={styles.meta}>{detail(form)}</span>
                  <Going />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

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
  /** The form whose menu is open, or was last. */
  const [chosen, setChosen] = useState<ListedForm | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { copy, copying, problem, forget } = useCopyForm();
  const menu = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list: ListProps = {
    query,
    path,
    onMore(event, form) {
      // Open for another form, it stays open and moves here.
      if (chosen?.id !== form.id && menu.current!.matches(":popover-open")) event.preventDefault();
      flushSync(() => {
        setChosen(form);
        forget();
      });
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
            <Suspense fallback={lastForms?.email === user.email ? <Forms sidebar={lastForms.sidebar} {...list} /> : <FormsLoading />}>
              <FreshForms arriving={forms} email={user.email} {...list} />
            </Suspense>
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
      <div ref={menu} id="form-menu" popover="auto" data-theme="light" className={menuStyles.menu}>
        <button type="button" disabled={copying} onClick={() => copy(chosen!.id)}>
          <Phosphor name="copy-simple" /> {copying ? "Copying…" : "Make a copy"}
        </button>
        {chosen?.canDelete && <MenuItem icon="trash" label="Delete" danger onPick={() => setDeleting(true)} />}
        {problem && (
          <p role="alert" className="max-w-56 text-bad">
            {problem}
          </p>
        )}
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
