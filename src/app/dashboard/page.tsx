import type { Metadata } from "next";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { PromptBox } from "@/components/prompt-box";
import { StartCards } from "@/components/start-cards";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Your forms" };

export default async function Dashboard() {
  const user = await requireUser();
  return (
    <DashboardFrame user={user}>
      <h1>
        Hi {user.name.split(/\s+/)[0]}!
        <br />
        What do you need to ask?
      </h1>
      <div className={styles.prompt}>
        <PromptBox signedIn suggestions />
      </div>
      <StartCards />
    </DashboardFrame>
  );
}
