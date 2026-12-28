import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { gridKey, hasOptions, isGrid, isQuestion, scaleOf, typedOther, type Field, type FormDoc } from "./form";
import { plainText } from "./links";

export type Bar = { label: string; count: number };
export type Question = { id: string; label: string; answered: number } & (
  | { kind: "bars"; bars: Bar[]; /** Someone chose more than one. */ several: boolean; /** Few enough parts, each person in one of them. */ pie: boolean; /** What people typed for the extra choice, which is one bar for all of them. */ typed?: { choice: string; answers: Bar[] } }
  | { kind: "numbers"; bars: Bar[]; /** The bars are every value there is to choose, in order. */ scale: boolean; average: number; lowest: number; highest: number }
  | { kind: "latest"; answers: string[] }
);
export type Summary = {
  total: number;
  lastWeek: number;
  latest: Date | null;
  days: { day: string; count: number }[];
  sources: Bar[];
  questions: Question[];
};

const DAY = 86_400_000;
const LATEST = 50;
const PARTS = 6;
/** Past this many options a list is of places, colleges and the like. What was chosen most comes first, as the order in the form says little. */
const LONG = 10;
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Each value once if there are few whole numbers, such as ratings. Otherwise equal ranges. */
export function numberBars(values: { value: number; count: number }[]): Bar[] {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  if (sorted.length <= 11 && sorted.every((v) => Number.isInteger(v.value))) {
    return sorted.map((v) => ({ label: v.value.toLocaleString("en"), count: v.count }));
  }
  const low = sorted[0].value;
  const high = sorted[sorted.length - 1].value;
  const rough = (high - low) / 6 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const first = Math.floor(low / step);
  const bars: Bar[] = Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => {
    const show = (n: number) => Number((n * step).toPrecision(12)).toLocaleString("en");
    return { label: `${show(first + i)} to under ${show(first + i + 1)}`, count: 0 };
  });
  for (const v of sorted) bars[Math.floor(v.value / step) - first].count += v.count;
  return bars;
}

