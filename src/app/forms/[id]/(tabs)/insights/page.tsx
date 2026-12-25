import { MapPin, Monitor, Smartphone, Tablet } from "lucide-react";
import type { Metadata } from "next";
import charts from "@/components/charts.module.css";
import { FormBar } from "@/components/form-bar";
import styles from "@/components/insights.module.css";
import { RangePicker } from "@/components/range-picker";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { ViewsChart } from "@/components/views-chart";
import { percent } from "@/lib/chart-image";
import { openEditableForm } from "@/lib/open-form";
import { insights, RANGES, SLOT, type Range, type Share } from "@/lib/views";

export const metadata: Metadata = { title: "Insights" };

const number = new Intl.NumberFormat("en");
const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const DEVICE = { desktop: Monitor, mobile: Smartphone, tablet: Tablet };
const SHOWN = 6;

/** "3m", "2h" or "5d". */
function ago(at: Date, now: number) {
  const minutes = Math.max(0, Math.round((now - at.getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  return minutes < 1440 ? `${Math.round(minutes / 60)}h` : `${Math.round(minutes / 1440)}d`;
}

/** The largest few, with the rest added up in one last line. Nothing at all if the list is empty. */
function Shares({ title, list, of }: { title: string; list: Share[]; of: number }) {
  if (!list.length) return null;
  // One more line holds either the last name or everything that didn't fit.
  const rows = list.length <= SHOWN + 1 ? list : [...list.slice(0, SHOWN), { label: "Others", count: list.slice(SHOWN).reduce((sum, item) => sum + item.count, 0) }];
  return (
    <>
      <h2>{title}</h2>
      <ul className={styles.shares}>
        {rows.map((item) => (
          <li key={item.label}>
            <span>{item.label}</span>
            <b>{number.format(item.count)}</b>
            <em>{percent(item.count, of)}</em>
          </li>
        ))}
      </ul>
    </>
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
  // eslint-disable-next-line react-hooks/purity -- this page is rendered again for every request
  const now = Date.now();

  return (
    <>
      <RefreshOnReturn />
      <FormBar id={form.id} slug={form.slug} title={form.doc.title} status={form.status} tab="insights" />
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
          <div className={styles.panel}>
            <section className={styles.chart}>
              <h2>Views over time</h2>
              <p className={charts.note}>
                {RANGES[range]}, by the {range === "24h" || range === "7d" ? "hour" : "day"}, in your time zone
              </p>
              <ViewsChart slots={data.slots} slot={SLOT} range={range} />
            </section>
            <div className={styles.split}>
              <div>
                <h2>Views</h2>
                <dl className={styles.counts}>
                  {(
                    [
                      ["24 hours", totals.day],
                      ["7 days", totals.week],
                      ["30 days", totals.month],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{number.format(value)}</dd>
                    </div>
                  ))}
                </dl>
                {/* Responses from before views were counted would make this more than everyone. */}
                {totals.inRange > 0 && responses <= totals.inRange && (
                  <p className={styles.note}>
                    {number.format(responses)} {responses === 1 ? "response" : "responses"} from {number.format(totals.inRange)} {totals.inRange === 1 ? "view" : "views"} in the {period}: {percent(responses, totals.inRange)}.
                  </p>
                )}

                <h2>Live traffic</h2>
                <ul className={styles.live} tabIndex={0} aria-label="Live traffic">
                  {data.live.map((view) => {
                    const Icon = DEVICE[view.device];
                    return (
                      <li key={view.id}>
                        <Icon size={20} aria-hidden="true" />
                        <div>
                          <b>{view.source === "Direct" ? "Direct visitor" : view.source === "Embedded form" ? "Visitor on an embedded form" : `Visitor from ${view.source}`}</b>
                          {view.place && (
                            <span>
                              <MapPin size={14} aria-hidden="true" />
                              {view.place}
                            </span>
                          )}
                        </div>
                        <time dateTime={view.at.toISOString()} title={`${when.format(view.at)} UTC`}>
                          {ago(view.at, now)}
                        </time>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div>
                {totals.inRange === 0 ? (
                  <p className="text-dim">No views in the {period}.</p>
                ) : (
                  <>
                    <Shares title="Sources" list={data.sources} of={totals.inRange} />
                    <Shares title="Cities" list={data.places} of={totals.inRange} />
                    <Shares title="Referral links" list={data.links} of={totals.inRange} />
                    <Shares title="UTM sources" list={data.utmSources} of={totals.inRange} />
                    <Shares title="UTM campaigns" list={data.utmCampaigns} of={totals.inRange} />
                    <Shares title="Devices" list={data.devices} of={totals.inRange} />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
