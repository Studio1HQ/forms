import { ChevronLeft, ChevronRight, Download, Table2, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Answer } from "@/components/answer";
import { BlastSection } from "@/components/blast-section";
import { CopyButton } from "@/components/copy-button";
import { DeleteResponse } from "@/components/delete-response";
import styles from "@/components/charts.module.css";
import { FormBar } from "@/components/form-bar";
import { Going } from "@/components/going";
import { LocalTime } from "@/components/local-time";
import { NotifyOffer } from "@/components/notify-offer";
import { QuestionPicker } from "@/components/question-picker";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { ResponseGrid } from "@/components/response-grid";
import { QuestionCard, Repeat, ResponseSummary } from "@/components/response-summary";
import { getDb, schema } from "@/db";
import { offersEmail } from "@/lib/email";
import { displayAnswer, emailsOf, isQuestion, statusNow, type StoredAnswer } from "@/lib/form";
import { isUuid } from "@/lib/forms";
import { plainText } from "@/lib/links";
import { openForm } from "@/lib/open-form";
import { answering, countResponses, listResponses, openResponse, PAGE, repeatSenders } from "@/lib/response-rows";
import { personOf, tableColumns } from "@/lib/responses";
import { summarize } from "@/lib/summary";

export const metadata: Metadata = { title: "Responses" };

const VIEWS = { summary: "Summary", question: "Question", individual: "Individual" } as const;
type View = keyof typeof VIEWS | "table";

const number = new Intl.NumberFormat("en");

/** An arrow to the next or previous thing, or a faded one at the end. */
function Step({ href, label, back = false }: { href?: string; label: string; back?: boolean }) {
  const icon = back ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />;
  return href ? (
    <Link href={href} scroll={false} aria-label={label} title={label} className={styles.step}>
      {icon}
      <Going />
    </Link>
  ) : (
    <span className={styles.step} aria-hidden="true">
      {icon}
    </span>
  );
}

export default async function Responses({ params, searchParams }: PageProps<"/forms/[id]/responses">) {
  const { user, form, own, canEdit } = await openForm((await params).id);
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
  const emailOf = (row: { answers: StoredAnswer[] }) => personOf(row.answers).email;
  const senders = await repeatSenders(form.id, single ? [emailOf(single.row)] : rows.map(emailOf));
  const sentBy = (row: { answers: StoredAnswer[] }) => senders.get(emailOf(row).toLowerCase());
  const filter = referral[0]?.name ?? (from === "direct" ? "no code" : null);
  const person = (row: (typeof rows)[number]) => ({ id: row.id, ...personOf(row.answers), at: row.createdAt.toISOString(), sent: sentBy(row), href: link("individual", { r: row.id }) });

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
                <Link href={link(view === "table" ? "summary" : "table")} className="pill">
                  {view === "table" ? <X size={18} aria-hidden="true" /> : <Table2 size={18} aria-hidden="true" />}
                  {view === "table" ? "Close table" : "View as table"}
                  <Going />
                </Link>
                <a href={`/api/forms/${form.id}/export`} className="pill" download>
                  <Download size={18} aria-hidden="true" />
                  {filter ? "Download all as CSV" : "Download CSV"}
                </a>
              </div>
            )}
          </div>
          {total > 0 && view !== "table" && (
            <nav aria-label="Responses" className={styles.tabs}>
              {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((v) => (
                <Link key={v} href={link(v)} aria-current={view === v ? "page" : undefined}>
                  {VIEWS[v]}
                  <Going />
                </Link>
              ))}
            </nav>
          )}
        </header>

        {total === 0 ? (
          <div className="mb-4 space-y-4 px-1">
            <p>{filter ? "Registrations from this source appear here." : form.status === "draft" ? "This form isn't published yet." : "No one has responded yet."}</p>
            {!filter && statusNow(form) === "live" && <CopyButton path={`/f/${form.slug}`} label="Copy link" />}
          </div>
        ) : view === "summary" && summary ? (
          <>
          {own && offersEmail() && !emailsOf(form.doc).notify && <NotifyOffer formId={form.id} />}
          <ResponseSummary
            summary={summary}
            people={rows.map(person)}
            showSources={!source && summary.sources.some((s) => s.label !== "Direct")}
            table={link("table")}
            question={(q) => link("question", { q })}
          />
          </>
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
          single && (
            <Individual {...single} formId={form.id} total={total} sent={sentBy(single.row)} canDelete={canEdit} href={(r) => link("individual", { r })} after={total > 1 ? link("individual", single.older || single.newer ? { r: (single.older ?? single.newer)! } : {}) : link("summary")} />
          )
        ) : (
          <ResponseGrid
            formId={form.id}
            columns={tableColumns(form.doc, rows).map((column) => {
              const now = questions.find(({ id }) => id === column.id);
              return { ...column, help: now && plainText(now.help), href: now && link("question", { q: now.id }) };
            })}
            rows={rows.map((row) => ({ ...person(row), from: row.community, answers: row.answers }))}
          >
            {pager}
          </ResponseGrid>
        )}
        {canEdit && view === "summary" && <BlastSection form={form} user={user} />}
      </div>
    </>
  );
}

type IndividualProps = NonNullable<Awaited<ReturnType<typeof openResponse>>> & {
  formId: string;
  total: number;
  /** How many responses came from this address, if more than one. */
  sent?: number;
  canDelete: boolean;
  href: (id: string) => string;
  /** The page to show once this response is deleted. */
  after: string;
};

function Individual({ row, place, total, newer, older, href, formId, sent, canDelete, after }: IndividualProps) {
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
        <div className="flex items-start justify-between gap-4">
          <h2 className={styles.who}>{name || email || "No name given"}</h2>
          {canDelete && <DeleteResponse formId={formId} id={row.id} from={name || email} next={after} />}
        </div>
        <p className={styles.note}>
          {name && email && `${email} · `}
          <LocalTime at={row.createdAt.toISOString()} />
          {row.community && ` · From ${row.community}`} <Repeat sent={sent} />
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
