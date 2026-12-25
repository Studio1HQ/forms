import type { Bar, Question, Summary } from "@/lib/summary";
import styles from "./charts.module.css";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const people = (n: number) => `${number.format(n)} ${n === 1 ? "response" : "responses"}`;
const SOURCES = 8;

function Bars({ bars, of }: { bars: Bar[]; of: number }) {
  const most = Math.max(1, ...bars.map((b) => b.count));
  return (
    <ul className={styles.bars}>
      {bars.map((bar) => (
        <li key={bar.label} data-tip={`${people(bar.count)}, ${of ? Math.round((bar.count / of) * 100) : 0}%`}>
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
  return (
    <section className={styles.card}>
      <h2>Responses per day</h2>
      <p className={styles.note}>Last {days.length} days, UTC</p>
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

function QuestionCard({ question }: { question: Question }) {
  return (
    <section className={styles.card}>
      <h2>{question.label}</h2>
      <p className={styles.note}>
        {question.kind === "latest" && question.answered > question.answers.length && `Latest ${question.answers.length} of `}
        {question.answered} {question.answered === 1 ? "answer" : "answers"}
        {question.kind === "bars" && question.several && ". People could choose more than one"}
      </p>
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
      {question.kind === "latest" ? (
        <ul className={styles.answers}>
          {question.answers.map((answer, i) => (
            <li key={i}>{answer}</li>
          ))}
        </ul>
      ) : (
        <Bars bars={question.bars} of={question.answered} />
      )}
    </section>
  );
}

/** Every number here can also be read in the table view. */
export function ResponseSummary({ summary, showSources }: { summary: Summary; showSources: boolean }) {
  const { total, lastWeek, latest, days, sources, questions } = summary;
  const rest = sources.slice(SOURCES).reduce((sum, s) => sum + s.count, 0);
  const shown = [...sources.slice(0, SOURCES), ...(rest ? [{ label: "Everyone else", count: rest }] : [])];
  const charts = questions.filter((q) => q.kind !== "latest");
  const written = questions.filter((q) => q.kind === "latest");
  return (
    <div className={styles.root}>
      <dl className={styles.stats}>
        <div className={styles.card}>
          <dt>Responses</dt>
          <dd>{number.format(total)}</dd>
        </div>
        <div className={styles.card}>
          <dt>Last 7 days</dt>
          <dd>{number.format(lastWeek)}</dd>
        </div>
        <div className={styles.card}>
          <dt>Latest response</dt>
          <dd>{latest ? day.format(latest) : "None"}</dd>
        </div>
      </dl>
      <Days days={days} />
      <div className={styles.pair}>
        {showSources && (
          <section className={styles.card}>
            <h2>Where people came from</h2>
            <p className={styles.note}>Direct means no referral code</p>
            <Bars bars={shown} of={total} />
          </section>
        )}
        {charts.map((q) => (
          <QuestionCard key={q.id} question={q} />
        ))}
      </div>
      <div className={styles.pair}>
        {written.map((q) => (
          <QuestionCard key={q.id} question={q} />
        ))}
      </div>
    </div>
  );
}
