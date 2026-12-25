import { z } from "zod";
import { getDb, schema } from "@/db";
import { inviteWorks } from "@/lib/access";
import { hashPassword, startSession } from "@/lib/auth";
import { allow, clientIp, fail, isSameOrigin, readJson } from "@/lib/http";
import { OPEN_LOGIN, openLogin } from "@/lib/open-login";

const body = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter an email address like name@example.com.")),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
  invite: z.string().max(200).default(""),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const input = await readJson(request);
  if (OPEN_LOGIN) return openLogin(input);
  const parsed = body.safeParse(input);
  if (!parsed.success) {
    return fail(400, "Check the highlighted fields.", {
      fields: Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])),
    });
  }
  if (!(await allow("signup", clientIp(request), 10, 3600))) return fail(429, "Too many attempts. Try again in an hour.");

  const db = await getDb();
  const { name, email, password, invite } = parsed.data;
  if (!(await inviteWorks(email, invite))) {
    return fail(
      403,
      invite
        ? "This invitation is for another email. Use the one you were invited with."
        : "Sign-up is open to Studio1 members and invited people for now. Use your invitation link, or choose Register interest on the home page.",
    );
  }
  const [user] = await db
    .insert(schema.users)
    .values({ name, email, passwordHash: await hashPassword(password) })
    .onConflictDoNothing()
    .returning({ id: schema.users.id });
  if (!user) return fail(409, "Check the highlighted fields.", { fields: { email: "This email already has an account. Log in instead." } });
  await startSession(user.id);
  return Response.json({ ok: true });
}
