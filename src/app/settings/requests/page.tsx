import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { desc } from "drizzle-orm";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { RequestList } from "@/components/request-list";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { isMember } from "@/lib/members";
import { siteOrigin } from "@/lib/origin";

export const metadata: Metadata = { title: "Access requests" };

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function Requests() {
  const user = await requireUser();
  if (!isMember(user.email)) notFound();
  const rows = await (await getDb()).select().from(schema.accessRequests).orderBy(desc(schema.accessRequests.createdAt)).limit(500);
  return (
    <DashboardFrame user={user} flush>
      <div className={styles.settings}>
        <h1>Access requests</h1>
        <RequestList
          origin={await siteOrigin()}
          initial={rows.map(({ inviteHash, createdAt, ...request }) => ({ ...request, invited: Boolean(inviteHash), asked: day.format(createdAt) }))}
        />
      </div>
    </DashboardFrame>
  );
}
