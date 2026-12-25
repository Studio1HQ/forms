import { z } from "zod";
import { allow, clientIp, fail, isSameOrigin, readJson } from "@/lib/http";
import { PROVIDERS, isReady, startSignIn } from "@/lib/social-login";

const body = z.object({ provider: z.enum(PROVIDERS), next: z.literal("mcp").optional() });

/** Returns the address of the Google or GitHub sign-in page. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "This way to sign in isn't available.");
  const { provider, next } = parsed.data;
  if (!isReady(provider)) {
    return fail(503, `${provider === "google" ? "Google" : "GitHub"} sign-in isn't set up yet. Use another way to log in.`);
  }
  if (!(await allow("social", clientIp(request), 60, 900))) return fail(429, "Too many attempts. Try again in 15 minutes.");
  return Response.json({ url: await startSignIn(provider, request, next) });
}
