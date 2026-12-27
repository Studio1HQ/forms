import { Monitor, Smartphone, Tablet } from "lucide-react";
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import charts from "@/components/charts.module.css";
import { FormBar } from "@/components/form-bar";
import styles from "@/components/insights.module.css";
import { PagedList } from "@/components/paged-list";
import { RangePicker } from "@/components/range-picker";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { SourceIcon } from "@/components/source-icon";
import { ViewsChart } from "@/components/views-chart";
import { percent } from "@/lib/chart-image";
import { statusNow } from "@/lib/form";
import { openEditableForm } from "@/lib/open-form";
import { insights, RANGES, SLOT, type Range, type Share } from "@/lib/views";

export const metadata: Metadata = { title: "Insights" };

const number = new Intl.NumberFormat("en");
const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const DEVICES = {
  desktop: { name: "Computer", Icon: Monitor },
  mobile: { name: "Phone", Icon: Smartphone },
  tablet: { name: "Tablet", Icon: Tablet },
};
/** Lines on one page of a list. */
const SHOWN = 6;

/** "3m ago", "2h ago" or "5d ago". */
function ago(at: Date, now: number) {
  const minutes = Math.max(0, Math.round((now - at.getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  return minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : `${Math.round(minutes / 1440)}d ago`;
}

const deviceIcon = (label: string) => {
  const Icon = Object.values(DEVICES).find((d) => d.name === label)?.Icon;
  return Icon && <Icon size={18} color="var(--dim)" aria-hidden="true" />;
};

/** Largest first. Each line is filled as far as its part of the whole. */
function Shares({ title, list, of, icon }: { title: string; list: Share[]; of: number; icon?: (label: string) => ReactNode }) {
  if (!list.length) return null;
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      <PagedList name={title} className={styles.shares} size={SHOWN}>
        {list.map((item) => (
          <li key={item.label} style={{ "--part": `${Math.min(100, (item.count / of) * 100)}%` } as CSSProperties}>
            {icon?.(item.label)}
            <span>{item.label}</span>
            <b>{number.format(item.count)}</b>
            <em>{percent(item.count, of)}</em>
          </li>
        ))}
      </PagedList>
    </section>
  );
}

export default async function InsightsPage({ params, searchParams }: PageProps<"/forms/[id]/insights">) {
  const { form } = await openEditableForm((await params).id);
  const asked = (await searchParams).range;
  const range: Range = typeof asked === "string" && asked in RANGES ? (asked as Range) : "7d";
  const data = await insights(form.id, range);
  const { totals, responses } = data;
  const href = (r: Range) => `/forms/${form.id}/insights${r === "7d" ? "" : `?range=${r}`}`;
  const period = RANGES[range].toLowerCase();
  const counts: { label: string; value: string; title?: string }[] = [
    { label: "Views, 24 hours", value: number.format(totals.day) },
    { label: "Views, 7 days", value: number.format(totals.week) },
    { label: "Views, 30 days", value: number.format(totals.month) },
  ];
  // Responses from before views were counted would make this more than everyone.
  if (totals.inRange > 0 && responses <= totals.inRange)
    counts.push({
      label: `Response rate, ${RANGES[range].slice(5)}`,
      value: percent(responses, totals.inRange),
      title: `${number.format(responses)} ${responses === 1 ? "response" : "responses"} from ${number.format(totals.inRange)} ${totals.inRange === 1 ? "view" : "views"}`,
    });
  // eslint-disable-next-line react-hooks/purity -- this page is rendered again for every request
  const now = Date.now();

  return (
    <>
      <RefreshOnReturn />
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={statusNow(form)} tab="insights" />
      <div className={charts.page}>
        <header className={styles.head}>
          <div>
            <h1 className="display">Insights</h1>
            <p className="mt-2 text-sm text-dim">Who opened this form, when, and where they came from.</p>
          </div>
          {totals.all > 0 && <RangePicker value={href(range)} options={(Object.keys(RANGES) as Range[]).map((r) => ({ href: href(r), label: RANGES[r] }))} />}
        </header>

        {totals.all === 0 ? (
          <p className="mb-4 px-1">
            {form.status === "draft"
              ? "This form isn't published yet. Views are counted once it is."
              : "No views yet. They appear here as soon as someone opens the form's link, or a page that shows the form."}
          </p>
        ) : (
          <div key={range} className={styles.page}>
            <dl className={styles.counts}>
              {counts.map(({ label, value, title }) => (
                <div key={label} title={title}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <section className={styles.card}>
              <h2>Views over time</h2>
              <p className={charts.note}>
                {RANGES[range]}, by the {range === "24h" || range === "7d" ? "hour" : "day"}, in your time zone
              </p>
              <ViewsChart slots={data.slots} slot={SLOT} range={range} />
            </section>
            <div className={styles.split}>
              <div>
                {totals.inRange === 0 && (
                  <section className={styles.card}>
                    <h2>Sources</h2>
                    <p className="mt-3 text-sm text-dim">No views in the {period}.</p>
                  </section>
                )}
                <Shares title="Sources" list={data.sources} of={totals.inRange} icon={(name) => <SourceIcon name={name} />} />
                <Shares title="Devices" list={data.devices} of={totals.inRange} icon={deviceIcon} />
              </div>
              <section className={`${styles.card} ${styles.traffic}`}>
                <h2>Live traffic</h2>
                <PagedList name="Live traffic" className={styles.live} size={7}>
                  {data.live.map((view) => (
                    <li key={view.id}>
                      <i>
                        <SourceIcon name={view.source} />
                      </i>
                      <div>
                        <b>{view.source}</b>
                        <span>{[view.place, DEVICES[view.device].name].filter(Boolean).join(" · ")}</span>
                      </div>
                      <time dateTime={view.at.toISOString()} title={`${when.format(view.at)} UTC`}>
                        {ago(view.at, now)}
                      </time>
                    </li>
                  ))}
                </PagedList>
              </section>
            </div>
            <div className={styles.more}>
              <Shares title="Cities" list={data.places} of={totals.inRange} />
              <Shares title="Referral links" list={data.links} of={totals.inRange} />
              <Shares title="UTM sources" list={data.utmSources} of={totals.inRange} />
              <Shares title="UTM campaigns" list={data.utmCampaigns} of={totals.inRange} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
