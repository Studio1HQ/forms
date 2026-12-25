import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { BlastSoon } from "@/components/blast-soon";
import { DashboardFrame } from "@/components/dashboard-frame";
import { FormBar } from "@/components/form-bar";
import { ResponseSummary } from "@/components/response-summary";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { displayAnswer } from "@/lib/form";
import { getReadableForm, isUuid } from "@/lib/forms";
import { answerColumns } from "@/lib/responses";
import { summarize } from "@/lib/summary";

export const metadata: Metadata = { title: "Responses" };

const SHOWN = 200;
const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default async function Responses({ params, searchParams }: PageProps<"/forms/[id]/responses">) {
  const user = await requireUser();
  const found = await getReadableForm((await params).id, user.id);
  if (!found) notFound();
  const { form, owner } = found;

  const db = await getDb();
  const { submissions: t, referrals } = schema;
  const { from, view } = await searchParams;
  const table = view === "table";
  const referralId = typeof from === "string" && isUuid(from) ? from : null;
  const source = referralId ? eq(t.referralId, referralId) : from === "direct" ? isNull(t.referralId) : undefined;
  const match = and(eq(t.formId, form.id), source);
  const [[{ total }], summary, rows, [referral]] = await Promise.all([
    db.select({ total: count() }).from(t).where(match),
    table ? null : summarize(form.id, form.doc, source ?? sql`true`),
    !table ? [] : db
      .select({ id: t.id, answers: t.answers, createdAt: t.createdAt, community: referrals.name })
      .from(t)
      .leftJoin(referrals, eq(referrals.id, t.referralId))
      .where(match)
      .orderBy(desc(t.createdAt))
      .limit(SHOWN),
    referralId
      ? db.select({ name: referrals.name }).from(referrals).where(and(eq(referrals.id, referralId), eq(referrals.formId, form.id)))
      : [],
  ]);
  const filter = referral?.name ?? (from === "direct" ? "no code" : null);
  const columns = answerColumns(form.doc, rows);
  const link = (next: "summary" | "table") => {
    const query = new URLSearchParams({ ...(source && { from: String(from) }), ...(next === "table" && { view: next }) });
    return `/forms/${form.id}/responses${query.size ? `?${query}` : ""}`;
  };

  return (
    <DashboardFrame user={user} flush>
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={form.status} tab="responses" owner={owner} />
      <div className="w-full flex-1 px-5 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="display text-3xl">Responses</h1>
            <p className="mt-4 text-dim">
              {total} {total === 1 ? "response" : "responses"}
              {filter && ` from ${filter}`}
              {table && total > SHOWN && `. Showing the latest ${SHOWN}; the CSV has all of them`}
              {filter && (
                <>
                  {". "}
                  <Link href={`/forms/${form.id}/responses${table ? "?view=table" : ""}`} className="text-link text-ink">
                    Show all
                  </Link>
                </>
              )}
            </p>
          </div>
          {total > 0 && (
            <div className="flex flex-wrap gap-2">
              {(["summary", "table"] as const).map((v) => (
                <Link key={v} href={link(v)} aria-current={table === (v === "table") ? "page" : undefined} className={`pill ${table === (v === "table") ? "pill-solid" : ""}`}>
                  {v === "table" ? "Table" : "Summary"}
                </Link>
              ))}
              <a href={`/api/forms/${form.id}/export`} className="pill" download>
                {filter ? "Export all as CSV" : "Export CSV"}
              </a>
            </div>
          )}
        </div>
        {owner && <BlastSoon />}
        {total === 0 ? (
          <p>
            {filter
              ? "Registrations from this source appear here."
              : form.status === "live"
              ? "No one has responded yet."
              : "This form isn't published yet."}
          </p>
        ) : summary ? (
          <ResponseSummary summary={summary} showSources={!source && summary.sources.some((s) => s.label !== "Direct")} />
        ) : (
          <div className="overflow-x-auto border-t border-hair" tabIndex={0} role="region" aria-label="Responses">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-hair text-dim">
                  <th scope="col" className="py-3 pr-6 font-normal whitespace-nowrap">
                    Submitted (UTC)
                  </th>
                  <th scope="col" className="py-3 pr-6 font-normal whitespace-nowrap">
                    Came from
                  </th>
                  {columns.map((c) => (
                    <th key={c.id} scope="col" className="max-w-xs min-w-32 py-3 pr-6 font-normal">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-hair align-top">
                    <td className="py-3 pr-6 whitespace-nowrap text-dim tabular-nums">{when.format(row.createdAt)}</td>
                    <td className="max-w-48 py-3 pr-6 break-words">{row.community ?? "Direct"}</td>
                    {columns.map((c) => (
                      <td key={c.id} className="max-w-xs py-3 pr-6 break-words whitespace-pre-line">
                        {displayAnswer(row.answers.find((a) => a.id === c.id)?.value)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardFrame>
  );
}
