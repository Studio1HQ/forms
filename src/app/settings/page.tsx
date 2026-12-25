import type { Metadata } from "next";
import Link from "next/link";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { NameForm } from "@/components/settings-forms";
import { requireUser } from "@/lib/auth";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile() {
  const user = await requireUser();
  const plan = PLANS.find((p) => p.id === user.plan) ?? PLANS[0];
  return (
    <DashboardFrame user={user} flush>
      <div className={styles.settings}>
        <h1>Profile</h1>
        <h2>Your details</h2>
        <div className={styles.panel}>
          <NameForm initial={user.name} />
          <div className={styles.line}>
            <span>
              Email
              <small>{user.email}</small>
            </span>
          </div>
        </div>
        <h2>Plan and credits</h2>
        <div className={styles.panel}>
          <Link href="/settings/plans" className={styles.line}>
            <span>
              {plan.name} plan
              <small>
                {user.credits} {user.credits === 1 ? "credit" : "credits"} left
              </small>
            </span>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 3.500 4.500 4.500L6 12.500" />
            </svg>
          </Link>
        </div>
      </div>
    </DashboardFrame>
  );
}
