import Link from "next/link";
import { percent } from "@/lib/chart-image";
import type { Bar, Question, Summary } from "@/lib/summary";
import { CopyChart, Pie } from "./chart";
import styles from "./charts.module.css";
import { Linked } from "./linked";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const people = (n: number) => `${number.format(n)} ${n === 1 ? "response" : "responses"}`;
const SOURCES = 8;

function Bars({ bars, of }: { bars: Bar[]; of: number }) {
  const most = Math.max(1, ...bars.map((b) => b.count));
  return (
    <ul className={styles.bars}>
      {bars.map((bar) => (
        <li key={bar.label} data-tip={`${people(bar.count)}, ${percent(bar.count, of)}`}>
          <span>{bar.label}</span>
          <div className={styles.track}>
            {bar.count > 0 && <i style={{ width: `${(bar.count / most) * 100}%` }} />}
            <b>{number.format(bar.count)}</b>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Days({ days }: { days: Summary["days"] }) {
  const most = Math.max(...days.map((d) => d.count));
  // An even number, so the line halfway up is a whole number too.
  const power = 10 ** Math.floor(Math.log10(Math.max(most, 1)));
  const top = [2, 4, 6, 8, 10].map((n) => n * power).find((n) => n >= most)!;
  const name = (d: string) => day.format(new Date(d));
  const note = `Last ${days.length} days, UTC`;
  return (
    <section className={styles.card}>
      <CopyChart chart={{ title: "Responses per day", note, kind: "days", bars: days.map((d) => ({ label: name(d.day), count: d.count })), of: most }} />
      <h2>Responses per day</h2>
      <p className={styles.note}>{note}</p>
      <div className={styles.plot}>
        {[top, top / 2, 0].map((value) => (
          <div key={value} className={styles.line} style={{ bottom: `${(value / top) * 100}%` }}>
            <span>{number.format(value)}</span>
          </div>
        ))}
        <div className={styles.columns} role="img" aria-label={days.filter((d) => d.count).map((d) => `${name(d.day)}: ${d.count}`).join(", ") || "No responses in this period"}>
          {days.map((d) => (
            <div key={d.day} className={styles.column} data-tip={`${name(d.day)}: ${people(d.count)}`}>
              {d.count > 0 && <i style={{ height: `${(d.count / top) * 100}%` }} />}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.axis} aria-hidden="true">
        <span>{name(days[0].day)}</span>
        <span>{name(days[Math.floor(days.length / 2)].day)}</span>
        <span>{name(days[days.length - 1].day)}</span>
      </div>
    </section>
  );
}

/** "more" opens the page with every answer. Without it, written answers are left out because that page lists them itself. */
export function QuestionCard({ question, more }: { question: Question; more?: string }) {
  const { label, answered } = question;
  const written = question.kind === "latest";
  const note = `${number.format(answered)} ${answered === 1 ? "answer" : "answers"}${question.kind === "bars" && question.several ? ". People could choose more than one" : ""}`;
  return (
    <section className={styles.card}>
      {!written && answered > 0 && <CopyChart chart={{ title: label, note, kind: question.kind === "bars" && question.pie ? "pie" : "bars", bars: question.bars, of: answered }} />}
      <h2>{label}</h2>
      <p className={styles.note}>{note}</p>
      {question.kind === "numbers" && (
        <dl className={styles.numbers}>
          {(["average", "lowest", "highest"] as const).map((key) => (
            <div key={key}>
              <dt className="capitalize">{key}</dt>
              <dd>{number.format(question[key])}</dd>
            </div>
          ))}
        </dl>
      )}
      {question.kind === "bars" && question.pie ? <Pie bars={question.bars} of={answered} /> : !written && <Bars bars={question.bars} of={answered} />}
      {question.kind === "bars" && question.typed && (
        <div className="mt-5">
          <p className={styles.note}>Typed for “{question.typed.choice}”</p>
          <ul className={styles.answers} tabIndex={0} aria-label={`Typed for “${question.typed.choice}”`}>
            {question.typed.answers.map((answer) => (
              <li key={answer.label}>
                <Linked text={answer.label} />
                {answer.count > 1 && <span className="text-dim"> × {number.format(answer.count)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {written && more && question.answers.length > 0 && (
        <ul className={styles.answers} tabIndex={0} aria-label={label}>
          {question.answers.map((answer, i) => (
            <li key={i}>
              <Linked text={answer} />
            </li>
          ))}
        </ul>
      )}
      {written && more && answered > question.answers.length && (
        <Link href={more} className={`${styles.more} text-link`}>
          See all {number.format(answered)}
        </Link>
      )}
    </section>
  );
}

export type Person = { id: string; name: string; email: string; when: string; href: string };

function People({ people: list, total, more }: { people: Person[]; total: number; more: string }) {
  const emails = list.some((p) => p.email);
  return (
    <section className={styles.card}>
      <h2>Who has responded</h2>
      <ul className={`${styles.answers} ${styles.people}`} data-emails={emails || undefined} tabIndex={0} aria-label="Who has responded">
        {list.map((p) => (
          <li key={p.id}>
            <Link href={p.href}>
              <b>{p.name || p.email || "No name given"}</b>
              {emails && <span>{p.name && p.email}</span>}
              <time>{p.when}</time>
            </Link>
          </li>
        ))}
      </ul>
      {total > list.length && (
        <Link href={more} className={`${styles.more} text-link`}>
          See all {number.format(total)}
        </Link>
      )}
    </section>
  );
}

type Props = { summary: Summary; people: Person[]; showSources: boolean; table: string; question: (id: string) => string };

/** Every number here can also be read in the table view. */
export function ResponseSummary({ summary, people: list, showSources, table, question }: Props) {
  const { total, days, sources, questions } = summary;
  const rest = sources.slice(SOURCES).reduce((sum, s) => sum + s.count, 0);
  const shown = [...sources.slice(0, SOURCES), ...(rest ? [{ label: "Everyone else", count: rest }] : [])];
  return (
    <div className={styles.root}>
      <People people={list} total={total} more={table} />
      {questions.map((q) => (
        <QuestionCard key={q.id} question={q} more={question(q.id)} />
      ))}
      <Days days={days} />
      {showSources && (
        <section className={styles.card}>
          <CopyChart chart={{ title: "Where people came from", note: "Direct means no referral code", kind: "bars", bars: shown, of: total }} />
          <h2>Where people came from</h2>
          <p className={styles.note}>Direct means no referral code</p>
          <Bars bars={shown} of={total} />
        </section>
      )}
    </div>
  );
}
