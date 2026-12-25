import { z } from "zod";
import { isGithubUsername } from "@/lib/form";
import { getFormBySlug } from "@/lib/forms";
import { checkStar, githubSignInEnabled, provenGithubLogin, starMessage } from "@/lib/github";
import { allow, clientIp, fail, readJson } from "@/lib/http";

const body = z.object({ username: z.string().trim().max(60), proof: z.string().max(300).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  const field = form?.doc.fields.find((f) => f.type === "github_star");
  if (!form || form.status !== "live" || !field?.repo) return fail(404, "This form isn't taking responses.");

  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Enter a GitHub username.");
  // A typed username is enough: its stars are public. Only a question that asks for it makes people sign in.
  const username = field.signIn && githubSignInEnabled() ? await provenGithubLogin(parsed.data.proof) : parsed.data.username.replace(/^@/, "");
  if (!username) return fail(401, "Continue with GitHub first.");
  if (!isGithubUsername(username)) return fail(400, "Enter a GitHub username, without the @.");
  if (!(await allow("star", clientIp(request), 200, 600))) return fail(429, "Too many checks. Wait a few minutes, then try again.");

  const result = await checkStar(username, field.repo);
  return Response.json({ result, message: starMessage(result, username, field.repo) });
}
