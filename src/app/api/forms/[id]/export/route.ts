import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { displayAnswer } from "@/lib/form";
import { getReadableForm } from "@/lib/forms";
import { fail } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";
import { answerColumns, PICTURE_GONE, pictureOf } from "@/lib/responses";

/** Quotes a cell, and stops spreadsheets from running answers that look like formulas. */
function cell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) && !/^[+-]?[\d\s().-]+$/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return fail(401, "Log in to export responses.");
  const found = await getReadableForm((await params).id, user.id);
  if (!found) return fail(404, "This form doesn't exist.");
  const { form } = found;

  const db = await getDb();
  const rows = await db
    .select({ answers: schema.submissions.answers, createdAt: schema.submissions.createdAt, community: schema.referrals.name })
    .from(schema.submissions)
    .leftJoin(schema.referrals, eq(schema.referrals.id, schema.submissions.referralId))
    .where(eq(schema.submissions.formId, form.id))
    .orderBy(desc(schema.submissions.createdAt));
  const columns = answerColumns(form.doc, rows);
  const origin = await siteOrigin();
  // A picture or file is the link that people of this form open it with, while it is kept.
  const text = (row: (typeof rows)[number], id: string) => {
    const answer = row.answers.find((a) => a.id === id);
    const picture = pictureOf(answer, row.createdAt);
    return picture ? (picture.gone ? PICTURE_GONE : `${origin}/api/forms/${form.id}/uploads/${picture.id}`) : displayAnswer(answer?.value);
  };
  const lines = [
    ["Submitted at", "Came from", ...columns.map((c) => c.label)],
    ...rows.map((row) => [
      row.createdAt.toISOString(),
      row.community ?? "Direct",
      ...columns.map((c) => text(row, c.id)),
    ]),
  ].map((line) => line.map(cell).join(","));

  const name = form.doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "form";
  // The byte order mark makes Excel read the file as UTF-8.
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}-responses.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
