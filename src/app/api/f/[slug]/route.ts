import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { validateAnswers } from "@/lib/form";
import { findReferral, getFormBySlug } from "@/lib/forms";
import { checkStar, githubSignInEnabled, provenGithubLogin, starMessage } from "@/lib/github";
import { allow, clientIp, fail, readJson } from "@/lib/http";
import { emailAboutResponse } from "@/lib/response-emails";

const body = z.object({ answers: z.record(z.string(), z.unknown()), website: z.string().optional(), ref: z.string().max(60).optional(), githubProof: z.string().max(300).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  if (!form || form.status === "draft") return fail(404, "This form doesn't exist.");
  if (form.status === "closed") return fail(410, "This form has closed and no longer takes responses.");

  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Your response couldn't be read. Shorten long answers and try again.");
  // Hidden from people, filled in by bots. Say it worked and store nothing.
  if (parsed.data.website) return Response.json({ ok: true });

  if (!(await allow("submit", `${form.id}|${clientIp(request)}`, 300, 3600))) {
    return fail(429, "Too many responses from this network. Try again in an hour.");
  }

  const { errors, stored } = validateAnswers(form.doc, parsed.data.answers);
  const star = stored.find((a) => a.type === "github_star");
  const starField = form.doc.fields.find((f) => f.id === star?.id);
  const repo = starField?.repo;

  if (star && starField?.signIn && githubSignInEnabled()) {
    const login = await provenGithubLogin(parsed.data.githubProof);
    if (login) {
      star.value = login;
      delete errors[star.id];
    } else if (star.value) errors[star.id] = "Continue with GitHub to confirm this is your account.";
  }

  // A code the person typed wins over the link they arrived by.
  const typedCode = stored.find((a) => a.type === "referral_code");
  const referral = await findReferral(form.id, String(typedCode?.value || parsed.data.ref || ""));
  if (typedCode?.value && !referral) {
    errors[typedCode.id] = "This code isn't valid. Check it, or leave it empty.";
  }

  if (Object.keys(errors).length) return fail(422, "Check the highlighted questions.", { fields: errors });

  const db = await getDb();
  const alreadySubmitted = () =>
    fail(409, "Check the highlighted questions.", {
      fields: { [star!.id]: `${star!.value} has already submitted this form.` },
    });

  let dedupeKey: string | null = null;
  if (star?.value && repo) {
    const username = star.value as string;
    const t = schema.submissions;
    const [existing] = await db
      .select({ id: t.id })
      .from(t)
      .where(and(eq(t.formId, form.id), eq(t.dedupeKey, username.toLowerCase())));
    if (existing) return alreadySubmitted();
    const result = await checkStar(username, repo);
    if (result !== "starred") {
      return fail(result === "unavailable" ? 503 : 422, "Check the highlighted questions.", {
        fields: { [star.id]: starMessage(result, username, repo) },
      });
    }
    dedupeKey = username.toLowerCase();
  }

  // The unique index settles two submissions that arrive together.
  const saved = await db
    .insert(schema.submissions)
    .values({ formId: form.id, answers: stored, dedupeKey, referralId: referral?.id })
    .onConflictDoNothing()
    .returning({ id: schema.submissions.id });
  if (!saved.length) return alreadySubmitted();
  await emailAboutResponse(form, stored);
  return Response.json({ ok: true });
}
