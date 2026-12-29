import Link from "next/link";
import type { Question, Summary } from "@/lib/summary";
import { Bars, CopyChart, Pie, Scale } from "./chart";
import styles from "./charts.module.css";
import { LineChart } from "./line-chart";
import { Linked } from "./linked";
import { LocalTime } from "./local-time";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
/** How each kind of question is drawn, here and in the picture that Copy chart makes. */
const DRAWN = { pie: Pie, scale: Scale, bars: Bars };
const SOURCES = 8;

function Days({ days }: { days: Summary["days"] }) {
  const last = days.length - 1;
  const name = (d: string) => day.format(new Date(d));
  const note = `Last ${days.length} days, UTC`;
  return (
    <section className={styles.card}>
      <CopyChart chart={{ title: "Responses per day", note, kind: "days", bars: days.map((d) => ({ label: name(d.day), count: d.count })), of: Math.max(...days.map((d) => d.count)) }} />
      <h2>Responses per day</h2>
      <p className={styles.note}>{note}</p>
      <LineChart
        unit="response"
        points={days.map((d, i) => ({ key: d.day, count: d.count, name: i === last ? "Today so far" : name(d.day), tick: i === last ? "Today" : (last - i) % 7 ? "" : name(d.day) }))}
      />
    </section>
  );
}

/** Short enough to be set large: 8.25, 123.5, 1,284 or 48.2K. */
function large(value: number) {
  const size = Math.abs(value);
  return new Intl.NumberFormat("en", size < 10_000 ? { maximumFractionDigits: size < 100 ? 2 : size < 1000 ? 1 : 0 } : { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

/** What the numbers come to. On a scale, the average has the highest value beside it. */
function Figures({ question: { average, lowest, highest, scale, bars } }: { question: Extract<Question, { kind: "numbers" }> }) {
  return (
    <dl className={styles.figures}>
      {([["Average", average], ["Lowest", lowest], ["Highest", highest]] as const).map(([name, value], i) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd title={number.format(value)}>
            {large(value)}
            {scale && !i && <small>/ {bars[bars.length - 1].label}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "more" opens the page with every answer. Without it, written answers are left out because that page lists them itself. */
export function QuestionCard({ question, more }: { question: Question; more?: string }) {
  const { label, answered } = question;
  const written = question.kind === "latest";
  const kind = question.kind === "bars" && question.pie ? "pie" : question.kind === "numbers" && question.scale ? "scale" : "bars";
  const Chart = DRAWN[kind];
  const note = answered ? `${number.format(answered)} ${answered === 1 ? "answer" : "answers"}${question.kind === "bars" && question.several ? ". People could choose more than one" : ""}` : "No answers yet";
  return (
    <section className={styles.card}>
      {!written && answered > 0 && <CopyChart chart={{ title: label, note, kind, bars: question.bars, of: answered }} />}
      <h2>{label}</h2>
      <p className={styles.note}>{note}</p>
      {question.kind === "numbers" ? (
        <div className={styles.measured}>
          <Figures question={question} />
          <Chart bars={question.bars} of={answered} />
        </div>
      ) : (
        !written && answered > 0 && <Chart bars={question.bars} of={answered} />
      )}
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

export type Person = { id: string; name: string; email: string; /** An ISO date. */ at: string; href: string; /** How many responses came from this address, if more than one. */ sent?: number };

/** Marks someone who sent more than one response. */
export const Repeat = ({ sent }: { sent?: number }) => (sent ? <em className={styles.repeat}>{sent} from this email</em> : null);

function People({ people: list, total, more }: { people: Person[]; total: number; more: string }) {
  const emails = list.some((p) => p.email);
  return (
    <section className={styles.card}>
      <h2>Who has responded</h2>
      <ul className={`${styles.answers} ${styles.people}`} data-emails={emails || undefined} tabIndex={0} aria-label="Who has responded">
        {list.map((p) => (
          <li key={p.id}>
            <Link href={p.href}>
              <b>
                {p.name || p.email || "No name given"} <Repeat sent={p.sent} />
              </b>
              {emails && <span title={p.name && p.email}>{p.name && p.email}</span>}
              <LocalTime at={p.at} />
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
