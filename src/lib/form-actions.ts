import "server-only";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { and, count, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { cleanCode, closesOf, endedBy, isReferralCode, normalizeDoc, publishProblems, reposOf, type FormDoc } from "./form";
import { findRepo } from "./github";

type Form = typeof schema.forms.$inferSelect;
type Status = Form["status"];

const newSlug = () => randomBytes(8).toString("base64url");

export async function createForm(ownerId: string, doc: FormDoc, suggestions: string[] = []): Promise<Form> {
  const db = await getDb();
  const [form] = await db.insert(schema.forms).values({ ownerId, slug: newSlug(), doc, suggestions }).returning();
  return form;
}

/** Makes a draft with the same questions, look and settings. Responses, referral codes, viewers and connections stay with the first form. */
export async function copyForm(form: Form, ownerId: string, orgId: string | null): Promise<Form> {
  const { banners, forms } = schema;
  return (await getDb()).transaction(async (tx) => {
    // The copy gets pictures of its own, or it would lose them when the first form is deleted.
    const text = JSON.stringify(form.doc);
    const ids = [...new Set(text.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi))];
    const found = ids.length ? await tx.select({ id: banners.id }).from(banners).where(inArray(banners.id, ids)) : [];
    const pictures = found.map(({ id }) => ({ from: id, to: randomUUID() }));
    const doc: FormDoc = JSON.parse(pictures.reduce((copy, { from, to }) => copy.replaceAll(from, to), text));

    const { at, ...closes } = closesOf(doc);
    const closed = endedBy({ doc, responses: 0 }) === "date";
    // The database refuses half an emoji, so a name isn't cut inside one.
    const title = `Copy of ${doc.title}`.slice(0, 200).replace(/[\uD800-\uDBFF]$/, "");
    // Beside the first form, if it is in the same list.
    const folderId = orgId === form.orgId && (orgId || ownerId === form.ownerId) ? form.folderId : null;
    const [copy] = await tx
      .insert(forms)
      .values({ ownerId, orgId, folderId, slug: newSlug(), suggestions: form.suggestions, doc: normalizeDoc({ ...doc, title, closes: closed ? closes : { at, ...closes } }) })
      .returning();
    if (pictures.length) {
      const pairs = sql.join(pictures.map(({ from, to }) => sql`(${from}::uuid, ${to}::uuid)`), sql`, `);
      await tx.execute(sql`insert into banners (id, form_id, jpeg) select pair.id, ${copy.id}::uuid, banners.jpeg from banners join (values ${pairs}) as pair (old, id) on pair.old = banners.id`);
    }
    return copy;
  });
}

/** Star checks compare names, so store every repository under its current one. */
async function resolveRepos(doc: FormDoc): Promise<{ doc: FormDoc; problem?: string }> {
  const fields = [];
  for (const field of doc.fields) {
    if (field.type !== "github_star" || !field.repo) {
      fields.push(field);
      continue;
    }
    const names = [];
    for (const repo of reposOf(field)) {
      const found = await findRepo(repo);
      if (found.status !== "ok") {
        return {
          doc,
          problem: found.status === "missing" ? `${repo} isn't a public GitHub repository.` : `GitHub isn't answering, so ${repo} couldn't be checked. Try again in a few minutes.`,
        };
      }
      names.push(found.name);
    }
    const [repo, ...repos] = names;
    fields.push({ ...field, repo, ...(repos.length && { repos }) });
  }
  return { doc: { ...doc, fields } };
}

/** Says who got in first when two people edit the same form. */
async function conflict(formId: string) {
  const { forms, users } = schema;
  const [row] = await (await getDb()).select({ name: users.name }).from(forms).leftJoin(users, eq(users.id, forms.updatedBy)).where(eq(forms.id, formId));
  return { conflict: true, problem: `${row?.name ?? "Someone else"} changed this form while you had it open, so your last edit wasn't saved. Reload to continue from their version.` };
}

/**
 * Saves edits and status changes. A live form is only saved if it can still be answered.
 * "version" is the one the person was editing. Their own newer edits, such as from another tab, don't count as a conflict.
 */
export async function saveForm(
  form: Form,
  userId: string,
  change: { doc?: FormDoc; status?: Status; version?: number },
): Promise<{ doc: FormDoc; status: Status; version: number } | { problem: string; conflict?: boolean; /** It is about when the form closes. */ closes?: boolean }> {
  let doc = change.doc ? normalizeDoc(change.doc) : form.doc;
  const status = change.status ?? form.status;
  const repos = (d: FormDoc) => d.fields.map((f) => reposOf(f).join(" ")).join();

  // Publishing a form that would close again at once is a mistake. A live one that has ended can still be edited.
  const ended = change.status === "live" ? endedBy({ doc, responses: form.responses }) : null;
  if (ended === "date") return { closes: true, problem: "The date this form closes on has passed. Change or remove it in Settings, then publish the form." };
  if (ended === "limit") return { closes: true, problem: `This form has reached its limit of ${closesOf(doc).after!.toLocaleString("en")} responses. Change or remove it in Settings, then publish the form.` };

  if (status === "live") {
    const problems = publishProblems(doc);
    if (problems.length) return { problem: problems.join(" ") };
    if (form.status !== "live" || repos(doc) !== repos(form.doc)) {
      const resolved = await resolveRepos(doc);
      if (resolved.problem) return { problem: resolved.problem };
      doc = resolved.doc;
    }
  }

  const db = await getDb();
  const t = schema.forms;
  const [saved] = await db
    .update(t)
    .set({ status, updatedAt: new Date(), ...(change.doc ? { doc, updatedBy: userId, version: sql`${t.version} + 1` } : repos(doc) !== repos(form.doc) && { doc }) })
    .where(and(eq(t.id, form.id), change.doc && or(eq(t.version, change.version ?? -1), isNull(t.updatedBy), eq(t.updatedBy, userId))))
    .returning({ version: t.version });
  return saved ? { doc, status, version: saved.version } : conflict(form.id);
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
