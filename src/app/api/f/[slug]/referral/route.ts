import { z } from "zod";
import { findReferral, getFormBySlug } from "@/lib/forms";
import { allow, clientIp, fail, readJson } from "@/lib/http";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  if (!form || form.status !== "live") return fail(404, "This form isn't taking responses.");
  const parsed = z.object({ code: z.string().max(60) }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Enter a referral code.");
  if (!(await allow("referral", clientIp(request), 200, 600))) return fail(429, "Too many checks. Wait a few minutes, then try again.");
  const referral = await findReferral(form.id, parsed.data.code);
  return Response.json({ valid: Boolean(referral), name: referral?.name ?? null });
}
