import "server-only";
import type { ReactNode } from "react";
import { aiReady } from "@/lib/ai";
import { newest } from "@/lib/changelog";
import { getCurrency } from "@/lib/currency";
import { PLANS, money } from "@/lib/plans";
import { loadSidebar } from "@/lib/sidebar";
import { DashboardShell } from "./dashboard-shell";

/** The sidebar with this person's forms and those of their organizations, around a page. */
export async function DashboardFrame({
  user,
  flush,
  children,
}: {
  user: { id: string; name: string; email: string; credits: number; plan: string };
  /** The page brings its own bar and spacing, instead of being centred. */
  flush?: boolean;
  children: ReactNode;
}) {
  const currency = await getCurrency();
  return (
    <DashboardShell
      upgradePrice={money(PLANS[1].price[currency], currency)}
      news={newest(aiReady())}
      flush={flush}
      user={{ name: user.name, email: user.email, credits: user.credits, plan: user.plan }}
      // Not awaited: the page goes out at once, and the list of forms follows as soon as the database answers.
      forms={loadSidebar(user.id)}
    >
      {children}
    </DashboardShell>
  );
}
