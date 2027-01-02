import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { DashboardFrame } from "@/components/dashboard-frame";
import { FormsOverview } from "@/components/forms-overview";
import insights from "@/components/insights.module.css";
import styles from "@/components/overview.module.css";
import { PagedList } from "@/components/paged-list";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { requireUser } from "@/lib/auth";
import { percent } from "@/lib/chart-image";
import { loadOverview } from "@/lib/overview";
import { opened, registered } from "@/lib/referrers";

export const metadata: Metadata = { title: "Overview" };

const number = new Intl.NumberFormat("en");
const SHOWN = 10;
const lately = (n: number) => `${n ? number.format(n) : "None"} in 30 days`;
const plural = (n: number, word: string) => `${number.format(n)} ${word}${n === 1 ? "" : "s"}`;
/** The stars, and how often the links were opened. That is left out for people who may not see views. */
const details = ({ stars, opens }: { stars: number; opens: number | null }) =>
  [stars > 0 && `${number.format(stars)} starred on GitHub`, opens !== null && opened(opens)].filter(Boolean).join(" · ");

export default async function Overview() {
  const user = await requireUser();
  const { totals, forms, referrers } = await loadOverview(user.id);
  const states = [totals.live && `${totals.live} live`, totals.drafts && plural(totals.drafts, "draft"), totals.closed && `${totals.closed} closed`, totals.archived && `${totals.archived} archived`].filter(Boolean).join(", ");
  // Nothing yet is left out, and the number of forms alone says no more than the list does.
  const counts = [
    { label: "Forms", value: totals.forms, note: states },
    { label: "Responses", value: totals.responses, note: lately(totals.recentResponses) },
    { label: "Views", value: totals.views, note: lately(totals.recentViews) },
    { label: "GitHub stars", value: totals.stars, note: "Confirmed" },
    { label: "From referrals", value: totals.referred, note: `${percent(totals.referred, totals.responses)} of responses` },
  ].filter(({ value }) => value > 0);

  return (
    <DashboardFrame user={user} flush>
      <RefreshOnReturn />
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className="display">Overview</h1>
          <Link href="/dashboard" className="pill pill-solid">
            New form
          </Link>
        </div>
        {forms.length === 0 ? (
          <p className="text-dim">You have no forms yet. Once you make one, its numbers appear here.</p>
        ) : (
          <div className={insights.page}>
            {counts.length > 1 && (
              <dl className={`${insights.counts} ${styles.counts}`}>
                {counts.map(({ label, value, note }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {number.format(value)}
                      <small>{note}</small>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <FormsOverview forms={forms} />
            <section className={insights.card}>
              <h2>Referrals</h2>
              {referrers.length === 0 ? (
                <p className="mt-3 text-sm text-dim">Give each person or community their own link to see how many registrations and GitHub stars it brings. Open a form, press Share, then Referrals.</p>
              ) : (
                <PagedList name="Referrals" className={styles.referrers} size={SHOWN}>
                  {referrers.map(({ name, registrations, stars, opens, codes }) => (
                    <li key={name.toLowerCase()}>
                      <details>
                        <summary>
                          <ChevronRight size={16} aria-hidden="true" />
                          <b title={name}>{name}</b>
                          <span className={styles.tally}>
                            <strong>{registered(registrations)}</strong>
                            {details({ stars, opens })}
                          </span>
                        </summary>
                        <ul className={styles.codes}>
                          {codes.map((code) => (
                            <li key={code.id}>
                              <div className={styles.title}>
                                <Link href={`/forms/${code.formId}/responses?from=${code.id}`} title={code.form}>
                                  {code.form}
                                </Link>
                                <small>
                                  {code.code}
                                  {!code.active && " (paused)"}
                                </small>
                              </div>
                              <span className={styles.tally}>
                                <strong>{registered(code.registrations)}</strong>
                                {details(code)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </li>
                  ))}
                </PagedList>
              )}
            </section>
          </div>
        )}
      </div>
    </DashboardFrame>
  );
}
