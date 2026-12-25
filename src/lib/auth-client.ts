import { createAuthClient } from "better-auth/react";
import type { ApiResult } from "./client";

export const authClient = createAuthClient();

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match an account.",
  INVALID_EMAIL: "Enter your email and password.",
  PROVIDER_NOT_FOUND: "This way to log in isn't set up yet. Use another one.",
  INVALID_TOKEN: "This link has expired or was already used. Get a new one.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters.",
  PASSWORD_TOO_LONG: "Use at most 200 characters.",
  EMAIL_ALREADY_VERIFIED: "This email is confirmed already. Reload the page.",
};
const TAKEN = "This email already has an account. Log in instead.";

type Failure = { status: number; code?: string; message?: string; fields?: Record<string, string> };

/** Turns a Better Auth answer into the shape the site's forms use, in the site's own words. */
export async function settle<T>(call: Promise<{ data: T | null; error: Failure | null }>): Promise<ApiResult<T>> {
  const { data, error } = await call.catch(() => ({ data: null, error: { status: 0 } as Failure }));
  if (!error) return { ok: true, data: data as T };
  const { status, code = "", message, fields } = error;
  if (code.startsWith("USER_ALREADY_EXISTS")) return { ok: false, status, error: TAKEN, fields: { email: TAKEN } };
  const fallback = status === 0 ? "Couldn't connect. Check your internet and try again." : "Something went wrong on our side. Try again.";
  // Our own checks send a message without a code Better Auth knows.
  return { ok: false, status, error: MESSAGES[code] ?? (status >= 500 || status === 0 ? fallback : (message ?? fallback)), fields: fields ?? {} };
}
