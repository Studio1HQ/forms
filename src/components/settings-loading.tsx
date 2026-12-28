"use client";

import { usePathname } from "next/navigation";
import styles from "./dashboard.module.css";

/** Shows the moment a settings page is pressed, until its content arrives. */
export function SettingsLoading() {
  const plans = usePathname() === "/settings/plans";
  return (
    <div role="status" aria-label="Loading" className={`${plans ? styles.plans : styles.settings} animate-pulse space-y-6`}>
      <div className="h-9 w-44 rounded-lg bg-raised" />
      <div className={plans ? "h-96 rounded-2xl bg-raised" : "h-40 rounded-2xl bg-raised"} />
      {!plans && <div className="h-28 rounded-2xl bg-raised" />}
    </div>
  );
}
