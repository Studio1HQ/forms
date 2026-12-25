import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { hashPassword, startSession } from "./auth";

/** While developing, anything typed on the login screen gets in. Never true in a production build. */
export const OPEN_LOGIN = process.env.NODE_ENV === "development";

/** Logs in to the account with this email, whatever the password, and creates it if needed. */
export async function openLogin(input: unknown) {
  const typed = (input ?? {}) as Record<string, unknown>;
  const text = (key: string) => String(typed[key] ?? "").trim().slice(0, 200);
  const email = text("email").toLowerCase() || "guest";
  const db = await getDb();
  const t = schema.users;
  await db
    .insert(t)
    .values({ name: text("name") || email.split("@")[0] || "Guest", email, passwordHash: await hashPassword(text("password")) })
    .onConflictDoNothing();
  const [user] = await db.select({ id: t.id }).from(t).where(eq(t.email, email));
  await startSession(user.id);
  return Response.json({ ok: true });
}
