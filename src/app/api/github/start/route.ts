import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cleanCode, isReferralCode } from "@/lib/form";
import { appOrigin, githubSignInEnabled } from "@/lib/github";
import { fail } from "@/lib/http";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const slug = query.get("form") ?? "";
  const ref = cleanCode(query.get("ref") ?? "");
  if (!/^[\w-]{1,40}$/.test(slug)) return fail(400, "Open the form again and retry.");
  if (!githubSignInEnabled()) return fail(404, "GitHub sign-in isn't set up.");

  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("github_state", `${state}.${slug}.${isReferralCode(ref) ? ref : ""}.${query.has("popup") ? "popup" : ""}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/github",
    maxAge: 600,
  });
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  url.searchParams.set("redirect_uri", `${appOrigin(request)}/api/github/callback`);
  url.searchParams.set("state", state);
  redirect(url.toString());
}
