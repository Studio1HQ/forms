import { ChevronLeft, ChevronRight, Download, Table2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { BlastSection } from "@/components/blast-section";
import styles from "@/components/charts.module.css";
import { FormBar } from "@/components/form-bar";
import { Linked } from "@/components/linked";
import { QuestionPicker } from "@/components/question-picker";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { QuestionCard, ResponseSummary } from "@/components/response-summary";
import { getDb, schema } from "@/db";
import { isDrawn } from "@/lib/file-kind";
import { displayAnswer, isQuestion, statusNow, type StoredAnswer } from "@/lib/form";
import { isUuid } from "@/lib/forms";
import { openForm } from "@/lib/open-form";
import { answering, countResponses, listResponses, openResponse, PAGE } from "@/lib/response-rows";
import { answerColumns, personOf, PICTURE_GONE, pictureOf } from "@/lib/responses";
import { summarize } from "@/lib/summary";

export const metadata: Metadata = { title: "Responses" };

const VIEWS = { summary: "Summary", question: "Question", individual: "Individual" } as const;
type View = keyof typeof VIEWS | "table";

const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const number = new Intl.NumberFormat("en");

/** An arrow to the next or previous thing, or a faded one at the end. */
function Step({ href, label, back = false }: { href?: string; label: string; back?: boolean }) {
  const icon = back ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />;
  return href ? (
    <Link href={href} scroll={false} aria-label={label} title={label} className={styles.step}>
      {icon}
    </Link>
  ) : (
    <span className={styles.step} aria-hidden="true">
      {icon}
    </span>
  );
}

/** One answer as the people of a form read it. A picture is a link, and in "large" the picture itself, until it is deleted. A file is a link that saves it. */
function Answer({ formId, answer, sentAt, large = false }: { formId: string; answer?: StoredAnswer; sentAt: Date; large?: boolean }) {
  const picture = pictureOf(answer, sentAt);
  if (!picture) return <Linked text={displayAnswer(answer?.value)} />;
  if (picture.gone) return <span className="text-dim">{PICTURE_GONE}</span>;
  const href = `/api/forms/${formId}/uploads/${picture.id}`;
  if (picture.file) {
    return (
      <>
        {large && isDrawn(picture.file) && (
          // eslint-disable-next-line @next/next/no-img-element -- as it was sent, and only for people who are logged in
          <img src={href} alt="" loading="lazy" className="mb-2 block max-h-80 max-w-full rounded border border-hair" />
        )}
        <a href={href} download className="text-link wrap-anywhere">
          {picture.file}
        </a>
        {large && <span className="mt-2 block text-sm text-dim">The original file. Press its name to download it.</span>}
      </>
    );
  }
  if (!large) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">
        View picture
      </a>
    );
  }
  return (
    <>
      <a href={href} target="_blank" rel="noopener noreferrer" className="block w-fit">
        {/* eslint-disable-next-line @next/next/no-img-element -- resized before it was uploaded, and only for people who are logged in */}
        <img src={href} alt={`Picture for ${answer?.label}`} loading="lazy" className="max-h-80 max-w-full rounded border border-hair" />
      </a>
      <span className="mt-2 block text-sm text-dim">Kept until {day.format(picture.ends)}. Open it to download it.</span>
    </>
  );
}

