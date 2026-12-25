import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { PasswordForm } from "@/components/settings-forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Password" };

export default async function Password() {
  const user = await requireUser();
  const [row] = await (await getDb()).select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, user.id));
  const hasPassword = Boolean(row?.hash);
  return (
    <DashboardFrame user={user} flush>
      <div className={styles.settings}>
        <h1>Password</h1>
        <h2>{hasPassword ? "Change your password" : "Set a password"}</h2>
        <p>{hasPassword ? "This logs you out on every other device." : "You can then log in with your email as well."}</p>
        <div className={styles.panel}>
          <PasswordForm hasPassword={hasPassword} />
        </div>
      </div>
    </DashboardFrame>
  );
}
