"use client";

import { Building2, ChevronLeft, CircleUserRound, CreditCard, KeyRound, LogOut, MessageSquareText, PanelLeft, Search, Settings, SquarePen, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { authClient, settle } from "@/lib/auth-client";
import { NewMark } from "./new-mark";
import styles from "./dashboard.module.css";
import { DeleteDialog } from "./delete-dialog";
import type { FormStatus } from "./form-bar";
import { HelpMenu } from "./help-menu";
import { PlanBadge } from "./plan-badge";
import { Wordmark } from "./wordmark";

type FormLink = { id: string; title: string; status: FormStatus; responses: number };
type Group = { id: string; name: string; forms: (FormLink & { canDelete: boolean })[] };

const ICONS = {
  new: SquarePen,
  trash: Trash2,
  back: ChevronLeft,
  settings: Settings,
  profile: CircleUserRound,
  org: Building2,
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

const SETTINGS: { href: string; label: string; icon: keyof typeof ICONS }[] = [
  { href: "/settings", label: "Profile", icon: "profile" },
  { href: "/settings/organization", label: "Organization", icon: "org" },
  { href: "/settings/password", label: "Password", icon: "password" },
  { href: "/settings/plans", label: "Plans", icon: "plans" },
  { href: "/settings/requests", label: "Requests", icon: "ask" },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const detail = (form: FormLink) => (form.status === "draft" ? "Draft" : form.status === "closed" ? "Closed" : plural(form.responses, "response"));

export function DashboardShell({
  user,
  groups,
  shared,
  upgradePrice,
  flush = false,
  children,
}: {
  user: { name: string; email: string; credits: number; plan: string };
  /** Their own forms, then those of each organization. */
  groups: Group[];
  /** Other people's forms whose responses this person can see. */
  shared: FormLink[];
  /** The cheapest paid plan, such as "₹1,599". */
  upgradePrice: string;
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
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<FormLink | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const matches = (form: FormLink) => form.title.toLowerCase().includes(query.trim().toLowerCase());
  const total = shared.length + groups.reduce((sum, group) => sum + group.forms.length, 0);
  const shown = groups.map((group) => ({ ...group, forms: group.forms.filter(matches) })).filter((group) => group.forms.length > 0);
  const shownShared = shared.filter(matches);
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

  async function logout() {
    await settle(authClient.signOut());
    router.push("/");
    router.refresh();
  }

  return (
    <div className={styles.shell} data-sidebar={sidebar}>
      {path.startsWith("/settings") ? (
        <aside className={`${styles.sidebar} ${styles.split}`}>
          <nav className={styles.rail} aria-label="One Forms">
            <Link href="/dashboard" className={styles.icon} aria-label="One Forms" title="One Forms">
              <svg width="26" height="15" viewBox="0 0 124 70" fill="#f4f1ea" aria-hidden="true">
                <path fillRule="evenodd" d="M62 0C97 0 124 14 124 35S97 70 62 70 0 56 0 35 27 0 62 0ZM62 13C35 13 18 21 18 35S35 57 62 57 106 49 106 35 89 13 62 13Z" />
              </svg>
            </Link>
            <Link href="/dashboard" className={styles.icon} aria-label="New form" title="New form">
              <Icon name="new" />
            </Link>
            <Link href="/mcp" className={styles.icon} aria-label="MCP" title="MCP">
              <McpLogo />
            </Link>
            <Link href="/settings" className={styles.icon} aria-label="Settings" title="Settings" aria-current="true">
              <Icon name="settings" />
            </Link>
            <HelpMenu className={styles.icon} />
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
              {SETTINGS.map(({ href, label, icon }) => (
                <Link key={href} href={href} className={styles.row} aria-current={path === href ? "page" : undefined}>
                  <Icon name={icon} /> {label}
                </Link>
              ))}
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
        <aside className={styles.sidebar}>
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
          <nav className={styles.nav}>
            <Link href="/dashboard" className={styles.row} aria-current={path === "/dashboard" ? "page" : undefined}>
              <Icon name="new" /> New form
            </Link>
            <Link href="/mcp" className={styles.row} aria-current={path === "/mcp" ? "page" : undefined}>
              <McpLogo /> MCP <NewMark />
            </Link>
          </nav>
          <section className={styles.list} aria-label="Forms">
            {total > 0 && shown.length + shownShared.length === 0 && <p>No forms match your search.</p>}
            {(query.trim() ? shown : groups).map((group) => (
              <div key={group.id} className={styles.group}>
                <h2>{group.id ? <Link href={`/settings/organization?org=${group.id}`}>{group.name}</Link> : group.name}</h2>
                <ul>
                  {group.forms.map((form) => (
                    <li key={form.id} className={form.canDelete ? styles.item : undefined}>
                      <Link href={`/forms/${form.id}`} className={styles.row} title={form.title} aria-current={path.startsWith(`/forms/${form.id}`) ? "page" : undefined}>
                        <span className={styles.name}>{form.title}</span>
                        <span className={styles.meta}>{detail(form)}</span>
                      </Link>
                      {form.canDelete && (
                        <button type="button" aria-label={`Delete ${form.title}`} title="Delete" onClick={() => setDeleting(form)}>
                          <Icon name="trash" />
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
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          <div className={styles.account}>
            <div className={styles.person}>
              <Link href="/settings" className={styles.profile} title="Profile and settings">
                <span className={styles.avatar} aria-hidden="true">
                  {initials}
                </span>
                <span className={styles.who}>{user.name}</span>
              </Link>
              <HelpMenu className={styles.icon} />
              <Link href="/settings" className={styles.icon} aria-label="Settings" title="Settings">
                <Icon name="settings" />
              </Link>
            </div>
            <p title="Each time AI changes a form, it uses one credit.">{plural(user.credits, "credit")} left</p>
            <Link href="/settings/plans">{user.plan === "free" ? `Upgrade for ${upgradePrice}/mo` : "Change plan"}</Link>
          </div>
        </aside>
      )}
      {deleting && (
        <DeleteDialog
          form={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            if (path.startsWith(`/forms/${deleting.id}`)) router.push("/dashboard");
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
