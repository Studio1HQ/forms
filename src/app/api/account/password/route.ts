import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { getAuth, getUser, hasPassword } from "@/lib/auth";
import { emailLater } from "@/lib/email";
import { passwordChanged } from "@/lib/email-templates";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";

const body = z.object({ current: z.string().max(200).default(""), next: z.string().min(10).max(200) });

/** Changes the password and logs out every other device. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Check the highlighted fields.", { fields: { next: "Use at least 10 characters." } });
  if (!(await allow("password", user.id, 10, 900))) return fail(429, "Too many attempts. Try again in 15 minutes.");

  const { api } = await getAuth();
  const { current, next } = parsed.data;
  const requestHeaders = await headers();
  try {
    if (await hasPassword(user.id)) {
      await api.changePassword({ headers: requestHeaders, body: { currentPassword: current, newPassword: next, revokeOtherSessions: true } });
    } else {
      // People who came through Google or GitHub have no password yet.
      await api.setPassword({ headers: requestHeaders, body: { newPassword: next } });
      await api.revokeOtherSessions({ headers: requestHeaders });
    }
  } catch (error) {
    if (!(error instanceof APIError) || error.body?.code !== "INVALID_PASSWORD") throw error;
    return fail(422, "Check the highlighted fields.", { fields: { current: "That isn't your current password." } });
  }
  emailLater(user.email, passwordChanged({ url: `${await siteOrigin()}/forgot-password` }));
  return Response.json({ ok: true });
}
