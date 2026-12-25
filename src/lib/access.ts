import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isMember } from "./members";

/** For now only Studio1 members and people they invite get an account. Set OPEN_SIGNUP=true to let everyone in. */
export const MEMBERS_ONLY = process.env.OPEN_SIGNUP !== "true";

/** Where people without an account go. */
export const JOIN = MEMBERS_ONLY ? { path: "/request", label: "Register interest" } : { path: "/signup", label: "Sign up" };

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const t = schema.accessRequests;

/** For emails that Google or GitHub has verified. */
export async function mayJoin(email: string): Promise<boolean> {
  if (!MEMBERS_ONLY || isMember(email)) return true;
  const db = await getDb();
  const [invited] = await db.select({ id: t.id }).from(t).where(and(eq(t.email, email), isNotNull(t.inviteHash)));
  return Boolean(invited);
}

/** For accounts with a password, where nobody has verified the email: the link's code has to vouch for it. */
export async function inviteWorks(email: string, code: string): Promise<boolean> {
  if (!MEMBERS_ONLY) return true;
  if (!code) return false;
  const team = process.env.TEAM_CODE;
  if (team && isMember(email)) return timingSafeEqual(Buffer.from(hash(code)), Buffer.from(hash(team)));
  if (isMember(email)) return false;
  const db = await getDb();
  const [invited] = await db.select({ id: t.id }).from(t).where(and(eq(t.email, email), eq(t.inviteHash, hash(code))));
  return Boolean(invited);
}

/** Makes a new personal code. Only its hash is kept, and an earlier code stops working. */
export async function createInvite(id: string): Promise<string | null> {
  const code = randomBytes(18).toString("base64url");
  const db = await getDb();
  const [row] = await db.update(t).set({ inviteHash: hash(code) }).where(eq(t.id, id)).returning({ id: t.id });
  return row ? code : null;
}
