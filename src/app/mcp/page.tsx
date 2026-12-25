import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AgentSetup } from "@/components/agent-setup";
import { DashboardFrame } from "@/components/dashboard-frame";
import { listApiKeys } from "@/lib/api-keys";
import { getUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/origin";

export const metadata: Metadata = { title: "Connect your coding agent" };

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function Mcp() {
  const user = await getUser();
  if (!user) redirect("/login?next=mcp");
  const keys = await listApiKeys(user.id);
  return (
    <DashboardFrame user={user}>
      <h1>Connect your coding agent</h1>
      <AgentSetup
        url={`${await siteOrigin()}/api/mcp`}
        initialKeys={keys.map((k) => ({ id: k.id, hint: k.hint, used: k.lastUsedAt ? `Last used ${day.format(k.lastUsedAt)}` : "Not used yet" }))}
      />
    </DashboardFrame>
  );
}
