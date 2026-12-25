import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { count, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { cleanCode, isReferralCode, normalizeDoc, publishProblems, type FormDoc } from "./form";
import { findRepo } from "./github";

type Form = typeof schema.forms.$inferSelect;
type Status = Form["status"];

export async function createForm(ownerId: string, doc: FormDoc, suggestions: string[] = []): Promise<Form> {
  const db = await getDb();
  const [form] = await db
    .insert(schema.forms)
    .values({ ownerId, slug: randomBytes(8).toString("base64url"), doc, suggestions })
    .returning();
  return form;
}

/** Star checks compare names, so store the repository under its current one. */
async function resolveRepos(doc: FormDoc): Promise<{ doc: FormDoc; problem?: string }> {
  const fields = [];
  for (const field of doc.fields) {
    if (field.type !== "github_star" || !field.repo) {
      fields.push(field);
      continue;
    }
    const found = await findRepo(field.repo);
    if (found.status !== "ok") {
      return {
        doc,
        problem:
          found.status === "missing"
            ? `${field.repo} isn't a public GitHub repository.`
            : `GitHub isn't answering, so ${field.repo} couldn't be checked. Try again in a few minutes.`,
      };
    }
    fields.push({ ...field, repo: found.name });
  }
  return { doc: { ...doc, fields } };
}

/** Saves edits and status changes. A live form is only saved if it can still be answered. */
export async function saveForm(
  form: Form,
  change: { doc?: FormDoc; status?: Status },
): Promise<{ doc: FormDoc; status: Status } | { problem: string }> {
  let doc = change.doc ? normalizeDoc(change.doc) : form.doc;
  const status = change.status ?? form.status;

  if (status === "live") {
    const problems = publishProblems(doc);
    if (problems.length) return { problem: problems.join(" ") };
    const repos = (d: FormDoc) => d.fields.map((f) => f.repo).join();
    if (form.status !== "live" || repos(doc) !== repos(form.doc)) {
      const resolved = await resolveRepos(doc);
      if (resolved.problem) return { problem: resolved.problem };
      doc = resolved.doc;
    }
  }

  const db = await getDb();
  await db.update(schema.forms).set({ doc, status, updatedAt: new Date() }).where(eq(schema.forms.id, form.id));
  return { doc, status };
}

// No 0/O or 1/I/L, which are easy to misread.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateCode(name: string) {
  const word = name.normalize("NFKD").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const suffix = Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return word ? `${word}-${suffix}` : `REF-${suffix}`;
}

/** Creates a community's code, or generates one when "wanted" is empty. */
export async function createReferral(formId: string, name: string, wanted: string) {
  const code = cleanCode(wanted) || generateCode(name);
  if (!isReferralCode(code)) return { problem: "Use 3 to 24 letters, numbers and hyphens." };
  const db = await getDb();
  const t = schema.referrals;
  const [{ total }] = await db.select({ total: count() }).from(t).where(eq(t.formId, formId));
  if (total >= 500) return { problem: "A form can have up to 500 referral codes." };
  const [row] = await db.insert(t).values({ formId, name, code }).onConflictDoNothing().returning();
  return row ? { referral: row } : { problem: `${code} is already used on this form.` };
}
