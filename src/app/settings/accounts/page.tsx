import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountPlans } from "@/components/account-plans";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { isTeam } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { listPlanChanges } from "@/lib/billing";
import { planOf } from "@/lib/plans";

export const metadata: Metadata = { title: "Accounts" };

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const SOURCES: Record<string, string> = { team: "Set by", ended: "Ran out" };

/** For Studio1 only: who is on which plan, and the form that changes it. */
export default async function Accounts() {
  const user = await requireUser();
  if (!isTeam(user)) notFound();
  const changes = await listPlanChanges();
  return (
    <DashboardFrame user={user} flush>
      <div className={styles.settings}>
        <h1>Accounts</h1>
        <p className="mt-2 text-dim">
          Give an account its plan once it has paid. The plan starts with its full credits, gets new ones each month, and goes back to Free when the time paid for is over. Setting the plan someone already has adds
          the time to what they paid for, and their new credits come when that time starts.
        </p>
        <p className="mt-2">
          <Link href="/settings/requests?view=customers" className="underline">
            What customers asked for
          </Link>
        </p>
        <h2>Set a plan</h2>
        <AccountPlans />
        <h2>Changes</h2>
        {changes.length ? (
          <ul className={styles.panel}>
            {changes.map(({ id, email, plan, period, until, source, by, note, createdAt }) => (
              <li key={id} className={styles.line}>
                <span>
                  {email}: {planOf(plan).name}
                  {period ? `, paid ${period}` : ""}
                  {until ? ` until ${day.format(until)}` : ""}
                  <small>
                    {day.format(createdAt)} · {SOURCES[source] ?? source}
                    {source === "team" && by ? ` ${by}` : ""}
                    {note ? ` · ${note}` : ""}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-dim">No plan has been set yet.</p>
        )}
      </div>
    </DashboardFrame>
  );
}
