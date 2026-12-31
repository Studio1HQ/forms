import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import charts from "@/components/charts.module.css";
import { CopyButton } from "@/components/copy-button";
import { FormBar } from "@/components/form-bar";
import styles from "@/components/insights.module.css";
import { PagedList } from "@/components/paged-list";
import { Phosphor } from "@/components/phosphor";
import { RangePicker } from "@/components/range-picker";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { SourceIcon, UtmIcon } from "@/components/source-icon";
import { ViewsChart } from "@/components/views-chart";
import { percent } from "@/lib/chart-image";
import { statusNow } from "@/lib/form";
import { openEditableForm } from "@/lib/open-form";
import { rate, type LinkRow } from "@/lib/referrers";
import { insights, RANGES, SLOT, type Range, type Share } from "@/lib/views";

export const metadata: Metadata = { title: "Insights" };

const number = new Intl.NumberFormat("en");
const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const DEVICES = { Computer: "laptop", Phone: "device-mobile", Tablet: "device-tablet" } as const;
/** Lines on one page of a list. */
const SHOWN = 6;
const SHOWN_LIVE = 8;
const SHOWN_LINKS = 10;

/** "3m ago", "2h ago" or "5d ago". */
function ago(at: Date, now: number) {
  const minutes = Math.max(0, Math.round((now - at.getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  return minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : `${Math.round(minutes / 1440)}d ago`;
}

const deviceIcon = (name: string) => <Phosphor name={DEVICES[name as keyof typeof DEVICES]} />;

/** Largest first. Names, bars and numbers each have a column of their own, the same in every list. */
function Shares({ title, list, of, icon }: { title: string; list: Share[]; of: number; icon?: (label: string) => ReactNode }) {
  if (!list.length) return null;
  return (
    <section className={styles.card}>
      <div className={styles.top}>
        <h2>{title}</h2>
        <span>Views</span>
      </div>
      <PagedList name={title} className={`${styles.shares} ${icon ? styles.pictured : ""}`} size={SHOWN}>
        {list.map((item) => (
          <li key={item.label}>
            {icon?.(item.label)}
            <span title={item.label}>{item.label}</span>
            <i style={{ "--part": `${Math.min(100, (item.count / of) * 100)}%` } as CSSProperties} aria-hidden="true" />
            <b>{number.format(item.count)}</b>
            <em>{percent(item.count, of)}</em>
          </li>
        ))}
      </PagedList>
    </section>
  );
}

/**
 * What each referral code brought in the period: opens of its link, registrations, and the part of the opens that registered.
 * On a phone the numbers go under the name with their words. On a wide page the words are the names of the columns.
 */
function Links({ rows, formId, period }: { rows: LinkRow[]; formId: string; period: string }) {
  if (!rows.length) return null;
  return (
    <section className={styles.card}>
      <div className={styles.top}>
        <h2>Referrals</h2>
        <Link href={`/forms/${formId}/referrals`} className="text-link text-sm">
          Manage codes
        </Link>
      </div>
      <div className={styles.linkNames} aria-hidden="true">
        <span>Person or community</span>
        <span>Opens</span>
        <span>Registered</span>
        <span>Rate</span>
      </div>
      <PagedList name="Referrals" className={styles.links} size={SHOWN_LINKS}>
        {rows.map((row) => (
          <li key={row.id ?? "none"}>
            <span title={row.code ? `${row.name} (${row.code})` : row.name}>
              {row.name}
              {row.code && <small>{row.code}</small>}
            </span>
            <b>
              {number.format(row.opens)}
              <small> {row.opens === 1 ? "open" : "opens"}</small>
            </b>
            <b>
              {number.format(row.registrations)}
              <small> registered</small>
            </b>
            <em>
              {rate(row.registrations, row.opens) || "–"}
              <small> rate</small>
            </em>
          </li>
        ))}
      </PagedList>
      {rows.some((row) => row.registrations > row.opens) && (
        <p className={styles.note}>Where more people registered than opened the link in the {period}, they typed the code, or opened the link earlier.</p>
      )}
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
  // Only some hosts say where a visitor is. Without any place there is no column for it.
  const placed = data.live.some((view) => view.place);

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
          <div className="mb-4 space-y-4 px-1">
            <p>
              {form.status === "draft"
                ? "This form isn't published yet. Views are counted once it is."
                : "No views yet. They appear here as soon as someone opens the form's link, or a page that shows the form."}
            </p>
            {statusNow(form) === "live" && <CopyButton path={`/f/${form.slug}`} label="Copy link" />}
          </div>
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
              {totals.inRange > 0 ? <ViewsChart slots={data.slots} slot={SLOT} range={range} now={now} /> : <p className="mt-3 text-sm text-dim">No views in the {RANGES[range].toLowerCase()}.</p>}
            </section>
            {totals.inRange > 0 && (
              <div className={styles.split}>
                <Shares title="Sources" list={data.sources} of={totals.inRange} icon={(name) => <SourceIcon name={name} />} />
                <Shares title="Devices" list={data.devices} of={totals.inRange} icon={deviceIcon} />
              </div>
            )}
            <Links rows={data.links} formId={form.id} period={RANGES[range].toLowerCase()} />
            <section className={`${styles.card} ${placed ? "" : styles.placeless}`}>
              <h2>Live traffic</h2>
              <div className={styles.names} aria-hidden="true">
                <span>Source</span>
                {placed && <span>Place</span>}
                <span>Device</span>
                <span>Time</span>
              </div>
              <PagedList name="Live traffic" className={styles.live} size={SHOWN_LIVE}>
                {data.live.map((view) => (
                  <li key={view.id}>
                    <b>
                      <SourceIcon name={view.source} />
                      <span title={view.source}>{view.source}</span>
                    </b>
                    {placed && <span title={view.place}>{view.place || "Unknown"}</span>}
                    <em>
                      {deviceIcon(view.device)}
                      {view.device}
                    </em>
                    <time dateTime={view.at.toISOString()} title={`${when.format(view.at)} UTC`}>
                      {ago(view.at, now)}
                    </time>
                  </li>
                ))}
              </PagedList>
            </section>
            <div className={styles.more}>
              <Shares title="Cities" list={data.places} of={totals.inRange} />
              <Shares title="UTM sources" list={data.utmSources} of={totals.inRange} icon={(name) => <UtmIcon name={name} />} />
              <Shares title="UTM campaigns" list={data.utmCampaigns} of={totals.inRange} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
