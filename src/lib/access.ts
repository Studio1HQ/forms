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
