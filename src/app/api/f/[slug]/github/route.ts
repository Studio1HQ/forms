import { z } from "zod";
import { parseGithubUser } from "@/lib/form";
import { getFormBySlug } from "@/lib/forms";
import { checkStar, githubSignInEnabled, provenGithubLogin, starMessage } from "@/lib/github";
import { allow, clientIp, fail, readJson } from "@/lib/http";

const body = z.object({
  /** A username or a link to a profile. */
  username: z.string().trim().max(200),
  proof: z.string().max(300).optional(),
  /** Set when this person was just told "not starred": only their newest stars are read. */
  again: z.boolean().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  const field = form?.doc.fields.find((f) => f.type === "github_star");
  if (!form || form.status !== "live" || !field?.repo) return fail(404, "This form isn't taking responses.");

  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Enter a GitHub username.");
  // A typed username is enough: its stars are public. Only a question that asks for it makes people sign in.
  const proven = field.signIn && githubSignInEnabled();
  const username = proven ? await provenGithubLogin(parsed.data.proof) : parseGithubUser(parsed.data.username);
  if (!username) return proven ? fail(401, "Continue with GitHub first.") : fail(400, "Enter a GitHub username or a link to a GitHub profile.");
  if (!(await allow("star", clientIp(request), 200, 600))) return fail(429, "Too many checks. Wait a few minutes, then try again.");

  const result = await checkStar(username, field.repo, parsed.data.again);
  return Response.json({ result, message: starMessage(result, username, field.repo) });
}
