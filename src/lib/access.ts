import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { MEMBER_DOMAIN, isMember } from "./members";

/** For now only Studio1 emails can sign up and log in. Set OPEN_SIGNUP=true to let everyone in. */
export const MEMBERS_ONLY = process.env.OPEN_SIGNUP !== "true";

/** Where people without an account go. */
export const JOIN = MEMBERS_ONLY ? { path: "/request", label: "Register interest" } : { path: "/signup", label: "Sign up" };

/** Shown in the empty email box. */
export const EMAIL_EXAMPLE = MEMBERS_ONLY ? `name@${MEMBER_DOMAIN}` : undefined;
export const NOT_A_MEMBER = `Use your @${MEMBER_DOMAIN} email`;

export const mayEnter = (email: string) => !MEMBERS_ONLY || isMember(email);

/**
 * Whether this person is on Studio1's team, and so sees what customers asked for. A Studio1 address alone isn't enough:
 * once sign-up is open, anyone can type one. Then the address must be confirmed, or come from Google or GitHub.
 * While only members can enter, the team's sign-up link has already vouched for them.
 */
export const isTeam = (user: { email: string; emailVerified: boolean }) => isMember(user.email) && (MEMBERS_ONLY || user.emailVerified);

const hash = (text: string) => createHash("sha256").update(text).digest();

/**
 * For accounts with a password. Nothing has shown that the email is theirs, and anyone can type a Studio1 address,
 * so the team's own sign-up link has to vouch for them. Google and GitHub check the email themselves.
 */
export function teamCodeWorks(code: string): boolean {
  if (!MEMBERS_ONLY) return true;
  const team = process.env.TEAM_CODE;
  return Boolean(team) && timingSafeEqual(hash(code), hash(team!));
}
