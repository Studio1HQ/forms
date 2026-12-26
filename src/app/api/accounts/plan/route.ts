import { z } from "zod";
import { isTeam } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { findAccount, setPlan } from "@/lib/billing";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { PERIODS, PLANS } from "@/lib/plans";

const body = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  plan: z.enum(PLANS.map((plan) => plan.id)),
  period: z.enum(PERIODS).default("monthly"),
  note: z.string().trim().max(300).default(""),
});

/** Studio1 gives an account a plan, after a payment or to end one. A payment provider's webhook will call setPlan the same way. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  if (!isTeam(user)) return fail(404, "This page doesn't exist.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Enter the email of an account, and choose a plan.");
  if (!(await allow("set-plan", user.id, 100, 3600))) return fail(429, "Too many changes. Try again in an hour.");
  const { email, plan, period, note } = parsed.data;
  const account = await findAccount(email);
  if (!account) return fail(404, "No account has this email.");
  const result = await setPlan({ userId: account.id, plan, period, note, source: "team", byUserId: user.id });
  if ("problem" in result) return fail(422, result.problem);
  return Response.json(await findAccount(email));
}
