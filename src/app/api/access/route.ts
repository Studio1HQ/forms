import { z } from "zod";
import { getDb, schema } from "@/db";
import { COMPANY_SIZES, FOCUS_AREAS } from "@/lib/access-options";
import { allow, clientIp, fail, isSameOrigin, readJson } from "@/lib/http";

const body = z.object({
  firstName: z.string().trim().min(1, "Required").max(60),
  lastName: z.string().trim().min(1, "Required").max(60),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Enter an email address like name@example.com.")),
  focus: z.enum(FOCUS_AREAS, "Required"),
  companySize: z.enum(COMPANY_SIZES, "Required"),
  company: z.string().trim().min(1, "Required").max(200),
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
  await (await getDb()).insert(schema.accessRequests).values({ ...rest, name: `${firstName} ${lastName}` }).onConflictDoNothing();
  return Response.json({ ok: true });
}
