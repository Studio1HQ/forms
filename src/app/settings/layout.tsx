import type { ReactNode } from "react";
import { DashboardFrame } from "@/components/dashboard-frame";
import { requireUser } from "@/lib/auth";

/** The sidebar around the settings. It stays in place between them, so only the page itself loads. */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardFrame user={await requireUser()} flush>
      {children}
    </DashboardFrame>
  );
}
