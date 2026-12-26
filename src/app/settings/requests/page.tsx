import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { CustomerRequests } from "@/components/customer-requests";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { RequestList } from "@/components/request-list";
import { SetupRequest } from "@/components/setup-request";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { isTeam } from "@/lib/access";
import { planOf } from "@/lib/plans";
import { FIRST_WITH_SETUP, REQUEST_KINDS, SETUP_IDS, STATUSES, byUrgency, kindLabel, monthStart, type RequestKind } from "@/lib/requests";

export const metadata: Metadata = { title: "Requests" };

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const { requests, users, accessRequests } = schema;

/** What this person asked for, and the form to ask for more. */
async function Mine({ user, kind }: { user: { id: string; plan: string }; kind?: string }) {
  const rows = await (await getDb()).select().from(requests).where(eq(requests.userId, user.id)).orderBy(desc(requests.createdAt)).limit(200);
  const { setups } = planOf(user.plan);
  const used = rows.filter((row) => SETUP_IDS.includes(row.kind as RequestKind) && row.createdAt >= monthStart()).length;
  return (
    <>
      <SetupRequest key={kind} initialKind={kind} left={Math.max(0, setups - used)} included={setups} startsOn={FIRST_WITH_SETUP.name} />
      {rows.length > 0 && (
        <>
          <h2>Your requests</h2>
          <ul className={styles.requests}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={styles.requestTop}>
                  <h3>{kindLabel(row.kind)}</h3>
                  <span data-status={row.status}>{STATUSES[row.status]}</span>
                </div>
                <p className="text-dim">{day.format(row.createdAt)}</p>
                <p className={styles.details}>{row.details}</p>
                {row.reply && (
                  <div className={styles.reply}>
                    <b>Studio1</b>
                    <p>{row.reply}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

async function Customers() {
  const rows = await (await getDb())
    .select({ id: requests.id, kind: requests.kind, details: requests.details, status: requests.status, reply: requests.reply, createdAt: requests.createdAt, name: users.name, email: users.email, plan: users.plan })
    .from(requests)
    .innerJoin(users, eq(users.id, requests.userId))
    .orderBy(desc(requests.createdAt))
    .limit(500);
  return <CustomerRequests items={rows.sort(byUrgency).map(({ createdAt, plan, ...row }) => ({ ...row, plan: planOf(plan).name, asked: day.format(createdAt) }))} />;
}

async function Access() {
  const rows = await (await getDb()).select().from(accessRequests).orderBy(desc(accessRequests.createdAt)).limit(500);
  return (
    <RequestList
      initial={rows.map(({ id, name, email, company, companySize, jobTitle, focus, purpose, createdAt }) => {
        return { id, name, email, company, companySize, jobTitle, focus, purpose, asked: day.format(createdAt) };
      })}
    />
  );
}

const VIEWS = { mine: "Mine", customers: "Customers", access: "Access" } as const;

/** Studio1 members also see what customers asked for and who wants an account. */
export default async function Requests({ searchParams }: PageProps<"/settings/requests">) {
  const user = await requireUser();
  const member = isTeam(user);
  const { view: wanted, kind } = await searchParams;
  const view = member && (wanted === "customers" || wanted === "access") ? wanted : "mine";
  return (
    <DashboardFrame user={user} flush>
      <div className={styles.settings}>
        <h1>Requests</h1>
        {member && (
          <nav aria-label="Requests" className="mt-4 flex flex-wrap gap-2">
            {Object.entries(VIEWS).map(([id, label]) => (
              <Link key={id} href={`/settings/requests${id === "mine" ? "" : `?view=${id}`}`} aria-current={view === id ? "page" : undefined} className={`pill ${view === id ? "pill-solid" : ""}`}>
                {label}
              </Link>
            ))}
            <Link href="/settings/accounts" className="pill">
              Accounts
            </Link>
          </nav>
        )}
        {view === "customers" ? <Customers /> : view === "access" ? <Access /> : <Mine user={user} kind={REQUEST_KINDS.find((k) => !k.setup && k.id === kind)?.id} />}
      </div>
    </DashboardFrame>
  );
}
