import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { queueForSheet } from "@/lib/connections";
import { closesOf, endedBy, reposOf, statusNow, validateAnswers } from "@/lib/form";
import { findReferral, getFormBySlug } from "@/lib/forms";
import { checkStars, githubSignInEnabled, overall, provenGithubLogin, starsMessage } from "@/lib/github";
import { allow, clientIp, fail, readJson } from "@/lib/http";
import { tellAboutResponse } from "@/lib/response-emails";
import { keepUploads, missingUploads } from "@/lib/uploads";

const body = z.object({ answers: z.record(z.string(), z.unknown()), website: z.string().optional(), ref: z.string().max(60).optional(), githubProof: z.string().max(300).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const form = await getFormBySlug((await params).slug);
  if (!form || form.status === "draft") return fail(404, "This form doesn't exist.");
  const full = () => fail(410, "This form is full and no longer takes responses.");
  if (statusNow(form) === "closed") return endedBy(form) === "limit" ? full() : fail(410, "This form has closed and no longer takes responses.");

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
  const repos = starField ? reposOf(starField) : [];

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

  // An upload answer names a picture or file this person added to this question a moment ago. A file's name is stored with the answer.
  for (const id of await missingUploads(form.id, stored)) errors[id] ??= form.doc.fields.find((f) => f.id === id)?.original ? "Add the file again." : "Add the picture again.";

  if (Object.keys(errors).length) return fail(422, "Check the highlighted questions.", { fields: errors });

  const db = await getDb();
  const alreadySubmitted = () =>
    fail(409, "Check the highlighted questions.", {
      fields: { [star!.id]: `${star!.value} has already submitted this form.` },
    });

  let dedupeKey: string | null = null;
  if (star?.value && repos.length) {
    const username = star.value as string;
    const t = schema.submissions;
    const [existing] = await db
      .select({ id: t.id })
      .from(t)
      .where(and(eq(t.formId, form.id), eq(t.dedupeKey, username.toLowerCase())));
    if (existing) return alreadySubmitted();
    const results = await checkStars(username, repos);
    if (overall(results) !== "starred") {
      return fail(overall(results) === "unavailable" ? 503 : 422, "Check the highlighted questions.", {
        fields: { [star.id]: starsMessage(results, username, repos) },
      });
    }
    dedupeKey = username.toLowerCase();
  }

  // The unique index settles two submissions that arrive together.
  const save = (on: Pick<typeof db, "insert">) =>
    on.insert(schema.submissions).values({ formId: form.id, answers: stored, dedupeKey, referralId: referral?.id }).onConflictDoNothing().returning({ id: schema.submissions.id });
  // With a limit, they take turns: each holds the form's row while it counts and saves, so the last place goes to one of them.
  const { after: most } = closesOf(form.doc);
  const saved = most
    ? await db.transaction(async (tx) => {
        const { forms } = schema;
        const [now] = await tx.select({ responses: forms.responses }).from(forms).where(eq(forms.id, form.id)).for("update");
        return !now || now.responses >= most ? null : save(tx);
      })
    : await save(db);
  if (!saved) return full();
  if (!saved.length) return alreadySubmitted();
  await keepUploads(form.id, saved[0].id, stored);
  await queueForSheet(form.id, saved[0].id);
  await tellAboutResponse(form, { id: saved[0].id, answers: stored });
  return Response.json({ ok: true });
}
