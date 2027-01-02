"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { percent } from "@/lib/chart-image";
import { orgLabel } from "@/lib/org-label";
import type { OverviewForm } from "@/lib/overview";
import insights from "./insights.module.css";
import { LocalTime } from "./local-time";
import styles from "./overview.module.css";
import { PagedList } from "./paged-list";

const number = new Intl.NumberFormat("en");
const STATUS = { live: "Live", draft: "Draft", closed: "Closed" } as const;
const SORTS = {
  newest: { label: "Newest first", by: (a: OverviewForm, b: OverviewForm) => b.createdAt.localeCompare(a.createdAt) },
  responses: { label: "Most responses", by: (a: OverviewForm, b: OverviewForm) => b.responses - a.responses },
  views: { label: "Most views", by: (a: OverviewForm, b: OverviewForm) => (b.views ?? -1) - (a.views ?? -1) },
  latest: { label: "Latest response", by: (a: OverviewForm, b: OverviewForm) => (b.lastResponse ?? "").localeCompare(a.lastResponse ?? "") },
} as const;
const SHOWN = 10;

/** A number under its heading. Phones have no headings, so there it says what it counts, and is left out when there is nothing yet. */
const Amount = ({ unit, children }: { unit: string; children: ReactNode }) =>
  children ? (
    <span className={styles.number}>
      {children}
      <span className={styles.unit}> {unit}</span>
    </span>
  ) : (
    <span className={`${styles.number} ${styles.none}`}>–</span>
  );

/** Every form with its numbers, to search, filter and sort. */
export function FormsOverview({ forms }: { forms: OverviewForm[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<OverviewForm["status"] | "archived" | "">("");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const wanted = query.trim().toLowerCase();
  const placeOf = (form: OverviewForm) => [form.org && orgLabel(form.org), form.folder].filter(Boolean).join(" · ");
  // A search finds archived forms too. Otherwise they are only listed when asked for.
  const listed = (form: OverviewForm) => (status === "archived" ? form.archived : status ? !form.archived && form.status === status : !form.archived || wanted !== "");
  const shown = forms.filter((form) => listed(form) && `${form.title} ${placeOf(form)}`.toLowerCase().includes(wanted)).sort(SORTS[sort].by);

  return (
    <section className={insights.card}>
      <h2>All forms</h2>
      <div className={styles.tools}>
        <input type="search" className="control" aria-label="Search all forms" placeholder="Search by name, organization or folder" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="control" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="">Any status</option>
          {Object.entries(STATUS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
          {forms.some((form) => form.archived) && <option value="archived">Archived</option>}
        </select>
        <select className="control" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          {Object.entries(SORTS).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-dim">{wanted || status ? "No forms match." : "All your forms are in the archive. Choose Archived to see them."}</p>
      ) : (
        <>
          <div className={styles.names} aria-hidden="true">
            <span>Form</span>
            <span>Status</span>
            <span>Views</span>
            <span>Responses</span>
            <span>Response rate</span>
            <span>Last response</span>
          </div>
          {/* Another search or order starts at the first page again. */}
          <PagedList key={`${wanted}|${status}|${sort}`} name="All forms" className={styles.list} size={SHOWN}>
            {shown.map((form) => (
              <li key={form.id}>
                <div className={styles.title}>
                  <Link href={`/forms/${form.id}${form.canEdit ? "" : "/responses"}`} title={form.title}>
                    {form.title}
                  </Link>
                  {placeOf(form) && <small title={placeOf(form)}>{placeOf(form)}</small>}
                </div>
                <span className={styles.status} data-status={form.status}>
                  {STATUS[form.status]}
                </span>
                <div className={styles.numbers}>
                  <Amount unit={form.views === 1 ? "view" : "views"}>{form.views ? <Link href={`/forms/${form.id}/insights`}>{number.format(form.views)}</Link> : null}</Amount>
                  <Amount unit={form.responses === 1 ? "response" : "responses"}>{form.responses ? <Link href={`/forms/${form.id}/responses`}>{number.format(form.responses)}</Link> : null}</Amount>
                  {/* Responses from before views were counted would make this more than everyone. */}
                  <Amount unit="response rate">{form.responses && form.views && form.responses <= form.views ? percent(form.responses, form.views) : null}</Amount>
                  <span className={`${styles.number} ${form.lastResponse ? styles.last : styles.none}`}>{form.lastResponse ? <LocalTime at={form.lastResponse} short /> : "–"}</span>
                </div>
              </li>
            ))}
          </PagedList>
        </>
      )}
    </section>
  );
}
