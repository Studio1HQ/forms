import { z } from "zod";
import { parseGithubUser, reposOf } from "@/lib/form";
import { getFormBySlug } from "@/lib/forms";
import { checkStars, githubSignInEnabled, overall, provenGithubLogin, starsMessage, type StarResult } from "@/lib/github";
import { allow, clientIp, fail, readJson } from "@/lib/http";

const body = z.object({
  /** A username or a link to a profile. */
  username: z.string().trim().max(200),
  proof: z.string().max(300).optional(),
  /** Set when this person was just told "not starred": only their newest stars are read. */
  again: z.boolean().optional(),
  /**
   * With "again": the repositories an earlier answer said were starred, which aren't read again.
   * Only what this person is shown depends on it. Submitting checks every repository.
   */
  starred: z.array(z.string().max(200)).max(10).optional(),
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

  const repos = reposOf(field);
  const { again, starred = [] } = parsed.data;
  const known = new Set(again ? starred.map((repo) => repo.toLowerCase()) : []);
  const unknown = repos.filter((repo) => !known.has(repo.toLowerCase()));
  const found = await checkStars(username, unknown, again);
  const results = repos.map((repo): StarResult => (known.has(repo.toLowerCase()) ? "starred" : found[unknown.indexOf(repo)]));
  return Response.json({ result: overall(results), message: starsMessage(results, username, repos), repos: repos.map((repo, i) => ({ repo, result: results[i] })) });
}
