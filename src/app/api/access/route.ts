import { z } from "zod";
import { getDb, schema } from "@/db";
import { allow, clientIp, fail, isSameOrigin, readJson } from "@/lib/http";

const body = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Enter an email address like name@example.com.")),
  company: z.string().trim().max(200).default(""),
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
  // Asking twice looks the same as asking once, so nobody can test which emails have asked.
  await (await getDb()).insert(schema.accessRequests).values(parsed.data).onConflictDoNothing();
  return Response.json({ ok: true });
}
