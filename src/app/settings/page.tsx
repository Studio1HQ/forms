import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmEmail } from "@/components/confirm-email";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { NameForm } from "@/components/settings-forms";
import { requireUser } from "@/lib/auth";
import { offersEmail } from "@/lib/email";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Profile" };

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

/** Where the link in the email that confirms an address leads, too. */
export default async function Profile({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const { confirmed, error } = await searchParams;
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
              {confirmed && <small role="status">{user.emailVerified ? "Your email is confirmed." : error ? "That link has expired. Get a new one." : ""}</small>}
            </span>
            {!user.emailVerified && offersEmail() && <ConfirmEmail email={user.email} />}
          </div>
        </div>
        <h2>Plan and credits</h2>
        <div className={styles.panel}>
          <Link href="/settings/plans" className={styles.line}>
            <span>
              {plan.name} plan
              {user.planUntil && plan.id !== "free" && ` until ${day.format(user.planUntil)}`}
              <small>
                {user.credits} {user.credits === 1 ? "credit" : "credits"} left
                {user.creditsResetAt && plan.id !== "free" && `. You get ${plan.credits} new ones on ${day.format(user.creditsResetAt)}`}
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