export default async function Responses({ params, searchParams }: PageProps<"/forms/[id]/responses">) {
  const { user, form, canEdit } = await openForm((await params).id);
  const { submissions: t, referrals } = schema;
  const query = await searchParams;
  const one = (key: string) => (typeof query[key] === "string" ? query[key] : "");
  const from = one("from");
  const view: View = one("view") in VIEWS || one("view") === "table" ? (one("view") as View) : "summary";
  const page = Math.max(1, Math.min(100_000, Math.floor(Number(one("page"))) || 1));

  const referralId = isUuid(from) ? from : null;
  const source = referralId ? eq(t.referralId, referralId) : from === "direct" ? isNull(t.referralId) : undefined;
  const match = and(eq(t.formId, form.id), source);
  const link = (next: View, extra: Record<string, string> = {}) => {
    const search = new URLSearchParams({ ...(source && { from }), ...(next !== "summary" && { view: next }), ...extra });
    return `/forms/${form.id}/responses${search.size ? `?${search}` : ""}`;
  };

  const questions = form.doc.fields.filter((f) => isQuestion(f.type));
  const chosen = Math.max(0, questions.findIndex((f) => f.id === one("q")));
  const question = view === "question" ? questions[chosen] : undefined;
  const asked = question && and(match, answering(question.id));

  const [total, referral, summary, rows, answers, single] = await Promise.all([
    countResponses(match),
    referralId
      ? getDb().then((db) => db.select({ name: referrals.name }).from(referrals).where(and(eq(referrals.id, referralId), eq(referrals.formId, form.id))))
      : [],
    view === "summary" ? summarize(form.id, form.doc, source ?? sql`true`) : question ? summarize(form.id, { ...form.doc, fields: [question] }, source ?? sql`true`) : null,
    view === "individual" ? [] : listResponses(asked ?? match, view === "summary" ? 1 : page),
    asked ? countResponses(asked) : 0,
    view === "individual" ? openResponse(match, one("r")) : null,
  ]);
  const filter = referral[0]?.name ?? (from === "direct" ? "no code" : null);
  const person = (row: (typeof rows)[number]) => ({ id: row.id, ...personOf(row.answers), when: when.format(row.createdAt), href: link("individual", { r: row.id }) });

  const paged = question ? answers : total;
  const pages = Math.ceil(paged / PAGE);
  const goTo = (n: number) => link(view, { ...(question && { q: question.id }), ...(n > 1 && { page: String(n) }) });
  const pager = pages > 1 && (
    <nav aria-label="Pages" className={styles.steps}>
      <Step back label="Newer" href={page > 1 ? goTo(page - 1) : undefined} />
      <span>
        {number.format((page - 1) * PAGE + 1)}–{number.format(Math.min(page * PAGE, paged))} of {number.format(paged)}
      </span>
      <Step label="Older" href={page < pages ? goTo(page + 1) : undefined} />
    </nav>
  );

  return (
    <>
      <RefreshOnReturn />
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={statusNow(form)} tab="responses" canEdit={canEdit} />
      <div className={styles.page} data-wide={view === "table" || undefined}>
        <header className={styles.head}>
          <div className={styles.top}>
            <div>
              <h1 className="display">
                {number.format(total)} {total === 1 ? "response" : "responses"}
              </h1>
              {filter && (
                <p className="mt-2 text-sm text-dim">
                  From {filter}.{" "}
                  <Link href={`/forms/${form.id}/responses${view === "summary" ? "" : `?view=${view}`}`} className="text-link text-ink">
                    Show all
                  </Link>
                </p>
              )}
            </div>
            {total > 0 && (
              <div className={styles.tools}>
                <Link href={link("table")} aria-current={view === "table" ? "page" : undefined} className={`pill ${view === "table" ? "pill-solid" : ""}`}>
                  <Table2 size={18} aria-hidden="true" />
                  View as table
                </Link>
                <a href={`/api/forms/${form.id}/export`} className="pill" download>
                  <Download size={18} aria-hidden="true" />
                  {filter ? "Download all as CSV" : "Download CSV"}
                </a>
              </div>
            )}
          </div>
          {total > 0 && (
            <nav aria-label="Responses" className={styles.tabs}>
              {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((v) => (
                <Link key={v} href={link(v)} aria-current={view === v ? "page" : undefined}>
                  {VIEWS[v]}
                </Link>
              ))}
            </nav>
          )}
        </header>

        {total === 0 ? (
          <p className="mb-4 px-1">
            {filter ? "Registrations from this source appear here." : form.status === "draft" ? "This form isn't published yet." : "No one has responded yet."}
          </p>
        ) : view === "summary" && summary ? (
          <ResponseSummary
            summary={summary}
            people={rows.map(person)}
            showSources={!source && summary.sources.some((s) => s.label !== "Direct")}
            table={link("table")}
            question={(q) => link("question", { q })}
          />
        ) : view === "question" ? (
          question && (
            <div className={styles.root}>
              <nav aria-label="Questions" className={styles.steps}>
                <QuestionPicker value={link("question", { q: question.id })} options={questions.map((q) => ({ href: link("question", { q: q.id }), label: q.label || "Untitled question" }))} />
                <Step back label="Previous question" href={chosen > 0 ? link("question", { q: questions[chosen - 1].id }) : undefined} />
                <span>
                  {chosen + 1} of {questions.length}
                </span>
                <Step label="Next question" href={chosen < questions.length - 1 ? link("question", { q: questions[chosen + 1].id }) : undefined} />
              </nav>
              {summary?.questions.map((q) => (
                <QuestionCard key={q.id} question={q} />
              ))}
              {rows.length > 0 && (
                <section className={styles.card}>
                  <h2>Answers</h2>
                  <ul className={styles.given}>
                    {rows.map((row) => {
                      const { name, email, href } = person(row);
                      return (
                        <li key={row.id}>
                          <Link href={href}>{name || email || "No name given"}</Link>
                          <p>
                            <Answer formId={form.id} answer={row.answers.find((a) => a.id === question.id)} sentAt={row.createdAt} />
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                  {pager}
                </section>
              )}
            </div>
          )
        ) : view === "individual" ? (
          single && <Individual {...single} formId={form.id} total={total} href={(r) => link("individual", { r })} />
        ) : (
          <>
            <ResponseTable form={form.doc} formId={form.id} rows={rows} href={(r) => link("individual", { r })} />
            {pager}
          </>
        )}
        {canEdit && view === "summary" && <BlastSection form={form} user={user} />}
      </div>
    </>
  );
}

function Individual({ row, place, total, newer, older, href, formId }: NonNullable<Awaited<ReturnType<typeof openResponse>>> & { formId: string; total: number; href: (id: string) => string }) {
  const { name, email } = personOf(row.answers);
  return (
    <div className={styles.root}>
      <nav aria-label="Individual responses" className={styles.steps}>
        <Step back label="Newer response" href={newer && href(newer)} />
        <span>
          {number.format(place)} of {number.format(total)}
        </span>
        <Step label="Older response" href={older && href(older)} />
      </nav>
      <section className={styles.card}>
        <h2 className={styles.who}>{name || email || "No name given"}</h2>
        <p className={styles.note}>
          {name && email && `${email} · `}
          {when.format(row.createdAt)} UTC
          {row.community && ` · From ${row.community}`}
        </p>
        <dl className={styles.single}>
          {row.answers.map((a) => (
            <div key={a.id}>
              <dt>{a.label}</dt>
              <dd>{displayAnswer(a.value) ? <Answer formId={formId} answer={a} sentAt={row.createdAt} large /> : <span className="text-dim">No answer</span>}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

function ResponseTable({ form, formId, rows, href }: { form: Parameters<typeof answerColumns>[0]; formId: string; rows: Awaited<ReturnType<typeof listResponses>>; href: (id: string) => string }) {
  const columns = answerColumns(form, rows);
  return (
    <div className="overflow-x-auto rounded-[1.25rem] border border-hair px-5" tabIndex={0} role="region" aria-label="Responses">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-hair text-dim">
            {["Submitted (UTC)", "Came from"].map((name) => (
              <th key={name} scope="col" className="py-3 pr-6 font-normal whitespace-nowrap">
                {name}
              </th>
            ))}
            {columns.map((c) => (
              <th key={c.id} scope="col" className="max-w-xs min-w-32 py-3 pr-6 font-normal">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-hair align-top last:border-0">
              <td className="py-3 pr-6 whitespace-nowrap tabular-nums">
                <Link href={href(row.id)} className="text-link">
                  {when.format(row.createdAt)}
                </Link>
              </td>
              <td className="max-w-48 py-3 pr-6 break-words">{row.community ?? "Direct"}</td>
              {columns.map((c) => (
                <td key={c.id} className="max-w-xs py-3 pr-6 break-words whitespace-pre-line">
                  <Answer formId={formId} answer={row.answers.find((a) => a.id === c.id)} sentAt={row.createdAt} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
