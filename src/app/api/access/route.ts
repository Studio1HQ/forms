import { z } from "zod";
import { getDb, schema } from "@/db";
import { BAD_EMAIL, COMPANY_SIZES, EMPTY, FOCUS_AREAS } from "@/lib/access-options";
import { emailLater } from "@/lib/email";
import { accessAsked, accessReceived } from "@/lib/email-templates";
import { allow, clientIp, fail, isSameOrigin, readJson } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";
import { CONTACT } from "@/lib/site";

const body = z.object({
  firstName: z.string().trim().min(1, EMPTY).max(60),
  lastName: z.string().trim().min(1, EMPTY).max(60),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email(BAD_EMAIL)),
  focus: z.enum(FOCUS_AREAS, EMPTY),
  companySize: z.enum(COMPANY_SIZES, EMPTY),
  company: z.string().trim().min(1, EMPTY).max(200),
  jobTitle: z.string().trim().max(200).default(""),
  purpose: z.string().trim().max(1000).default(""),
});

/** Someone outside Studio1 asks for an account. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(400, "Check the highlighted fields.", {
      fields: Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])),
    });
  }
  if (!(await allow("access", clientIp(request), 10, 3600))) return fail(429, "Too many requests. Try again in an hour.");
  const { firstName, lastName, ...rest } = parsed.data;
  // Asking twice looks the same as asking once, so nobody can test which emails have asked.
  const name = `${firstName} ${lastName}`;
  const added = await (await getDb()).insert(schema.accessRequests).values({ ...rest, name }).onConflictDoNothing().returning({ id: schema.accessRequests.id });
  if (added.length) {
    const { email, company, companySize, focus, jobTitle, purpose } = rest;
    emailLater(email, accessReceived());
    emailLater(CONTACT, accessAsked({ facts: [["Name", name], ["Email", email], ["Company", company], ["Size", `${companySize} people`], ["Focus", focus], ["Job title", jobTitle]], purpose, url: `${await siteOrigin()}/settings/requests` }), { replyTo: email });
  }
  return Response.json({ ok: true });
}
