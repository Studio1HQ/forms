"use client";

import { ChevronDown, ChevronRight, Download, Table2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { api } from "@/lib/client";
import type { Glance } from "@/lib/response-rows";
import { firstLetter, toneOf } from "./org-mark";
import styles from "./responses-menu.module.css";

const number = new Intl.NumberFormat("en");
/** How many of them are new. Left out when nobody came lately. */
const lately = ({ day, week }: Glance) => (day ? `${number.format(day)} in the last 24 hours` : week ? `${number.format(week)} in the last 7 days` : "");
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });

function ago(at: string) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (minutes < 1440) return relative.format(-Math.round(minutes / 60), "hour");
  return relative.format(-Math.round(minutes / 1440), "day");
}

/** The arrow beside the Responses tab: how many people responded, and the newest of them. */
export function ResponsesMenu({ id }: { id: string }) {
  const panel = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Glance | null>(null);
  const [error, setError] = useState("");
  const base = `/forms/${id}/responses`;

  async function load() {
    const res = await api<Glance>(`/api${base}`, "GET");
    setError(res.ok ? "" : res.error);
    if (res.ok) setData(res.data);
  }

  return (
    <>
      <button
        type="button"
        className={styles.open}
        aria-label="Who responded"
        title="Who responded"
        popoverTarget="responses-menu"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const width = Math.min(368, document.documentElement.clientWidth - 16);
          const left = Math.min(Math.max(8, box.right - width / 2), document.documentElement.clientWidth - width - 8);
          Object.assign(panel.current!.style, { top: `${box.bottom + 6}px`, left: `${left}px`, width: `${width}px` });
        }}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div
        ref={panel}
        id="responses-menu"
        popover="auto"
        className={styles.menu}
        onToggle={(e) => e.newState === "open" && load()}
        onClick={(e) => (e.target as HTMLElement).closest("a") && panel.current?.hidePopover()}
      >
        <p role="alert" className="p-3 text-bad empty:hidden">
          {error}
        </p>
        {!data && !error && <p className="p-3 text-dim">Loading…</p>}
        {data && data.total === 0 && <p className="p-3">No one has responded yet.</p>}
        {data && data.total > 0 && (
          <>
            <p className={styles.head}>
              <b>
                {number.format(data.total)} {data.total === 1 ? "response" : "responses"}
              </b>
              <span>{lately(data)}</span>
            </p>
            <ul>
              {data.latest.map(({ id: response, name, email, at }) => (
                <li key={response}>
                  <Link href={`${base}?view=individual&r=${response}`} className={styles.person}>
                    <i className={styles.avatar} style={{ "--tone": toneOf(email || name || response) } as CSSProperties} aria-hidden="true">
                      {firstLetter(name || email || "No name given")}
                    </i>
                    <span>
                      <b>{name || email || "No name given"}</b>
                      {name && email && <small>{email}</small>}
                      <time dateTime={at}>{ago(at)}</time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className={styles.links}>
              <Link href={base}>
                See all responses
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
              <Link href={`${base}?view=table`} aria-label="View as table" title="View as table">
                <Table2 size={18} aria-hidden="true" />
              </Link>
              <a href={`/api/forms/${id}/export`} download aria-label="Download CSV" title="Download CSV">
                <Download size={18} aria-hidden="true" />
              </a>
            </div>
          </>
        )}
      </div>
    </>
  );
}
