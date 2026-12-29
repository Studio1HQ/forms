import type { Metadata } from "next";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { FirstSteps } from "@/components/first-steps";
import { PromptBox } from "@/components/prompt-box";
import { StartCards } from "@/components/start-cards";
import { aiReady } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { progressOf } from "@/lib/onboarding";

export const metadata: Metadata = { title: "Your forms" };

export default async function Dashboard() {
  const user = await requireUser();
  const progress = await progressOf(user.id);
  const first = progress.made === 0;
  return (
    <DashboardFrame user={user}>
      <h1>
        Hi {user.name.split(/\s+/)[0]}!
        <span className="block text-balance">{first ? "What are you making?" : "What do you need to ask?"}</span>
      </h1>
      <div className={styles.prompt}>
        <PromptBox signedIn suggestions={first ? "first" : "popular"} ai={aiReady() && user.credits > 0} />
      </div>
      {!first && !progress.responded && <FirstSteps progress={progress} />}
      <StartCards />
    </DashboardFrame>
  );
}