/** Counted in the database, so forms with many thousands of responses stay quick. */
export async function summarize(formId: string, doc: FormDoc, source: SQL = sql`true`): Promise<Summary> {
  const db = await getDb();
  const query = async <T,>(statement: SQL): Promise<T[]> => {
    const result: unknown = await db.execute(statement);
    return (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as T[];
  };
  const mine = sql`submissions.form_id = ${formId} and ${source}`;
  const questions = doc.fields.filter((f) => isQuestion(f.type) && f.type !== "referral_code");
  const counted = (f: Field) => hasOptions(f.type) || isGrid(f.type) || ["consent", "number", "scale", "rating"].includes(f.type);
  const ids = (fields: Field[]) => sql`(${sql.join([sql`''`, ...fields.map((f) => sql`${f.id}`)], sql`, `)})`;
  const given = sql`a.item->'value' not in ('""'::jsonb, '[]'::jsonb)`;

  const [[totals], days, sources, answered, values, latest] = await Promise.all([
    query<{ total: number; week: number; latest: string | null }>(sql`
      select count(*)::int as total,
        (count(*) filter (where created_at > now() - interval '7 days'))::int as week,
        (extract(epoch from max(created_at)) * 1000)::text as latest
      from submissions where ${mine}`),
    query<{ day: string; count: number }>(sql`
      select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::int as count
      from submissions where ${mine} and created_at > now() - interval '31 days' group by 1`),
    query<{ name: string | null; count: number }>(sql`
      select referrals.name, count(*)::int as count
      from submissions left join referrals on referrals.id = submissions.referral_id
      where ${mine} group by referrals.id, referrals.name order by 2 desc, 1`),
    query<{ id: string; count: number }>(sql`
      select a.item->>'id' as id, count(*)::int as count
      from submissions cross join lateral jsonb_array_elements(submissions.answers) as a(item)
      where ${mine} and ${given} group by 1`),
    query<{ id: string; value: string; count: number }>(sql`
      select a.item->>'id' as id, v.value, count(*)::int as count
      from submissions
      cross join lateral jsonb_array_elements(submissions.answers) as a(item)
      cross join lateral jsonb_array_elements_text(
        case jsonb_typeof(a.item->'value') when 'array' then a.item->'value' else jsonb_build_array(a.item->'value') end
      ) as v(value)
      where ${mine} and ${given} and a.item->>'id' in ${ids(questions.filter(counted))}
      group by 1, 2`),
    query<{ id: string; value: string }>(sql`
      select id, value from (
        select a.item->>'id' as id, a.item->>'value' as value, created_at,
          row_number() over (partition by a.item->>'id' order by created_at desc) as place
        from submissions cross join lateral jsonb_array_elements(submissions.answers) as a(item)
        where ${mine} and ${given} and a.item->>'id' in ${ids(questions.filter((f) => !counted(f)))}
      ) as ranked where place <= ${LATEST} order by created_at desc`),
  ]);

  // Every day gets a column, including the empty ones. At least two weeks, at most thirty days.
  const byDay = new Map(days.map((d) => [d.day, d.count]));
  const now = Date.now();
  const first = [...byDay.keys()].sort()[0];
  const span = first ? Math.min(30, Math.max(14, Math.round((Date.parse(isoDay(now)) - Date.parse(first)) / DAY) + 1)) : 14;

  return {
    total: totals.total,
    lastWeek: totals.week,
    latest: totals.latest ? new Date(Number(totals.latest)) : null,
    days: Array.from({ length: span }, (_, i) => {
      const day = isoDay(now - (span - 1 - i) * DAY);
      return { day, count: byDay.get(day) ?? 0 };
    }),
    sources: sources.map((s) => ({ label: s.name ?? "Direct", count: s.count })),
    questions: questions.map((field): Question => {
      const base = { id: field.id, label: plainText(field.label), answered: answered.find((a) => a.id === field.id)?.count ?? 0 };
      const own = values.filter((v) => v.id === field.id);
      const countOf = (value: string) => own.find((v) => v.value === value)?.count ?? 0;
      if (field.type === "consent") {
        return { ...base, kind: "bars", several: false, pie: base.answered > 0, bars: [{ label: "Agreed", count: countOf("true") }, { label: "Didn't agree", count: countOf("false") }] };
      }
      if (hasOptions(field.type) || isGrid(field.type)) {
        const options = isGrid(field.type) ? (field.rows ?? []).flatMap((row) => field.options.map((column) => gridKey(row, column))) : field.options;
        // Everything people typed for the extra choice counts as that choice.
        const others = isGrid(field.type) ? [] : own.flatMap((v) => {
          const text = typedOther(field, v.value);
          return text === null ? [] : [{ value: v.value, label: text, count: v.count }];
        });
        // Options that were renamed or removed still show if someone picked them.
        const old = own.map((v) => v.value).filter((v) => !options.includes(v) && !others.some((o) => o.value === v));
        const bars = [...options, ...old].map((label) => ({ label, count: countOf(label) }));
        if (hasOptions(field.type) && field.other) bars.push({ label: field.other, count: others.reduce((sum, o) => sum + o.count, 0) });
        const answers = others.filter((o) => o.label).sort((a, b) => b.count - a.count).slice(0, LATEST).map(({ label, count }) => ({ label, count }));
        const chosen = bars.reduce((sum, b) => sum + b.count, 0);
        if (bars.length > LONG && !isGrid(field.type)) bars.sort((a, b) => b.count - a.count);
        return { ...base, kind: "bars", several: field.type === "grid_checkbox" || (!isGrid(field.type) && chosen > base.answered), pie: !isGrid(field.type) && chosen > 0 && chosen === base.answered && bars.length <= PARTS, bars, ...(answers.length > 0 && { typed: { choice: field.other!, answers } }) };
      }
      const scale = field.type === "scale" || field.type === "rating";
      const numbers = scale || field.type === "number" ? own.map((v) => ({ value: Number(v.value), count: v.count })).filter((v) => Number.isFinite(v.value)) : [];
      if (numbers.length) {
        const amount = numbers.reduce((sum, v) => sum + v.count, 0);
        return {
          ...base,
          kind: "numbers",
          scale,
          // Answers from when the scale was longer keep a place on it.
          bars: scale ? [...new Set([...scaleOf(field).values, ...numbers.map((v) => String(v.value))])].sort((a, b) => Number(a) - Number(b)).map((label) => ({ label, count: countOf(label) })) : numberBars(numbers),
          average: numbers.reduce((sum, v) => sum + v.value * v.count, 0) / amount,
          lowest: Math.min(...numbers.map((v) => v.value)),
          highest: Math.max(...numbers.map((v) => v.value)),
        };
      }
      // A picture's answer is its id, which says nothing here. The Question view links to each picture.
      return { ...base, kind: "latest", answers: field.type === "upload" ? [] : latest.filter((l) => l.id === field.id).map((l) => l.value) };
    }),
  };
}
